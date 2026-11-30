# 8 마이페이지 — 프롬프트 사용 기록 (요청·확인: 정재준)

PRD: [8-1 프로필·취향 수정](../prd/8-1_profile_taste.md) · [8-2 최근 관심사 반영](../prd/8-2_interest_update.md)

### 기록 1 — 8-1 Step 3 취향 수정 화면
| 칸 | 내용 |
|---|---|
| 날짜 | 11/23(시작, GitHub Copilot) · 11/24(마무리, Claude Code) |
| 보낸 프롬프트 | 11/23: PRD Step 3 프롬프트를 Copilot 에 보냄 — Copilot 대화라 **원문이 남아 있지 않음**. 아래는 PRD Step 3 원문:<br>`Figma 노드 220:5925 "취향 수정" 을 app/me/taste/page.tsx 로 만들어 줘. 설문(app/onboarding)의 선택 컴포넌트를 재사용하고, 처음에 /me/ 값으로 채워 줘. [변경사항 저장] → PUT /me/survey/ 성공 후 POST /recommendations/refresh/ 를 부르고 프로필로 이동, [취소] → 프로필.`<br>11/24 (Claude Code, 인계 메시지 중 해당 부분): "8-1 Step 3 취향 수정 화면 … 아직 안 한 것: git status 로 실제 바뀐 파일 확인, 브라우저 확인 … Figma 220:5925 와 비교 (한 줄 소개 D8 은 팀 결정 전이라 넣지 않음) … WORKLOG·PRD·README·prompts 기록 → 커밋" |
| 기준 PRD | 8-1 FR8~FR10, Step 3 |
| AI가 한 일 | Copilot: 화면 초안, 설문 부품을 `app/_components/survey-questions.tsx` 로 복사, `refreshRecommendations()`.<br>Claude Code: 점검 후 수정 — ① 공용 장르 부품에 설문 화면에 없던 안내 상자가 들어가 설문 화면이 바뀌던 것 되돌림 ② `onboarding/page.tsx` 에 남은 옛 부품 두 벌 삭제 ③ `viewfit.ts` 주석 글자 실수 되돌림 ④ 다른 브라우저에서 저장하면 기억에 남는 작품이 지워지던 버그(`account.ts` 가 `memorable_contents` 를 받도록) ⑤ Figma 220:5925 와 비교해 기본 정보(○ 선택, 위아래 배치)·장르(체크 3칸, 개수, 요약+안내 상자)·왼쪽 안내 문구·보라 강조색(`#b99aff`) 맞춤 |
| 결과 | 커밋: `bf6f543`, 파일: `app/me/taste/page.tsx`, `app/_components/survey-questions.tsx`, `app/onboarding/page.tsx`, `app/_lib/account.ts`, `app/_lib/viewfit.ts` |
| 확인 | - [x] 취향 수정 화면에 기존 설문 값이 채워져 있다 (정재준 PC)<br>- [x] 저장 → `/profile`, 다시 열면 바뀐 값 유지, 취소 → `/profile`<br>- [x] `/onboarding` 설문 화면이 전과 같다<br>- [ ] 비선호에 공포 추가 후 저장 → 맞춤 추천에서 공포 작품이 사라진다 (작품 데이터 수집 후)<br>- [ ] 화면이 Figma 220:5925 와 같다 — 기억에 남는 작품 카드(포스터)·한 줄 소개(D8) 남음 |
| 수정 요청 | "Figma와 차이: 기본 정보·장르·왼쪽 문구를 Figma대로 고치고, 기억에 남는 작품 카드는 다음 작업으로" (11/24, A안 선택) |

### 기록 2 — 8-1 Step 1 프로필 요약 API (PRD 정리 → 1·2·3단계)
`GET /api/v1/me/profile-summary/` — 계산 `backend/core/profile.py`, 주소 `views.profile_summary`·`urls.py`, 테스트 `ProfileSummaryTests` 8개

#### 2-0. PRD 정리 (11/29)
| 칸 | 내용 |
|---|---|
| 보낸 프롬프트 | "마이페이지 프로필 요약 API 를 만들 거야. docs/prd/8-1_profile_taste.md 의 FR1~FR7 기준. a. 좋아요 수, 남긴 평점 수, 나의 평균 평점 b. 최근 남긴 평점 3개 c. 장르 비율 상위 3개, 주로 찾는 시청 상황 d. 내 평균 vs 같은 작품의 내 연령대 평균 e. 가입일. 좋아요(5-2)는 아직 없으니 0 이나 빈 목록으로 두고, 나중에 연결하기 쉽게 해 줘. 이 내용으로 Step 1 PRD 를 정리해 줘. 아직 코드는 만들지 마."<br>→ "3가지 다 좋아(또래 평균에서 나 빼기, 4.0점 이상, 취향 키워드는 이번엔 빼기). PRD 정리 먼저 커밋해 줘. … 그다음 이 PRD 를 3단계 프롬프트로 나눠 줘. 각 단계마다 지시 사항과 내가 직접 확인할 방법을 넣어 줘." → "3단계 프롬프트를 PRD 에 넣고 커밋해 줘" |
| AI가 한 일 | PRD Step 1 에 범위 표·계산 규칙·응답 예시·테스트 ①~⑥·3단계 프롬프트와 단계별 직접 확인 목록. 5-1 의 `rating.summary()`(a)·`rating.my_ratings()`(b)를 그대로 쓰기로, 좋아요는 `content_like` 표를 그대로 읽어 5-2 후 자동 반영 |
| 결과 | 커밋 `1c44235`(범위·규칙·응답 예시), `0eebcd8`(3단계 프롬프트) |

#### 2-1. 1단계 — API 뼈대 + a(숫자 3개)·b(최근 평점 3개)·e(가입일) (11/29~30)
| 칸 | 내용 |
|---|---|
| 보낸 프롬프트 | "PRD 에 넣은 8-1 Step 1 의 1단계 프롬프트대로 진행해 줘. 끝나면 커밋하지 말고 멈춰." (PRD Step 1 '1단계' 프롬프트 원문) |
| AI가 한 일 | `profile.py`(새) — `stats` = `rating.summary()`, `recent_ratings` = `my_ratings()` 첫 쪽 3개(응답 모양은 5-1 `_my_rating_payload`), `joined_at`, taste·peer 는 응답 예시 모양의 빈 값. `views.profile_summary`, `urls.py` 한 줄. 테스트 3개(① 활동 없는 회원, ⑥ 로그인 필요, 최근 3개 = `/me/ratings/` 첫 쪽) |
| 결과 | 커밋 `27e480a` — 테스트 95개 OK |
| 확인 | - [x] 콘솔로 평점 4개(5.0·4.0·3.5·2.5) 저장(201 ×4) → `rating_count` 4 · `rating_average` 3.8 (3.75 반올림)<br>- [x] `recent_ratings` 4→3→2번 (최근 평가순 3개)<br>- [x] `like_count` 0 · `joined_at` 2026-11-17 = 관리자 페이지 |
| 수정 요청 | 없음 (평점을 처음 남기는 화면 버튼이 아직 없어 — 4-1 FR3 예정 — 브라우저 콘솔에서 5-1 평점 API 로 저장) |

#### 2-2. 2단계 — c(장르 비율 상위 3개 · 주로 찾는 시청 상황) (11/30)
| 칸 | 내용 |
|---|---|
| 보낸 프롬프트 | "문제없으면 1단계 커밋해 줘. push 는 하지 마. 그다음 2단계 프롬프트대로 진행하고 끝나면 커밋하지 말고 멈춰." (PRD Step 1 '2단계' 프롬프트 원문) |
| AI가 한 일 | `genre_ratio()` — 좋아요 ∪ 4.0점 이상 평점 작품(중복 1번)의 장르 %, 상위 3개(같으면 이름순), 없으면 설문 선호 장르(`survey`)·그것도 없으면 `none`. `main_situation()` — [바로 보기] **전에** 상황(tpo) 있는 추천으로 받은 작품만, 같은 작품을 여러 상황에서 받았으면 직전 추천, 최다 상황(같으면 최근). %는 사사오입. 테스트 3개(④ 활동 기준·설문 기준, ⑤ 시청 상황) |
| 결과 | 커밋 `b91a843` — 테스트 98개 OK |
| 확인 | - [x] `taste.basis` activity, `genres` SF 50% · 액션 50% (4점 이상 아이언맨·스파이더맨 둘 다 액션·SF)<br>- [x] "혼자 보는 밤" 탭에서 [바로 보기] → `main_situation` "혼자 보는 밤" |
| 수정 요청 | "'시카타자기' 탭을 고르고 [바로 보기]를 2번 눌렀는데 main_situation 이 아직 null 이야. 원인 찾아 줘. 고치기 전에 무엇이 문제인지 먼저 설명해 줘." → 원인: "시카고 타자기"는 작품 이름이고 '전체 상황' 목록에서 누름 — 추천 150개가 모두 상황 없음이라 규칙상 null(코드 문제 아님), 바로 보기 기록도 1번만. **결정: '전체 상황'은 지금 규칙대로 안 셈** |

#### 2-3. 3단계 — d(또래 비교) + 기록 (11/30)
| 칸 | 내용 |
|---|---|
| 보낸 프롬프트 | "2단계 커밋해 줘. push 는 하지 마. 그다음 3단계 프롬프트대로 진행하고 끝나면 커밋하지 말고 멈춰." (PRD Step 1 '3단계' 프롬프트 원문) |
| AI가 한 일 | `peer()` — 지금 내 연령대 기준, 같은 작품을 평가 당시 내 연령대였던 다른 회원(나 제외) 평균과 비교, 비교 대상 없는 작품 제외, 내 평균·또래 평균·차이·비교 작품 수(소수 1자리 사사오입), 연령대 응답 안 함이면 null. 테스트 2개(② 또래 비교 계산 — 지금 30대지만 평가 당시 20대인 회원은 포함, ③ 응답 안 함 → null). WORKLOG·PRD 상태·상태표·이 기록 갱신 |
| 결과 | 커밋 `d53d1e3`(코드) + 기록 커밋 — 테스트 100개 OK |
| 확인 | - [x] `peer` 20대 · `compared_count` 4 · `my_average` 3.8 · `peer_average` 3.4 · `difference` 0.4 = PRD 확인 SQL(HeidiSQL) 결과<br>- [x] 연령대 "응답 안 함" 저장 → `peer` null (확인 후 20대로 되돌림) |
| 수정 요청 | 없음 |

#### Step 1 에서 뺀 것 · 다음
- 뺀 것: FR2 최근 좋아요 4개(5-2 후 `recent_likes`), 취향 키워드, FR6 세대별 평점 미리보기, 한 줄 소개(D8)
- 참고: 5-1 `rating.summary()` 평균은 파이썬 `round()` 라 3.25 → 3.2 (짝수 쪽) — 정준교에게 알림 필요
- 다음: Step 2 프로필 화면 (Figma 130:846, `/me/profile-summary/` + 5-1 `profile-header.tsx`)