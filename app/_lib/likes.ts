/* ============================================================================
 * 5-2 좋아요 — API 부르는 함수 + "내가 좋아요한 작품" 기억 (담당: 정준교)
 * PUT/DELETE /api/v1/contents/{id}/like/   GET /api/v1/me/likes/   GET /api/v1/me/likes/ids/   POST /api/v1/me/likes/bulk-delete/
 * 백엔드: backend/core/views.py content_like·my_likes·my_like_ids·my_likes_bulk_delete, 목록은 backend/core/likes.py
 *
 * 하트는 홈·랭킹 카드와 상세 팝업에 동시에 있을 수 있어서, 좋아요한 작품 번호를 한곳(likedIds)에 두고
 * 바뀌면 모든 하트가 같이 바뀜 (useLiked). 로그인이 바뀌면 다시 불러옴.
 * ========================================================================== */

import { useEffect, useState } from "react";
import { onAuthChange } from "./account";
import type { MyRatingList } from "./rating";
import { API_BASE_URL, RequestError, authHeader, getWithLogin, type ContentType, type Movie, type PlatformCode } from "./viewfit";

export interface MyLike {
  content_id: number;
  liked: true;
  liked_at: string;
  movie: Movie;
}

export interface MyLikeList {
  summary: MyRatingList["summary"];
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: MyLike[];
}

export interface MyLikeQuery {
  type?: "all" | ContentType;
  platform?: "all" | PlatformCode;
  page?: number;
}

const OFFLINE = "서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  return Array.isArray(first) ? String(first[0]) : `${fallback} (HTTP ${res.status})`;
}

async function send(path: string, init: RequestInit, fallback: string): Promise<Response> {
  if (!API_BASE_URL) throw new RequestError("백엔드 주소가 없어요. (.env.local 의 NEXT_PUBLIC_API_BASE_URL)", 0);
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...authHeader() },
  }).catch(() => {
    throw new RequestError(OFFLINE, 0);
  });
  if (!res.ok) throw new RequestError(await errorMessage(res, fallback), res.status);
  return res;
}

export async function fetchMyLikes(query: MyLikeQuery = {}, signal?: AbortSignal): Promise<MyLikeList> {
  if (!API_BASE_URL) throw new RequestError("백엔드 주소가 없어요. (.env.local 의 NEXT_PUBLIC_API_BASE_URL)", 0);
  const params = new URLSearchParams();
  if (query.type && query.type !== "all") params.set("type", query.type);
  if (query.platform && query.platform !== "all") params.set("platform", query.platform);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const qs = params.toString();
  const res = await getWithLogin(`${API_BASE_URL}/api/v1/me/likes/${qs ? `?${qs}` : ""}`, signal).catch((e: unknown) => {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new RequestError(OFFLINE, 0);
  });
  if (!res.ok) throw new RequestError(await errorMessage(res, "좋아요 표시한 작품을 불러오지 못했어요."), res.status);
  return (await res.json()) as MyLikeList;
}

/** 목록 편집 — 여러 개 한 번에 해제 → 지운 개수 */
export async function bulkUnlike(contentIds: number[]): Promise<number> {
  const res = await send("/api/v1/me/likes/bulk-delete/", { method: "POST", body: JSON.stringify({ content_ids: contentIds }) }, "좋아요를 해제하지 못했어요.");
  const data = (await res.json()) as { deleted: number };
  contentIds.forEach((id) => likedIds?.delete(id));
  notify();
  return data.deleted;
}

/* ---------------------------------------------------------------------------
 * 좋아요한 작품 번호 기억 (모든 하트가 같이 씀)
 * ------------------------------------------------------------------------- */

let likedIds: Set<number> | null = null; // null = 아직 안 불러옴
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

function loadLikedIds(): Promise<void> {
  if (likedIds || loading) return loading ?? Promise.resolve();
  if (!API_BASE_URL || !authHeader().Authorization) {
    likedIds = new Set();
    return Promise.resolve();
  }
  loading = getWithLogin(`${API_BASE_URL}/api/v1/me/likes/ids/`)
    .then((res) => (res.ok ? (res.json() as Promise<{ content_ids: number[] }>) : { content_ids: [] }))
    .then((data) => {
      likedIds = new Set(data.content_ids);
    })
    .catch(() => {
      likedIds = new Set();
    })
    .finally(() => {
      loading = null;
      notify();
    });
  return loading;
}

if (typeof window !== "undefined") {
  onAuthChange(() => {
    likedIds = null; // 로그인·로그아웃하면 다시 불러옴
    notify();
  });
}

/** 하트 상태 + 누르기 (누르는 즉시 바뀌고, 저장이 실패하면 되돌린 뒤 오류를 던짐) */
export function useLiked(contentId: number): { liked: boolean; ready: boolean; toggle: () => Promise<void> } {
  const [, rerender] = useState(0);
  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    void loadLikedIds();
    return () => {
      listeners.delete(fn);
    };
  }, []);

  const liked = likedIds?.has(contentId) ?? false;
  const toggle = async () => {
    if (!likedIds) likedIds = new Set();
    const set = likedIds;
    const next = !set.has(contentId);
    if (next) set.add(contentId);
    else set.delete(contentId);
    notify();
    try {
      await send(`/api/v1/contents/${contentId}/like/`, { method: next ? "PUT" : "DELETE" }, "좋아요를 저장하지 못했어요.");
    } catch (e) {
      if (next) set.delete(contentId); // 되돌리기 (PRD 5번)
      else set.add(contentId);
      notify();
      throw e;
    }
  };
  return { liked, ready: likedIds !== null, toggle };
}
