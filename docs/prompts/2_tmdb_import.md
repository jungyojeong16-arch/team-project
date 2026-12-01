# 2 작품 데이터 수집 — 프롬프트 사용 기록

- PRD: [docs/prd/2-1_tmdb_import.md](../prd/2-1_tmdb_import.md)
- 요청·확인: 홍준화 (기록 3은 정준교) / 코드 작성: AI(Claude Code)

> **원문에 대해 (정직하게)**: 2-1 작업(11/17)은 claude.ai 의 다른 Claude Code 세션에서 해서, 그때 보낸 문장 원문이 이 저장소나 지금 PC 에 남아 있지 않습니다.
> 아래 "보낸 프롬프트"는 커밋 기록·PRD Step 프롬프트·작업 일지로 다시 정리한 것이고, 원래 대화는 각 기록의 **세션 주소**에서 볼 수 있습니다.
> 세션에서 원문을 찾으면 이 칸에 그대로 붙여 넣어 주세요. (11/23 정리 — 홍준화 요청)

---

### 기록 1 — 2-1 Step 1~3 (TMDB 연결 · import_tmdb 명령 · 시연 데이터 seed_demo)
| 칸 | 내용 |
|---|---|
| 날짜 | 11/17 |
| 보낸 프롬프트 | 원문 기록 없음 — 세션 `https://claude.ai/code/session_01Bv65Y69YU5vXvKL3GgBA6h` (3-1 과 같은 세션). 커밋 내용으로 보면 PRD 2-1 Step 1~3 을 순서대로 요청 |
| 기준 PRD | 2-1 [8. 바이브 코딩 프롬프트](../prd/2-1_tmdb_import.md) **Step 1** TMDB 연결 모듈(키는 `.env`, 3번 재시도·0.25초 쉬기) · **Step 2** `import_tmdb`(FR1~FR7: 장르 연결 표·상황 규칙 표, `update_or_create`, 6개 OTT 없으면 건너뜀, 가짜 TMDB 응답 테스트) · **Step 3** `seed_demo`(FR8: 연령대 6 × 10명 = 가상 회원 60명, 0.5 단위 평점·좋아요, seed 고정, `--clear`) |
| AI가 한 일 | `backend/core/tmdb.py`(TMDB 호출·재시도, 장르는 TMDB 장르 번호로 연결, OTT 6개는 TMDB 한국 제공처 이름으로 연결, 상황(TPO) 연결 규칙, OTT 바로가기 = 각 OTT **검색 주소** — 작품별 공식 주소가 TMDB 에 없음), 명령 `import_tmdb`·`seed_demo`, 가짜 TMDB 응답 테스트 7개(그때 총 21개), `backend/README.md` 사용법·TMDB 키 받는 법. PRD 와 다르게 한 것: 기본 수집 수를 영화 100 + 시리즈 100 으로 (PRD Step 2 예시는 500 + 500 — `--movies`·`--series` 로 늘릴 수 있음) |
| 결과 | 커밋 [`9cda9f9`](https://github.com/jungyojeong16-arch/team-project/commit/9cda9f9) · 실제 수집 확인 반영 [`6eab85c`](https://github.com/jungyojeong16-arch/team-project/commit/6eab85c) · `backend/core/tmdb.py`, `management/commands/import_tmdb.py`, `seed_demo.py`, `tests.py`(ImportTmdbTests·SeedDemoTests), `config/settings.py`, `.env.example` |
| 확인 | **11/17** 실제 TMDB 로 영화 20 + 시리즈 20 수집 — OTT 6개 이름 연결·장르 번호 일치, 다시 실행하면 수정만 (PRD 상태 칸) <br> **11/23 홍준화 PC DB 확인** <br> - [x] 작품 200개(영화 100·시리즈 100), 같은 (tmdb_id, 유형) 중복 0개 → 다시 실행해도 두 배가 되지 않음 (테스트 `test_running_twice_updates_instead_of_duplicating` 도 통과) <br> - [x] 200개 모두 포스터 주소·장르·제공 OTT·상황(TPO) 연결 있음 (OTT별: 넷플릭스 95, 디즈니+ 57, 왓챠 48, 웨이브 37, 티빙 34, 쿠팡플레이 1) <br> - [x] `seed_demo` → 가상 회원 60명·평점 1,850개, `--clear` 는 테스트 `test_seed_and_clear` 로 확인 (진짜 회원은 그대로) <br> - [x] `python manage.py test core` 통과 (11/23 기준 전체 74개) <br> - [ ] `deeplink_url` 을 열면 OTT 검색 화면이 나오는지 — 6개 OTT 직접 열어 보기 남음 |
| 수정 요청 | 없음 (TMDB 키 형식 문제는 기록 3) |

### 기록 2 — 2-1 Step 4 (D6 작품 카드 칸)
0번 기록 7(11/17, D6·D7 반영)과 같은 작업입니다 → [0_common_base.md 기록 7](0_common_base.md)

### 기록 3 — TMDB 짧은 API 키도 받기 (수정)
| 칸 | 내용 |
|---|---|
| 날짜 | 11/17 |
| 보낸 프롬프트 | 원문 기록 없음 — 세션 `https://claude.ai/code/session_01AGHPrWPVMewxqzuUC2ocdc`. 작업 일지(`docs/WORKLOG.md` 11/17 "0-1 DB 칸 추가 (D6·D7) + TMDB 키 형식 수정")에는 **요청: 정준교** 로 적혀 있음. 11/21 팀 공지: "TMDB 키 문제 해결 → 작품 데이터 수집 성공 (32자 짧은 API 키도 이제 그대로 쓸 수 있어요)" |
| 기준 PRD | 2-1 FR (TMDB 키는 `backend/.env` 의 `TMDB_API_TOKEN`) — Step 프롬프트에 없던 수정 |
| AI가 한 일 | `tmdb.py`: 긴 "API 읽기 액세스 토큰"뿐 아니라 32자 짧은 "API 키"도 받게 함, 붙여 넣을 때 섞인 따옴표·`Bearer ` 를 지움, 키 오류 안내에 키 길이를 보여 줌(키 자체는 안 보여 줌). 테스트 추가 |
| 결과 | 커밋 [`2c8e557`](https://github.com/jungyojeong16-arch/team-project/commit/2c8e557) · `backend/core/tmdb.py`, `tests.py`(`test_token_forms`), `backend/README.md` |
| 확인 | - [x] 테스트 `test_token_forms` 통과 <br> - [x] 정준교 PC 에서 짧은 API 키로 수집 성공 (11/21, PRD 상태 칸) |
| 수정 요청 | — (이 기록 자체가 수집이 안 되던 문제에 대한 수정) |

### 기록 4 — 서버에서 디즈니+ 바로가기를 첫 화면으로 (`import_tmdb --relink`)
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "지금 다시 팀원들이 수정한거 있나 확인해보고 기존 작업물올렸을때 문제되는것들 수정해줘" |
| 기준 PRD | 2-1 FR5(`deeplink_url`), 6. 완료 기준 "deeplink_url 을 열면 해당 OTT 검색 화면" |
| AI가 한 일 | 11/30 서버(MariaDB·DEBUG=False) 기준으로 2·3·7 점검 → 디즈니+ 바로가기만 문제(서버에서도 오류 페이지). Chrome 으로 검색 주소 3가지(`/search?q=`·`/ko-kr/search?q=`·`/ko-kr/browse/search?q=`) 다시 열어 봐도 모두 없는 페이지, 첫 화면 `/ko-kr` 은 정상 → `tmdb.SEARCH_URLS` 의 디즈니+ 를 첫 화면으로. 이미 모은 DB 를 고치려고 `import_tmdb --relink`(TMDB 접속·키 없이 바로가기 주소만 다시 만듦) 추가. MariaDB 시간대 문제 날짜 조회·하드코딩된 localhost 주소는 없음 확인 |
| 결과 | 커밋: 이 기록과 같은 커밋 · `backend/core/tmdb.py`, `management/commands/import_tmdb.py`, `tests.py`(`test_relink_rebuilds_ott_links_without_tmdb`), `backend/README.md`, `docs/prd/2-1_tmdb_import.md` |
| 확인 | - [x] 테스트 101개 통과 (SQLite) · 타입 검사 통과 <br> - [x] 홍준화 PC `import_tmdb --relink` → 272개 중 57개(디즈니+ 전부) 바뀜, 다시 실행하면 0개 <br> - [ ] 서버에서 `--relink` (정준교) <br> - [ ] 정재준 PC `--relink` |
| 수정 요청 | 없음 |

### 기록 5 — 한국 작품·명작 따로 수집 (+ 가상 평점 수 맞추기)
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "한국 작품들과 한 때 유명했던 작품들, 그리고 요즘 유명하는 작품들 중에 우리 브라우저에는 없는 게 많은데 그것은 TMDB에서 상위 200개의 데이터만 가져와서 그런거야?" → AI 가 원인(전 세계 인기도 순 200개만)과 방법 3가지(한국 작품 따로 · 명작 따로 · 가상 평점을 작품 수에 맞춰) 설명 → "응 1~3번 진행해줘" |
| 기준 PRD | 2-1 FR1(수집 수·방법), FR8(가상 평점) — 요청: 정준교 |
| AI가 한 일 | `tmdb.DISCOVER_SOURCES` 4가지(요즘 인기 / 한국어·인기순 / 한국어·평가 많은 순 / 평가 많은 순), `import_tmdb` 기본 각각 150 + 100 + 50 (`--korean`·`--classic`), 겹치는 작품은 한 번만 세고 모자라면 다음 작품. `seed_demo` 회원당 평점 수를 작품 수 비율로(`ratings_range`) |
| 결과 | 커밋: `8d8d9d0` · `backend/core/tmdb.py`, `management/commands/import_tmdb.py`, `seed_demo.py`, `tests.py`, `backend/README.md`, `deploy/setup_server.sh`, `docs/prd/2-1_tmdb_import.md` |
| 확인 | - [x] 테스트 111개 통과 (MariaDB, 새 2개) <br> - [ ] 서버에서 다시 수집 → 한국 작품(예: 기생충·오징어 게임)·명작 검색되는지 (정준교) <br> - [ ] 세대별 랭킹·홈 교차 평점이 비지 않는지 |
| 수정 요청 | 없음 |

### 기록 6 — 가상 평점을 실제 TMDB 평점 바탕으로
| 칸 | 내용 |
|---|---|
| 날짜 | 12/1 |
| 보낸 프롬프트 | "평점을 실제로 해당 작품의 평점을 기반으로 가상 평점을 넣어줘. 실제로는 인기 있는 작품이 우리 브라우저에서는 가상 평점으로 인해 인기 없는 작품으로 분류되는 경우가 많아서 top 랭킹에 없는 경우가 많더라구." |
| 기준 PRD | 2-1 FR8 (가상 평점) — 요청: 정준교 |
| AI가 한 일 | `seed_demo`: 점수 중심 = TMDB 평점(평가 수로 보정) ÷ 2, 연령대 취향 ±0.2~0.6, 유명한 작품일수록 자주 평가. 테스트 2개 |
| 결과 | 커밋: `d0951a7` · `backend/core/management/commands/seed_demo.py`, `tests.py`, `docs/prd/2-1_tmdb_import.md` |
| 확인 | - [x] 테스트 116개 통과 <br> - [ ] 서버 `seed_demo`·`build_rankings` 뒤 통합·세대별 랭킹 TOP 에 실제 인기작 (정준교) <br> - [ ] `recommend_accuracy` 다시 실행·문서 숫자 고치기 |
| 수정 요청 | 없음 |

