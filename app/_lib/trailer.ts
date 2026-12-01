/* ============================================================================
 * 12/1 예고편 — GET /api/v1/contents/{id}/trailer/ (백엔드: views.content_trailer, 고르는 규칙: tmdb.pick_trailers)
 * 홈 오늘의 추천·작품 상세 팝업이 같이 씀. 같은 작품은 한 번만 물어봄 (화면을 옮겨도 기억)
 * ========================================================================== */

import { API_BASE_URL } from "./viewfit";

const remembered = new Map<number, string[]>();

/** YouTube 영상 번호 후보 (좋은 순서, 최대 5개). 첫 영상이 퍼가기 금지 등으로 안 나오면 다음 것을 씀. 없거나 실패하면 [] */
export async function fetchTrailerKeys(contentId: number, signal?: AbortSignal): Promise<string[]> {
  if (!API_BASE_URL) return [];
  const known = remembered.get(contentId);
  if (known) return known;
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/contents/${contentId}/trailer/`, { signal, headers: { Accept: "application/json" } });
    if (!res.ok) return [];
    const data = (await res.json()) as { youtube_key: string | null; youtube_keys?: string[] };
    const keys = data.youtube_keys?.length ? data.youtube_keys : data.youtube_key ? [data.youtube_key] : [];
    remembered.set(contentId, keys);
    return keys;
  } catch {
    return [];
  }
}
