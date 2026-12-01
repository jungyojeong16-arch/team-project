/* ============================================================================
 * 12/1 예고편 — GET /api/v1/contents/{id}/trailer/ (백엔드: views.content_trailer, 고르는 규칙: tmdb.pick_trailer)
 * 홈 오늘의 추천·작품 상세 팝업이 같이 씀. 같은 작품은 한 번만 물어봄 (화면을 옮겨도 기억)
 * ========================================================================== */

import { API_BASE_URL } from "./viewfit";

const remembered = new Map<number, string | null>();

/** YouTube 영상 번호 (없거나 실패하면 null → 화면은 대표 이미지만) */
export async function fetchTrailerKey(contentId: number, signal?: AbortSignal): Promise<string | null> {
  if (!API_BASE_URL) return null;
  if (remembered.has(contentId)) return remembered.get(contentId) ?? null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/contents/${contentId}/trailer/`, { signal, headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { youtube_key: string | null };
    remembered.set(contentId, data.youtube_key ?? null);
    return data.youtube_key ?? null;
  } catch {
    return null;
  }
}
