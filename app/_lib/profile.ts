/* ============================================================================
 * 8-1 프로필 요약 — API 부르는 함수 (담당: 정재준)
 * GET /api/v1/me/profile-summary/   숫자 3개 · 최근 평점 3개 · 장르 비율 · 주로 찾는 시청 상황 · 또래 비교 · 가입일
 * 백엔드: backend/core/views.py profile_summary, 계산은 backend/core/profile.py (저장하지 않고 조회할 때 계산)
 * 응답 모양: docs/prd/8-1_profile_taste.md Step 1 '응답 예시'
 * ========================================================================== */

import type { MyRating, RatingSummary } from "./rating";
import { API_BASE_URL, RequestError, getWithLogin, type Movie } from "./viewfit";

export interface ProfileTaste {
  /** activity: 좋아요·4점 이상 평점 기준 / survey: 설문 선호 장르 기준 / none: 둘 다 없음 */
  basis: "activity" | "survey" | "none";
  /** 장르 비율 상위 3개 (반올림 정수 %) */
  genres: { name: string; percent: number }[];
  /** 주로 찾는 시청 상황 (상황 있는 추천을 받고 [바로 보기]를 누른 작품 기준) — 없으면 null */
  main_situation: string | null;
}

export interface ProfilePeer {
  age_group: string;
  /** "20대" */
  age_group_label: string;
  my_average: number | null;
  peer_average: number | null;
  /** 내 점수 − 또래 평균 의 평균 (+ 면 또래보다 높게 줌) */
  difference: number | null;
  /** 비교된 작품 수 — 0 이면 "아직 비교할 평점이 없어요" */
  compared_count: number;
}

export interface ProfileSummary {
  /** 좋아요 수 · 남긴 평점 수 · 나의 평균 평점 — ProfileHeader 의 stats 에 그대로 */
  stats: RatingSummary;
  /** 최근 남긴 평점 3개 — /me/ratings/ 첫 쪽과 같은 모양 */
  recent_ratings: (MyRating & { movie: Movie })[];
  taste: ProfileTaste;
  /** 연령대 '응답 안 함'이면 null → 또래 비교 영역 숨김 */
  peer: ProfilePeer | null;
  /** 가입일 "2026-11-17" */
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
    const data = (await res.json().catch(() => ({}))) as { detail?: unknown };
    const message = typeof data.detail === "string" ? data.detail : `프로필을 불러오지 못했어요. (HTTP ${res.status})`;
    throw new RequestError(message, res.status);
  }
  return (await res.json()) as ProfileSummary;
}
