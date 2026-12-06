/* ============================================================================
 * 8-2 최근 관심사 반영 — API 부르는 함수 (12/1 홍준화가 이어서 함, 담당 정재준)
 * GET  /api/v1/me/interest-check/   {should_ask, new_activity_count, sample_content}
 * POST /api/v1/me/interest-apply/   동의했을 때만 — 최근 관심 작품 장르를 더해 추천 새로 만들기 → {count, top}
 * 백엔드: backend/core/views.py interest_check·interest_apply, 조건·점수는 backend/core/recommend.py
 * ========================================================================== */

import { API_BASE_URL, RequestError, authHeader, getWithLogin, type Movie } from "./viewfit";

export interface InterestCheck {
  should_ask: boolean;
  new_activity_count: number;
  /** 가장 최근 관심 작품 (팝업에 보여 줌) */
  sample_content: Movie | null;
}

/** 물어볼지 — 로그인 안 했거나 백엔드 없이 볼 때·실패하면 null (팝업은 부가 기능이라 조용히 안 띄움) */
export async function fetchInterestCheck(signal?: AbortSignal): Promise<InterestCheck | null> {
  if (!API_BASE_URL || !authHeader().Authorization) return null;
  const res = await getWithLogin(`${API_BASE_URL}/api/v1/me/interest-check/`, signal);
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as InterestCheck | null;
}

export async function applyInterest(): Promise<{ count: number; top: Movie | null }> {
  const res = await fetch(`${API_BASE_URL}/api/v1/me/interest-apply/`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", ...authHeader() },
  }).catch(() => {
    throw new RequestError("서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.", 0);
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new RequestError(data.detail ?? `추천을 바꾸지 못했어요. (HTTP ${res.status})`, res.status);
  }
  return (await res.json()) as { count: number; top: Movie | null };
}

/* [지금 추천 유지]·닫기·반영 → 오늘은 다시 묻지 않음 (PRD FR4 — 브라우저에 오늘 날짜 저장, 서버에는 저장 안 함) */
const ASKED_KEY = "viewfit.interest.askedOn";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function isInterestAskedToday(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === today();
  } catch {
    return false;
  }
}

export function markInterestAskedToday(): void {
  try {
    localStorage.setItem(ASKED_KEY, today());
  } catch {
    /* 저장이 막힌 브라우저면 이번 화면에서만 닫힘 */
  }
}
