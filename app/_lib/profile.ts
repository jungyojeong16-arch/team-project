/* ============================================================================
 * 8-1 프로필 요약 — GET /api/v1/me/profile-summary/ (백엔드 backend/core/profile.py)
 * 프로필 화면(app/profile/page.tsx)이 한 번에 받는 계산값. 최근 좋아요 4개는 5-2 의 fetchMyLikes() 첫 쪽을 그대로 씀
 * ========================================================================== */

import type { MyRating, RatingSummary } from "./rating";
import { API_BASE_URL, RequestError, getWithLogin, type Movie } from "./viewfit";

export interface ProfileTaste {
  /** activity = 좋아요·4점 이상 평점 / survey = 설문 선호 장르 / none = 아직 없음 */
  basis: "activity" | "survey" | "none";
  genres: { name: string; percent: number }[];
  main_situation: string | null;
  /** 화면 글자 (예: "늦은 밤 · 혼자") */
  main_situation_label: string | null;
  /** "여운이 남는 이야기, 설레는 순간을 좋아해요" (장르가 없으면 null) */
  headline: string | null;
  keywords: string[];
}

export interface ProfilePeer {
  age_group: string;
  age_group_label: string;
  my_average: number | null;
  peer_average: number | null;
  difference: number | null;
  compared_count: number;
}

export interface ProfileSummary {
  stats: RatingSummary;
  /** 한 줄 소개 (D8 — 설문 직업으로 만든 문장) */
  intro: string;
  recent_ratings: MyRating[];
  taste: ProfileTaste;
  /** 연령대 "응답 안 함"이면 null (또래 비교 영역 숨김) */
  peer: ProfilePeer | null;
  /** 세대별 평점 미리보기 (FR6) — 연령대별 평균은 movie.rating.by_age_group */
  generation_preview: { my_score: number; movie: Movie } | null;
  joined_at: string;
}

const OFFLINE = "서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

export async function fetchProfileSummary(signal?: AbortSignal): Promise<ProfileSummary> {
  if (!API_BASE_URL) throw new RequestError("백엔드 주소가 없어요. (.env.local 의 NEXT_PUBLIC_API_BASE_URL)", 0);
  const res = await getWithLogin(`${API_BASE_URL}/api/v1/me/profile-summary/`, signal).catch((e: unknown) => {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new RequestError(OFFLINE, 0);
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new RequestError(data.detail ?? `프로필을 불러오지 못했어요. (HTTP ${res.status})`, res.status);
  }
  return (await res.json()) as ProfileSummary;
}
