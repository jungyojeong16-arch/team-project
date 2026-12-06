# 4-1 작품 검색 · 상세 · OTT 바로가기

| 항목 | 내용 |
|---|---|
| 상태 | ✅ 12/6 완료 기준 모두 확인 · **12/1 검색 결과 화면 추가**(엔터 → `/search`, 정준교 요청 · 아래 12/1 추가) · 백엔드 API 3개 ✅ (11/17 — 검색·상세(`my` 포함)·바로 보기 기록) · **작품 상세 공통 오버레이 ✅** (11/17, Figma 375:1666) · **상단 검색창 동작(FR1·FR6) ✅** (11/23 — 300ms 디바운스·최대 20개·없음 문구·홈 돋보기·상세 팝업 연결) · **완료 기준 검색·상세·바로 보기 확인 ✅** (11/29 정재준 PC 실제 작품) · **팝업 안 좋아요·별점(FR3) ✅** (12/1 정준교 — 5-1·5-2 와 같이) · **로그아웃 상태 확인 ✅** (12/6 정재준 — 첫 화면은 1-2 설계상 로그인 화면이라 `/search` 주소로 확인) |
| Figma | 상단 검색창 "어떤 이야기를 찾으세요?"(모든 화면), [상세 정보]·[바로 보기] 버튼([Home Feed](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=9-5)), **[작품 상세 · 공통 오버레이](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=375-1666)** · [홈피드 · 작품 상세 팝업 열림](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=375-1802) (11/17 추가) |
| 코드(예정) | `backend/core/views.py`(content_search, content_detail, content_watch), `app/_components/content-modal.tsx` |
| 테이블 | `content`, `content_genre`, `content_platform`, `rating`, `content_like`, `watch_history`(source=direct) |
| 담당 | **정재준** (PRD 확정·바이브 코딩) |
| 함께 확인 | 정준교(API) |

## 1. 목적
보고 싶은 작품을 제목으로 찾고, 어떤 OTT에 있는지 확인한 뒤 바로 그 OTT로 이동한다. ViewFit은 추천만 하고 시청은 각 OTT에서 한다.

## 2. 사용자 이야기
- 회원으로서, 제목 일부만 입력해도 작품을 찾고 싶다.
- 회원으로서, 이 작품이 넷플릭스에 있는지 티빙에 있는지 알고 한 번에 이동하고 싶다.

## 3. 기능 요구사항
| ID | 내용 | 구분 |
|---|---|---|
| FR1 | 상단 검색창에 2글자 이상 입력 → 제목에 포함된 작품 최대 20개 (포스터·제목·연도·유형) | 필수 |
| FR2 | 작품을 누르면 **상세 팝업**: 포스터, 제목, 연도, 유형, 장르, 줄거리, 제공 OTT 뱃지, ViewFit 평균 평점·평가 수, 세대별 평균(평가 3개 이상인 연령대만) | 필수 |
| FR3 | 상세 팝업에서 좋아요(5-2), 별점 남기기(5-1) | 필수 |
| FR4 | [바로 보기] → 제공 OTT가 1개면 바로, 여러 개면 고르게 한 뒤 `deeplink_url`을 새 탭으로 연다 | 필수 |
| FR5 | [바로 보기]를 누르면 `watch_history`에 `source='direct'`로 기록 (7-2·8-2에서 사용) | 필수 |
| FR6 | 검색 결과 없음 → "찾는 작품이 아직 없어요" | 필수 |

## 4. 데이터 · API
| 방식 | 주소 | 받는 값 |
|---|---|---|
| GET | `/api/v1/contents/search/?q=폭싹` | `[{id, title, content_type, release_year, poster_url}]` |
| GET | `/api/v1/contents/{id}/` | 작품 정보 + genres + platforms(code, name, watch_url) + rating{overall, total_count, by_age_group[]} + my{score, liked} |
| POST | `/api/v1/contents/{id}/watch/` 🔒 | `{platform}` 보내면 204 |

- `GET /contents/{id}/` 응답 모양은 `app/_lib/viewfit.ts` 의 `Movie` 타입과 맞춘다.
- 검색·상세는 로그인 없이도 되고, `my` 칸과 시청 기록은 로그인했을 때만.

## 5. 규칙 · 예외
- 없는 작품 번호 → 404 "작품을 찾을 수 없어요".
- 검색어 앞뒤 공백은 지우고, 1글자 이하면 요청하지 않는다.
- 시청 기록은 같은 작품을 여러 번 눌러도 매번 남긴다 (ERD 원칙 ③ — 중복 허용).

## 6. 완료 기준
- [x] 검색창에 DB 에 있는 작품 제목 2글자 이상 입력 → 결과에 그 작품이 나온다 (11/29 정재준 PC "스파이더맨" — 인기 200편 수집이라 PC마다 있는 작품이 다름)
- [x] 결과를 누르면 상세 팝업, 제공 OTT 뱃지가 관리자 페이지의 작품 제공 OTT와 같다 (11/29 정재준 PC "스파이더맨")
- [x] [바로 보기] → OTT 검색 화면이 새 탭으로, `watch_history`에 direct 행 추가 (11/29 정재준 PC — 서버 로그 `POST /contents/13/watch/` 204, DB 에 13번 "나인 송즈" direct 행 확인)
- [x] 로그아웃 상태에서도 검색·상세는 되고 좋아요·별점은 로그인 창이 뜬다 (12/6 정재준 PC 시크릿 창(로그아웃) — 첫 화면은 로그아웃이면 로그인 화면으로 가는 1-2 설계라 `/search?q=스파이더맨` 주소로 확인: 검색 결과 나옴, 상세 팝업 열림, 하트·별점 → 로그인 창)

## 7. 범위 밖
- 배우·감독 검색, 자동 완성 순위, 상세 전용 페이지 (D5에서 페이지로 정하면 추가)

## 8. 바이브 코딩 프롬프트
### Step 1 — 검색·상세·시청 기록 API
```
docs/prd/4-1_search_detail.md 의 4번 API 3개를 만들어 줘.
상세 응답은 app/_lib/viewfit.ts 의 Movie 타입 모양에 맞추고, 평균·세대별 평균은 rating 에서 그때그때 계산해
(세대별은 age_group_at_rating 기준, 평가 3개 이상인 연령대만). 시청 기록은 watch_history 에 source='direct'.
tests.py 에 검색·없는 작품 404·로그인 안 한 상세 조회 테스트를 추가해 줘.
```
### Step 2 — 검색창 + 상세 팝업 + 바로 보기
```
docs/prd/4-1_search_detail.md 의 FR1~FR6 화면을 만들어 줘.
상단 바의 검색창("어떤 이야기를 찾으세요?")을 모든 화면 공통 컴포넌트로 만들고, 입력 0.3초 뒤 검색해.
app/_components/content-modal.tsx 로 상세 팝업을 만들고, 홈의 [상세 정보]·[바로 보기]를 이것과 연결해 줘.
OTT 가 여러 개면 OTT 뱃지 중 하나를 고르게 한 뒤 새 탭으로 열어 줘. 디자인은 Figma 9:5 의 카드·뱃지 모양을 따라 줘.
```

## 12/1 추가 — 공식 예고편 (PRD 밖 기능, 정준교 요청)
| 항목 | 내용 |
|---|---|
| 요청 | "넷플릭스처럼 처음에 대표 포스터를 보여 주다가 화면에 계속 머물면 공식 예고편, 상세 정보를 누르면 바로 예고편" |
| 홈 오늘의 추천 | 배경 = 작품 대표 이미지(`backdrop_url`) → **2초 머물면** 예고편(12/1 4초 → 2초, 미리 숨긴 채 불러옴)(소리 끔, 오른쪽 아래 소리 버튼) → 끝나면 대표 이미지. 스크롤·다른 탭·상세 팝업을 열면 멈춤, 움직임 줄이기 설정이면 이미지만 |
| 작품 상세 팝업 | 맨 위 16:9 — 대표 이미지 → 예고편 바로 재생(소리 켬 시도, 막히면 2.5초 뒤 ▶ 버튼). 예고편 없으면 이미지만 |
| 보여 주는 방식 (12/1 최종) | 재생 막대·조작 없음, **영상은 자르지 않고 YouTube 표시도 그대로**(가리던 방식은 취소). 자막: **외국 작품은 한국어 자막**(YouTube 에 있을 때), 한국 작품·한국어 예고편은 자막 없음 — 작품 원래 언어는 TMDB `original_language` |
| 데이터 | `GET /api/v1/contents/{id}/trailer/` → TMDB videos 에서 YouTube 예고편 > 티저 · 한국어 > 영어 · 공식 · 최근. **DB 저장 없음**(하루 기억), 실패·없음 → `youtube_key: null` |
| 코드 | `backend/core/tmdb.py`(`pick_trailer`·`trailer`), `views.content_trailer`, `app/_components/trailer-player.tsx`, `app/_lib/trailer.ts`, `home/today-pick.tsx`, `content-detail-modal.tsx` |
| 확인 | 테스트 3개(104개 통과), 브라우저 — 1초 이미지 · 6초 예고편(소리 끔)·소리 버튼 · 팝업 열면 홈 예고편 멈춤·팝업 예고편(소리 켬) · 닫으면 다시. YouTube 실제 재생은 서버에서 확인 ⬜ |

## 12/1 추가 — 검색 결과 화면 (PRD·Figma 밖, 정준교 요청)
| 항목 | 내용 |
|---|---|
| 요청 | "해리 포터만 치고 엔터를 눌렀을 때 해당 검색어를 포함한 작품이 한 눈에 다 볼 수 있도록" |
| 동작 | 상단 검색창 엔터 → `/search?q=검색어`. 제목에 검색어가 들어간 작품을 포스터 격자로 **최대 100개**(평가 많은 순으로 고르고, **나온 해 순으로 보여 줌** — 해리 포터 1편부터 차례로, 12/1), 전체·영화·시리즈 칩(개수), 카드 → 상세 팝업, 하트(5-2). 결과 없음 = FR6 "찾는 작품이 아직 없어요", 2글자 미만 = 안내. 입력 중 결과 창(20개)은 그대로 |
| 데이터 | `GET /api/v1/contents/search/?q=&limit=100` (`limit` 1~100, 기본 20 — 12/1 추가) |
| 코드 | `app/search/page.tsx`, `app/_components/site-header.tsx`, `app/_lib/viewfit.ts`(`searchContents`), `backend/core/views.py`(`content_search`), 테스트 `test_search_limit_for_results_page` |
| 확인 | 테스트 113개 통과, 브라우저 확인(아래 그림), 서버 확인 ⬜ |

![검색 결과 화면](../prompts/images/4-1_search_page.png)

