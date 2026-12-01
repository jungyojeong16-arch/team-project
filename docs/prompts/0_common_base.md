# 0 공통 기반 — 프롬프트 사용 기록

- PRD: [docs/prd/0_common_base.md](../prd/0_common_base.md), [docs/prd/0-4_home.md](../prd/0-4_home.md)
- 요청·확인: 정준교 / 코드 작성: AI(Claude Code)
- 커밋 주소: `https://github.com/jungyojeong16-arch/team-project/commit/<커밋 번호>`

---

### 기록 1 — 0-1 개발 환경 · DB 스키마
| 칸 | 내용 |
|---|---|
| 날짜 | 11/3 |
| 보낸 프롬프트 | "그럼 어차피 발표가 12월 중순이니까 12월 초에 한 번 해보고 지금은 이제 무엇을 하면 되는지 알려줘" → "그럼 지금 주차에 해야할 일을 해줘." |
| 기준 PRD | 0-1 개발 환경·DB 스키마 (프론트 TypeScript·Next.js / 백엔드 Python·Django / DBMS MariaDB) |
| AI가 한 일 | 최종 개념 ERD를 물리 설계로 바꿔 **테이블 14개**(Django 모델) 작성, 중복 금지·별점 0.5 단위 같은 DB 규칙 추가, 기본 데이터(장르 12·OTT 6·상황 5) 자동 입력, 백엔드 실행 설명서 작성, 물리 ERD 그림·설명 문서 작성 |
| 결과 | 커밋 [`f1ef0bd`](https://github.com/jungyojeong16-arch/team-project/commit/f1ef0bd) · `backend/` 전체, `docs/erd/ViewFit_ERD_physical.md`·`.drawio` |
| 확인 | - [x] `python manage.py migrate` 로 테이블 14개 생성 (MariaDB) <br> - [x] http://127.0.0.1:8000/api/v1/health/ 에 `"database": "mysql"` 와 기본 데이터 개수 표시 <br> - [x] 정준교 PC에서 직접 실행 확인 (11/10, 아래 기록 2) |
| 수정 요청 | 없음 |

### 기록 2 — 0-1 정준교 PC 세팅 확인
| 칸 | 내용 |
|---|---|
| 날짜 | 11/10 |
| 보낸 프롬프트 | "그럼 지금 해야하는 거 알려줘. …" → (ZIP 적용·설치 단계마다 질문) → "다 됐음." / "그러면 방금 회원가입 하고 유저 프로필 보는 것과 superuser로 로그인 후 프로필 보는 작업까지 된 것을 확인 했는데 …" |
| 기준 PRD | 0-1 완료 기준 "가입 → 설문 → 프로필까지 동작" |
| AI가 한 일 | 설치 순서 안내 (Python 3.12 · MariaDB DB 만들기 · 가상환경 · migrate · runserver · npm run dev · `.env.local`) |
| 결과 | 코드 변경 없음 |
| 확인 | - [x] 정준교 PC: 백엔드·프론트 동시 실행, 회원가입 → 프로필, 관리자 계정으로 로그인 확인 <br> - [ ] 홍준화·정재준 PC 세팅 |
| 수정 요청 | 없음 (MariaDB가 이미 설치돼 있어 설치 단계 생략) |

### 기록 3 — 0-2 공통 규칙 초안 · 0번 구조 정리
| 칸 | 내용 |
|---|---|
| 날짜 | 11/10 |
| 보낸 프롬프트 | "이거는 우리 팀장이 올린 것인데 0번부터 해서 0번을 기반으로 큰 틀을 짜고 그 밑에 1번부터 세세하게 해야한다는데 맞아?" → "선호 ott라는 것은 내가 볼 땐 선호 장르 등을 말한 것 같아. 그리고 어차피 우리 피그마와 ERD를 기준으로 해당 목록표를 짜는 거니까 아까 올려준 목록표를 팀장이 올려준 것처럼 큰 틀로 다같이 구성할 것을 먼저 0순위로 하고 그 뒤에 가지를 쳐서 각자 팀원들마다 맡아야 할 부분을 정하는 게 나을 거 같아." |
| 기준 PRD | 프로그램 목록(README), 0-2 공통 규칙 |
| AI가 한 일 | PRD를 0번 공통 기반 + 1~8번 구조로 재정리, 0-2 공통 규칙(폴더·API·이름·GitHub) 초안 작성, Figma·ERD에 없는 페르소나·대화형 설문 제외 |
| 결과 | 커밋 [`2f39ac5`](https://github.com/jungyojeong16-arch/team-project/commit/2f39ac5) (PRD 첫 작성), [`b998b00`](https://github.com/jungyojeong16-arch/team-project/commit/b998b00) (0~8번 구조) |
| 확인 | - [x] 정준교 확인 <br> - [ ] 팀원 확인 (0-2 확정) |
| 수정 요청 | 없음 |

### 기록 4 — 0-3 공통 레이아웃·부품, 0-4 홈 화면 틀
| 칸 | 내용 |
|---|---|
| 날짜 | 11/10 |
| 보낸 프롬프트 | "그럼 0번 공통 기반 바로 시작해줘" |
| 기준 PRD | 0-3 Step 1 (상단 바·프로필 메뉴·하단), 0-3 Step 2 (공통 부품), 0-4 Step 0 (홈 화면 틀) |
| AI가 한 일 | Figma에서 상단 바(144:6422)·프로필 메뉴(40:1850)·하단(144:7990)·TOP 3 카드·필터·순위 카드·펼치기 디자인 값을 읽어 공통 부품 13종 제작, 부품 모음 페이지 `/dev/components`, 메뉴용 "준비 중" 화면 6개, 홈을 영역별 부품으로 나눔 |
| 결과 | 커밋 [`0f04d58`](https://github.com/jungyojeong16-arch/team-project/commit/0f04d58) · `app/_components/` (site-header, profile-menu, site-footer, site-shell, poster-card, top-pick-card, platform-badge, filter-bar, expand-list, pagination, modal, star-rating, status-view, content-row, coming-soon, home/…), `app/_lib/catalog.ts` |
| 확인 | - [x] 타입 검사·빌드 통과 <br> - [x] 브라우저에서 홈·프로필 메뉴·부품 모음 페이지 확인 (아래 캡처) <br> - [ ] 정재준 화면 검수 |
| 수정 요청 | 테스트 중 포스터 사진을 못 불러오면 깨진 글자가 보이는 문제 → 색 배경으로 대신하도록 AI가 바로 수정 |

![공통 부품 모음](images/0-3_dev_components.png)
![프로필 메뉴](images/0-3_profile_menu.png)

### 기록 5 — 0-4 홈 화면을 Figma와 똑같이 (수정 요청)
| 칸 | 내용 |
|---|---|
| 날짜 | 11/16 |
| 보낸 프롬프트 | "첫 번째 사진은 figma 사진이고 두 번째 사진은 localhost로 열은 홈페이지 사진인데 둘이 다르지? figma와 모든 내용이 다 똑같게 해줘." (Figma 캡처 + localhost 캡처 첨부) |
| 기준 PRD | 0-4 완료 기준 "화면이 Figma 9:5 와 같다", 0-3 FR1·FR4 |
| AI가 한 일 | 원인 확인 (내 PC가 예전 코드 + 최신 코드에도 남은 차이) → Figma 9:6·9:50·9:72 값을 다시 읽어 홈 전용 상단 바(돋보기 아이콘)·하단 추가, 오늘의 추천 높이 720·빛 번짐 배경·제목 60px, 카드 줄 간격, Figma 글꼴(Noto Sans KR) 적용, 예시 포스터를 Figma처럼 색 배경으로 |
| 결과 | 커밋 [`fd5f1ca`](https://github.com/jungyojeong16-arch/team-project/commit/fd5f1ca) · `app/_components/site-header.tsx`, `site-footer.tsx`, `site-shell.tsx`, `viewfit-font.tsx`, `home/today-pick.tsx`, `home/home-rows.tsx`, `content-row.tsx`, `poster-card.tsx`, `app/page.tsx` |
| 확인 | - [x] 같은 크기로 찍어 Figma 9:5 와 비교 (아래 캡처) |
| 수정 요청 | 이 기록 자체가 수정 요청 |

![홈 화면](images/0-4_home.png)

### 기록 6 — 0-1 설정 파일 GitHub 업로드와 같은 환경 확인
| 칸 | 내용 |
|---|---|
| 날짜 | 11/16 |
| 보낸 프롬프트 | "파일 3개를 깃허브에 올리는 방법을 알려줘" → (정준교가 직접 업로드) → "다 올렸는데 한 번 확인해주고 확인 되었다면 깃허브에 있는 코드에 내용과 피그마의 내용을 비교해줘." |
| 기준 PRD | 0-1 (팀원도 GitHub만 받으면 실행 가능하게) |
| AI가 한 일 | 올린 8개 파일 확인(비밀 정보 없음), 같은 설정(Next.js 16·Tailwind 4)으로 설치·빌드, Figma 16개 화면과 비교표 작성 |
| 결과 | 정준교 업로드 커밋 [`89394d8`](https://github.com/jungyojeong16-arch/team-project/commit/89394d8), [`36564f9`](https://github.com/jungyojeong16-arch/team-project/commit/36564f9) · `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.mjs`, `postcss.config.js`, `tailwind.config.js`, `app/layout.tsx`, `app/globals.css` |
| 확인 | - [x] 오류 없이 빌드 <br> - [x] 만든 화면 6개 Figma와 같음, 설문·프로필은 다름(3번·8번에서 수정), 나머지 8개는 미제작 |
| 수정 요청 | 남은 것: `layout.tsx` 언어(ko)·밝은 모드 흰 배경, `public` 폴더 업로드 |

### 기록 7 — 0-1 DB 칸 추가 (팀 결정 D6·D7 반영)
| 칸 | 내용 |
|---|---|
| 날짜 | 11/17 |
| 보낸 프롬프트 | "그럼 이제 docs/prd/readme.md에 있는 0~8번 내용에서 0번부터 실행하자." |
| 기준 PRD | 0-1 DB 스키마 · README 5번 D6·D7 → 해당 Step 프롬프트: **2-1 Step 4** ("DB 담당이 D6 을 승인했어. content 에 backdrop_url, age_rating, runtime_minutes, episode_count, tmdb_rating, tmdb_vote_count 칸을 추가하는 migration 을 만들고 import_tmdb 에서 채워 줘. docs/erd/ViewFit_ERD_physical.md 의 content 칸 목록도 같이 고쳐 줘.") · **6-1 Step 1** ("DB 담당이 D7 을 승인했어. ranking 테이블에 score DECIMAL(5,1) 칸을 추가하는 migration 을 만들고, docs/erd/ViewFit_ERD_physical.md 의 ranking 칸 목록에 score 와 '집계 당시 값이라 저장' 이유를 적어 줘.") |
| AI가 한 일 | 0번에서 남은 일 중 코드로 할 수 있는 DB 칸 추가(D6·D7)를 DB 담당(정준교) 요청으로 진행. `content` 에 6칸, `ranking` 에 `score` 추가(`0004` migration). `import_tmdb` 가 TMDB 배경 이미지·KR 관람 등급·상영 시간·회차·TMDB 평점을 저장. 작품 카드 API·프론트 `Movie` 타입을 새 칸에 맞춤(등급 없으면 표시 안 함). ERD 문서·PRD 상태 갱신 |
| 결과 | 커밋 [`451b5ff`](https://github.com/jungyojeong16-arch/team-project/commit/451b5ff) · `backend/core/models.py`, `migrations/0004_content_card_fields_ranking_score.py`, `tmdb.py`, `serializers.py`, `tests.py`, `app/_lib/viewfit.ts`, `docs/erd/ViewFit_ERD_physical.md` |
| 확인 | - [x] `python manage.py test core` 25개 통과 (SQLite, MariaDB 둘 다) <br> - [x] MariaDB `show columns` 로 새 칸 7개 확인 (`score decimal(5,1)`) <br> - [x] 프론트 타입 검사 통과 <br> - [ ] 정준교 PC에서 `migrate` → HeidiSQL로 칸 확인 <br> - [ ] `import_tmdb` 다시 실행 → 새 칸이 채워지는지 |
| 수정 요청 | 없음 |

### 기록 8 — 0-4 홈 PRD 규칙 2개 (설문 안내 · 오류 안내) — 홍준화
| 칸 | 내용 |
|---|---|
| 날짜 | 11/23 |
| 보낸 프롬프트 | "안돼있는거 뭐있어??" → AI가 PRD 목록표를 보고 남은 일을 정리 → "홈 PRD 규칙 2개부터 ㄱㄱ" |
| 기준 PRD | 0-4 5번 규칙 · Step 2 일부 ("fetchHomeFeed 에서 404 일 때 가짜 데이터로 대신하는 부분(TODO 11/17)을 지우고, 실패하면 오류 안내와 [다시 시도] 버튼을 보여 줘.") + "설문을 안 한 회원: 오늘의 추천 자리에 '취향을 알려주시면 딱 맞는 작품을 골라 드릴게요 [설문하기]'" |
| AI가 한 일 | `SurveyPrompt`(오늘의 추천과 같은 배경, [설문하기] → `/onboarding`)를 만들고 홈이 계정의 `survey_completed` 로 오늘의 추천과 설문 안내 중 하나를 보여 주게 함. `fetchHomeFeed` 의 404·연결 실패 대체 처리를 지워 홈의 기존 `ErrorState`(다시 시도)가 나오게 함. 백엔드 주소가 아예 없을 때의 화면 미리보기용 샘플은 남김. PRD 0-4 상태·목록표 0-4 줄(옛날 "랭킹은 임시")을 최신으로 |
| 결과 | 커밋 [`4b4ba24`](https://github.com/jungyojeong16-arch/team-project/commit/4b4ba24) · `app/_components/home/today-pick.tsx`, `app/page.tsx`, `app/_lib/viewfit.ts` |
| 확인 | - [x] 타입 검사 통과 <br> - [x] 설문 안 한 계정(브라우저 저장값을 잠깐 바꿔서) → 설문 안내, [설문하기] 주소 `/onboarding` <br> - [x] 홈 피드 요청을 실패시킴 → "서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요." + [다시 시도], 샘플 데이터 안 나옴 → 다시 누르면 정상 <br> - [ ] 정재준 화면 검수 (설문 안내는 Figma 에 없는 상태) |
| 수정 요청 | 없음. AI가 확인하다 고친 것: 설명 문장이 단어 중간("드 / 려요")에서 줄바꿈 → `break-keep` |

### 기록 9 — 0-4 홈·4-1 상세 팝업 공식 예고편 (12/1, PRD 밖 — 정준교)
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "(홈 오늘의 추천 화면 캡처 2장) 여기서 아무것도 안 보이는데 이 상황에서 넷플릭스처럼 처음에 해당 작품의 대표 포스터를 보여주다가 사용자가 화면에 계속 머물러 있으면 해당 작품의 공식 예고편이 나오게 하고 싶어. 그리고 상세 정보를 누르면 바로 해당 작품의 예고편이 보여지게 하고 싶어." |
| 기준 PRD | PRD 에 없는 기능 — 요청한 사람(정준교)이 직접 요청. 0-4·4-1 PRD 맨 아래 "12/1 추가" 에 정리 |
| AI가 한 일 | 교수님 단계별 방식대로 3단계로 나눠 단계마다 테스트·커밋 — Step 1 예고편 API(TMDB videos, DB 저장 없음) `7b42042` · Step 2 홈 대표 이미지 → 4초 뒤 예고편·소리 버튼 `7176a45` · Step 3 상세 팝업 예고편 `ada009e` |
| 결과 | 공용 부품 `app/_components/trailer-player.tsx` 새로 만듦 |
| 확인 | - [x] 테스트 104개 통과(MariaDB)·타입 검사<br>- [x] 브라우저(YouTube 대신 가짜 영상 페이지): 1초 이미지 → 6초 예고편(소리 끔) → 소리 버튼 → 상세 팝업에서 예고편(소리 켬)·홈 예고편 멈춤 → 닫으면 다시<br>- [ ] 서버에서 실제 YouTube 예고편 재생 |
| 수정 요청 | 없음 |

### 기록 10 — 0-4 홈 세대별 교차 평점 · 또래가 극찬한 작품 연결 (12/1 — 정준교)
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "세대별 교차 평점 연결 시작하자" — 기준: 0-4 PRD FR5·FR6, 4번 표의 `cross_age_picks`("20·30·40대 평균 차이가 큰 작품, 각 연령대 평가 3개 이상")·`peer_picks`("내 연령대 평균 높은 순 10개, 평가 3개 이상"), 5번 "평가가 부족한 영역은 숨긴다" |
| 기준 PRD | 0-4 FR5·FR6, 4번, 5번, 완료 기준 4 |
| AI가 한 일 | Step 1 백엔드: 교차 평점을 평가 수 순(임시) → **세대 간 차이(Δ) 큰 순**, 새 칸 `peer_picks` = 6-2 `generation_rows` 내 연령대 1~10위 `d1575fc` · Step 2 화면: 서버 순서 그대로, 빈 줄 숨김 (이 기록 바로 앞 커밋) |
| 결과 | `backend/core/home.py`(`age_gap`), `app/page.tsx`, `home-rows.tsx` |
| 확인 | - [x] 테스트: Δ 2.0 > 0.5 > 0 순서, 20·30·40대 숫자 = 직접 계산(4.0·3.5·4.0), 또래 = `/rankings/generation/?age=20s` 1~10위, 연령대 없으면 빈 목록 (109개 통과)<br>- [x] 브라우저: 화면 순서 = API 순서, Δ 2.1 → 1.9 → … 내림차순, 또래 줄 = 세대별 랭킹 1~10위 |
| 수정 요청 | 없음 |

### 기록 11 — 예고편을 자르지 않고, 외국 작품은 한국어 자막 (12/1 — 정준교)
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "그냥 어차피 유튜브 영상으로 보여줄 거 화면 자르지 말고 다 보여주고 한국 작품은 자막 키지 말고 외국 작품은 한국어 자막 켜서 예고편 보이게 해줄 수 있어?" |
| 기준 PRD | 0-4·4-1 12/1 예고편 부록 (PRD 밖 기능) |
| AI가 한 일 | 자르기·숨기기 0 으로(YouTube 표시 그대로), 서버가 작품 원래 언어로 후보마다 자막 여부를 알려 주고 화면이 YouTube 자막 설정을 붙임. 한국어 예고편은 외국 작품이어도 자막 끔(이미 한국어라서) |
| 결과 | 커밋: `8036206` · `backend/core/tmdb.py`, `views.py`, `tests.py`, `app/_lib/trailer.ts`, `app/_components/trailer-player.tsx`, `home/today-pick.tsx` |
| 확인 | - [x] 테스트 112개 통과 · 타입 검사 통과 <br> - [x] 브라우저(가짜 YouTube): 외국 작품만 자막 값, 팝업 잘림 0px, 홈 2초 <br> - [ ] 서버에서 실제 YouTube 자막이 한국어로 나오는지 (정준교) |
| 수정 요청 | 없음 |
