# ViewFit 작업 일지 (팀 공용)

**누가 Claude로 무엇을 했는지** 모아 두는 곳입니다. 세 사람의 Claude는 서로의 대화를 볼 수 없어서, 이 파일이 유일한 연결 고리입니다.
- 작업을 **시작할 때**: 맨 위 10개 항목을 읽기 (Claude가 `CLAUDE.md` 안내대로 자동으로 읽음)
- 작업을 **끝낼 때**: 맨 위에 항목 추가 → 커밋 → push
- 최신이 맨 위. 날짜는 한국 시간. 양식은 `CLAUDE.md` 2번 참고.

> 11/21 이전 항목은 GitHub 커밋 기록으로 정리했습니다. 커밋에 요청한 사람이 적혀 있지 않은 것은 "요청: 기록 없음"으로 두었습니다 — 본인 작업이면 이름을 채워 주세요.

---
### 12/1 · 홈·상세 팝업 공식 예고편 (넷플릭스 방식, PRD 밖) · 요청: 정준교
- 한 일: 홈 오늘의 추천 배경을 작품 대표 이미지로 바꾸고 **4초 머물면 공식 예고편**(소리 끔·소리 버튼, 끝나면 이미지), 작품 상세 팝업 맨 위에 **예고편 바로 재생**. 예고편은 `GET /api/v1/contents/{id}/trailer/` 가 TMDB 에서 찾아 줌(DB 저장 없음, 하루 기억). 단계마다 커밋: `7b42042`(API) · `7176a45`(홈) · `ada009e`(팝업)
- 공용 파일 (팀 단톡방에 알리기): ① `content-detail-modal.tsx`(4-1 정재준) 맨 위에 예고편 영역 + 열림/닫힘 이벤트 export ② `tmdb.py`(2-1 홍준화) 에 `pick_trailer`·`trailer`, `get()` 에 선택 값 `_retries`·`_timeout`(수집 명령은 그대로) ③ 새 공용 부품 `app/_components/trailer-player.tsx`
- 확인: 테스트 104개 통과(MariaDB, 새 3개), 타입 검사 통과. 브라우저(이 환경은 YouTube·TMDB 가 막혀 가짜 영상 페이지로): 1초 대표 이미지 → 6초 예고편(소리 끔) · 소리 버튼 · 팝업 열면 홈 예고편 멈춤·팝업 예고편(소리 켬) · 닫으면 다시
- 남은 일·주의: **서버에서 실제 YouTube 확인 필요** (정준교 `update.sh` 후). 퍼가기가 막힌 예고편·예고편 없는 작품은 대표 이미지만 나옴. 브라우저가 소리 있는 자동 재생을 막으면 팝업은 2.5초 뒤 ▶ 버튼이 보임. Figma 에 없는 영역이라 정재준 검수 때 같이 봐 주기

### 12/1 · 서버 설치 스크립트 — 작품이 100개보다 적으면 다시 수집 · 요청: 정준교
- 한 일: 홍준화 점검(서버 시리즈 11개) 원인 — 11/30 `8b592aa` 의 "이어서 하기"가 영화·시리즈가 **0개일 때만** 수집해서, 끊긴 뒤 다시 실행해도 시리즈를 더 받지 않았음. `deploy/setup_server.sh` 6단계를 **100개보다 적으면 모자란 쪽만** `import_tmdb --movies/--series` 로 다시 받도록 고침 (홍준화 제안)
- 확인: `bash -n` 문법 확인. 지금 서버는 이 스크립트가 아니라 홍준화가 공유한 명령(`update.sh` → `import_tmdb --movies 0 --series 100` → `--relink` → `seed_demo` → `build_rankings` → `recommend_accuracy`)으로 정준교가 고침
- 남은 일·주의: 없음

### 12/1 · 서버에 올린 2·3·7 점검 — 디즈니+ 바로가기를 첫 화면으로 · 요청: 홍준화
- 한 일: 11/30 서버(MariaDB·`DEBUG=False`) 기준으로 홍준화 담당 2·3·7 점검. ① 디즈니+ [바로 보기]가 서버에서도 "없는 페이지" → `backend/core/tmdb.py` 디즈니+ 주소를 첫 화면 `https://www.disneyplus.com/ko-kr` 로 (12/1 Chrome 에서 검색 주소 3가지 다시 열어 봐도 모두 없는 페이지, 첫 화면은 정상. 검색어는 안 이어짐) + **`python manage.py import_tmdb --relink`** 추가 — TMDB 접속·키 없이 저장된 바로가기 주소만 다시 만듦 ② MariaDB 에서 시간대 때문에 틀어지는 날짜 조회(`__date` 등)·하드코딩된 localhost 주소는 없음 → 고칠 것 없음
- 커밋: (이 항목과 같은 커밋)
- 확인: 테스트 101개 통과(SQLite, 새 테스트 1개), 타입 검사 통과. 홍준화 PC `--relink` → 바로가기 272개 중 57개(디즈니+ 전부) 바뀜, 다시 실행하면 0개
- 남은 일·주의: **정준교 — 서버에서 `bash /srv/viewfit/deploy/update.sh` 다음에 `cd /srv/viewfit/backend && .venv/bin/python manage.py import_tmdb --relink` 한 번** (update.sh 는 작품 데이터를 다시 만들지 않아서 따로 해야 서버의 디즈니+ 주소가 바뀜). 시간 되면 같은 곳에서 `.venv/bin/python manage.py recommend_accuracy`(1~2분, 추천 정확도 ②)도 돌려서 결과를 단톡방에. **정재준 — 정재준 PC 에서도 `import_tmdb --relink` 한 번**. 4-1 상세 팝업 문구 "각 OTT의 작품 검색 결과로 연결됩니다."(`content-detail-modal.tsx`)는 이제 디즈니+ 만 첫 화면이라 조금 달라짐 — 고칠지는 4-1 담당이 정하기. 서버의 7-2 재방문 팝업은 `FEEDBACK_DELAY_HOURS` 기본 12시간이라 통합 테스트 참가자는 **다음 날 다시 들어와야** 팝업이 뜸 (추천 정확도 ④ 별점 모으기)

### 11/30 · 8-1 프로필 요약 API (Step 1, 1~3단계) · 요청: 정재준
- 한 일: `GET /api/v1/me/profile-summary/` 🔒 — 계산은 `backend/core/profile.py` 새 파일 (저장 안 함). `stats`(좋아요·평점 수·평균 = 5-1 `rating.summary()`), `recent_ratings`(5-1 `my_ratings()` 첫 쪽 3개, `/me/ratings/` 와 같은 모양), `taste`(좋아요 ∪ 4.0점 이상 작품의 장르 비율 상위 3개 — 없으면 설문 선호 장르, 주로 찾는 시청 상황 — 상황 있는 추천을 받은 뒤 [바로 보기]를 누른 작품만), `peer`(같은 작품의 평가 당시 내 연령대 다른 회원 평균과 비교, 나 제외, 연령대 응답 안 함이면 null), `joined_at`
- 5-2(정준교) 참고: 좋아요는 `content_like` 표를 그대로 읽어서 **좋아요 저장이 생기면 이 API는 고치지 않아도 숫자·장르 비율에 반영됨**. 최근 좋아요 4개(FR2)는 5-2 후 `recent_likes` 칸 추가 예정
- 커밋: `1c44235`·`0eebcd8`(PRD 정리·3단계 프롬프트) · `27e480a`(1단계) · `b91a843`(2단계) · `d53d1e3`(3단계) · 기록은 이 항목과 같은 커밋
- 확인: 테스트 8개 추가·전체 100개 통과(MariaDB). 정재준 PC 브라우저 콘솔 — 1단계: 평점 4개(5.0·4.0·3.5·2.5) → 4개·3.8, 최근 3개 = 나의 평점 첫 쪽, 좋아요 0, 가입일 = 관리자 페이지 / 2단계: activity·SF 50%·액션 50%, "혼자 보는 밤" 탭 [바로 보기] 후 주로 찾는 상황 "혼자 보는 밤" / 3단계: 20대 4편·3.8 vs 3.4·차이 0.4 = PRD 확인 SQL, 연령대 응답 안 함 → peer null
- 남은 일·주의: Step 2 프로필 화면(Figma 130:846, `profile-header.tsx` 사용). 취향 키워드·FR6·한 줄 소개(D8)는 이번에 뺌. **정준교**: `rating.summary()` 평균은 파이썬 `round()` 라 3.25 → 3.2 (짝수 쪽 반올림) — 프로필 요약의 장르 %·또래 비교는 사사오입으로 계산함. "전체 상황" 추천에서 누른 [바로 보기]는 주로 찾는 상황에 안 셈(11/30 정재준 결정)

### 11/30 · AWS 서버 구축 완료 (서버 안 DB·백엔드·프론트) · 요청: 정준교
- 한 일: 정준교 AWS 계정(무료 플랜, 서울)에 EC2 `viewfit-server`(Ubuntu 24.04, m7i-flex.large 8GB, 30GiB) + 탄력적 IP. `deploy/setup_server.sh` 로 서버 안에 MariaDB·Django(gunicorn)·Next.js·nginx 설치 → TMDB 작품 수집·시연 평점·랭킹 집계 → **브라우저에서 localhost 와 같은 화면 확인**. 주소는 단톡방 공지 (공개 저장소라 여기에는 안 적음)
- 커밋: `a9553d8`(스크립트) · `8b592aa`(설치 중 접속이 끊겨도 이어서 하도록)
- 확인: 설치 마지막 점검 백엔드 200 · 프론트 200, 정준교 브라우저에서 화면 확인
- 남은 일·주의: ① 서버 DB 는 각자 PC DB 와 다름 — **회원가입부터 새로** ② GitHub 에 올린 코드를 서버에 반영할 때는 정준교가 서버에서 `bash /srv/viewfit/deploy/update.sh` ③ 서버 접속 키(.pem)·`backend/.env` 는 정준교 PC·서버에만 (공유 금지) ④ SSH 는 정준교 IP 만 허용 — 팀원은 웹 주소로 테스트 ⑤ 12/8 발표 후 EC2 종료·탄력적 IP 릴리스

### 11/30 · 서버 구축 스크립트 (AWS EC2 안에 DB·백엔드·프론트) · 요청: 정준교
- 한 일: 교수님 지적("localhost 말고 서버를 구축해 서버 안에 DB·백엔드를 만들고 실행")에 맞춰 `deploy/` 폴더 — `setup_server.sh`(Ubuntu 24.04 서버에서 한 번: 스왑·MariaDB·Python·Node 22·nginx 설치 → DB 만들기 → 코드 받기 → migrate·작품 수집·시연 데이터·랭킹 → 빌드 → gunicorn·next start 자동 실행 → `http://서버주소`), `update.sh`(새 코드 반영), `README.md`(AWS 콘솔 → 접속 → 설치 → 화면 확인 순서)
- 확인: 이 환경(같은 Ubuntu 24.04)에서 리허설 — apt 설치 ✅ · DB 만들기 ✅ · 깨끗한 clone 에서 `npm ci`·`npm run build` ✅ · migrate·collectstatic ✅ · seed_demo·build_rankings ✅ · gunicorn(DEBUG=False)+next start+nginx 로 `/`·`/ranking`·`/me/ratings`·`/api/v1/health/`·`/admin/`·static 모두 200 ✅ · 브라우저로 가입·로그인 → 홈·랭킹에 DB 작품 표시 ✅. AWS 콘솔·TMDB 수집은 실제 서버에서 처음 실행
- 남은 일·주의: 정준교가 EC2 를 만들고 스크립트 실행 → **URL 을 단톡방에 공유**. 서버 DB 는 각자 PC DB 와 다름(회원·평점 새로 시작). 서버 열쇠(.pem)·`backend/.env` 는 절대 GitHub 에 올리지 않기. 개인별 테스트 환경(3명)은 통합 서버가 뜬 뒤 추가 예정

### 11/29 · 4-1 완료 기준 확인 (실제 작품) · 요청: 정재준
- 한 일: 정재준 PC(TMDB 인기 200편)에서 4-1 완료 기준 1~3 확인 후 `docs/prd/4-1_search_detail.md` 체크. 1번 예시 "오징어"는 PC마다 수집 작품이 달라 없을 수 있어 "DB 에 있는 작품 제목 2글자 이상 검색 → 결과에 나옴"으로 바꿈
- 커밋: (이 항목과 같은 커밋)
- 확인: "스파이더맨" 검색 결과 ✅ · 클릭 → 상세 팝업 ✅ · OTT 뱃지 = 관리자 페이지 ✅ · [바로 보기] 새 탭 ✅ (서버 로그 `POST /contents/13/watch/` 204, `watch_history` 에 13번 "나인 송즈" direct 행)
- 남은 일·주의: 4-1 남은 것 — 상세 팝업 FR3 별점(정준교 `RatingDialog` 사용)·좋아요(5-2 후), 로그아웃 상태 확인. 코드 변경 없음

### 11/25 · 3-1 설문 Figma 차이 3개 정리 · 요청: 홍준화
- 한 일: 11/23 정재준 검수에서 남은 차이 3개를 Figma 설계값(39:3071)으로 확인. ① 기억에 남는 작품 안내 아이콘 — Figma 레이어 이름은 `info` 지만 그림은 체크리스트 → `app/_components/survey-questions.tsx` 의 ⓘ(`Info`)를 `ListChecks` 로 고침 ② 버튼 위 구분선 ③ "지금은 건너뛰고 둘러볼게요" 밑줄 — 둘 다 Figma 에 있고(흰색 12% 위 테두리·간격 24px, 밑줄) 코드와 같아서 그대로. Figma 그림에서는 선이 연해서 안 보임
- 공용 파일: `survey-questions.tsx` 아이콘 1개만. 8-1 취향 수정은 이 안내를 숨기고(`hideHeading`) 써서 바뀌는 것 없음
- 커밋: (이 항목과 같은 커밋)
- 확인: 타입 검사 통과. 개발 서버가 꺼져 있어 브라우저 확인은 못 함 (같은 화면 위쪽 안내 줄과 같은 아이콘)
- 남은 일·주의: 3-1 화면 검수 끝 (PRD 상태 ✅). **정재준**: 3-1 은 더 고칠 것 없음

### 11/25 · 추천 정확도 확인 ② 숨겨 두고 맞히기 · 요청: 홍준화
- 한 일: 정준교 제안(11/24 교수님 지적 4번)을 7번 담당 홍준화가 정함 — 목표 숫자는 제안값 그대로(적중 6/10, 별점 평균 3.5, 4점 이상 60%), **③ 실제 사람 평가 표시는 구글 폼**(사이트 기능 아님), ② 확인 명령 `python manage.py recommend_accuracy` 를 만듦(`backend/core/management/commands/recommend_accuracy.py`). 가상 회원이 4점 이상 준 작품을 하나씩 숨기고 추천을 다시 계산해서, 숨긴 작품이 TOP 10 에 들어오는지 통합 랭킹 순·무작위와 비교 (숨긴 평점은 되돌려서 DB 그대로)
- 커밋: `554eb03`
- 확인: 테스트 92개 통과(SQLite, 새 테스트 3개). 홍준화 PC 794번 숨김 — TOP 10 적중률 맞춤 추천 **13.4%** > 통합 랭킹 순 8.6% > 무작위 5.9%, 평균 순위 54위 vs 78위 → 기준 통과. 결과 표는 `docs/presentation/추천 정확도 기준과 확인 방법.md` ②
- 남은 일·주의: **③ 참가자 모으기·구글 폼 만들기는 팀에서** (12/1~2 통합 테스트, 폼 구성안은 문서 ③). 서버(MariaDB)에 데이터를 올리면 `recommend_accuracy` 한 번 더 (1~2분 걸림). 처음엔 회원마다 1개만 숨겼는데 결과가 5~17% 로 흔들려서 모두 숨기는 방식으로 바꿈 — 노션·발표 자료에 ② 를 쓸 때는 이 문서의 숫자를 쓰기

### 11/24 · 5-1 평점 · 요청: 정준교
- 한 일: 평점 API 4개(`backend/core/rating.py` — 별점 저장·수정·삭제, 나의 평점 목록, 평점 반영 결과), 별점 입력 팝업 `app/_components/star-input.tsx`(`StarInput`·`RatingDialog`), 나의 평점 화면 `app/me/ratings/page.tsx`(Figma 220:2672), 평점 반영 결과 `app/me/ratings/result/[id]/page.tsx`(Figma 224:4225)
- 공용 파일 (팀 단톡방에 알리기): ① 7-2 피드백 팝업의 별 입력을 `star-input.tsx` 로 옮김 — 모양·동작 그대로 ② 마이페이지 공통 머리 `app/_components/profile-header.tsx` 새로 만듦 — **5-2 좋아요·8-1 프로필도 이걸 쓰면 됨** (`active="likes"` 등) ③ `pagination.tsx` 에 `activeClassName` 선택 옵션 추가 (안 넘기면 예전 그대로) ④ 작품 상세 API `my` 에 `comment` 추가
- 커밋: `362f0c2`
- 확인: 테스트 89개 통과(MariaDB, 새 테스트 8개), 타입 검사 통과, 브라우저 — 시리즈+4점대 필터, 수정 → 반영 결과 이동, 순위가 ranking 표와 같음, 휴대폰 폭 넘침 없음
- 남은 일·주의: **정재준 — 4-1 상세 팝업 FR3 별점 버튼은 `RatingDialog` 를 쓰면 됨** (사용 예는 `star-input.tsx` 맨 위 주석, 상세 API 의 `my.score`·`my.comment` 로 미리 채우기). 상단 프로필 메뉴의 평점 개수(counts)는 5-2 때 좋아요와 함께 연결. 새 API 4개라 노션 1.5 API 목록은 19개 → 23개

### 11/24 · 추천 정확도 기준과 확인 방법 정리 (교수님 지적 4번) · 요청: 정준교
- 한 일: `docs/presentation/추천 정확도 기준과 확인 방법.md` — "정확 = 추천 작품에 별점 4.0 이상", 확인 4단계(① 규칙 자동 테스트 ② 숨겨 두고 맞히기 ③ 통합 테스트 때 10명 이상 실제 평가, 인기순 TOP 10과 비교 ④ 7-2 재방문 피드백 별점 집계 SQL)와 교수님 답변 문장
- 확인: 문서만 바뀜 (코드 변경 없음)
- 남은 일·주의: **팀이 확정하기 전의 제안** — 목표 숫자, 참가자, ② 확인용 명령을 만들지(PRD 범위 밖)를 7번 담당 홍준화와 정하기
- 참고 (11/24 교수님 지적, 노션은 팀원이 수정 중): ① "AWS 배포" → "서버 구축" ② 오픈소스는 TMDB API ③ 12/1~2 = 통합 테스트·문서화 ④ 추천 정확도 기준 ⑤ localhost에서 다 끝내고 올리지 말고 되는 부분부터 조금씩 AWS로 옮겨 서버 구축 → `docs/prd/README.md`·`CLAUDE.md` 일정도 나중에 고쳐야 함

### 11/24 · 중간 발표 대본을 지금 노션에 맞게 다시 씀 · 요청: 정준교
- 한 일: `docs/presentation/발표 대본 (11-24 중간 발표).md` 를 시연 없는 노션 발표(1~4번, 3.2 없음)에 맞게 다시 씀. 부록에 "100% 보여 주세요" 대응(프로그램별 보여 줄 순서), 프론트엔드·백엔드가 한 일, 예상 질문 추가
- 확인: 문서만 바뀜
- 남은 일·주의: 7-2 피드백 팝업을 바로 보여 주려면 `backend/.env` 에 `FEEDBACK_DELAY_HOURS=0` (기본 12시간) — 발표 후 지우기

### 11/24 · 중간 발표 노션 사진 — 검색·상세·세대별 랭킹도 실제 화면으로 · 요청: 정준교
- 한 일: 정준교 PC에서 찍은 "스파이더맨" 검색 목록·상세 팝업, 세대별 랭킹(20대) TOP 3·목록 4장을 `docs/presentation/images/real/` 에 올리고(`search_dropdown`·`search_detail`·`generation_top`·`generation_list`.webp), 노션 3.4 ③·④ 사진을 교체
- 확인: 문서·이미지만 바뀜
- 남은 일·주의: 이제 3.4 사진은 모두 실제 화면. 프로필(8-1) 사진은 아직 안 넣음

### 11/24 · 중간 발표 노션 사진을 실제 화면으로 · 요청: 정준교
- 한 일: 정준교 PC(실제 TMDB 작품)에서 찍은 홈·맞춤 추천·통합 랭킹 화면 5장을 `docs/presentation/images/real/` 에 올리고, 노션 "ViewFit 구현 중간 발표" 3.4 사진을 이것으로 교체
- 확인: 문서·이미지만 바뀜
- 남은 일·주의: 검색·상세 팝업·세대별 랭킹 사진은 아직 테스트 데이터 화면

### 11/24 · 8-1 취향 수정 화면 (Step 3) · 요청: 정재준
- 한 일: `/me/taste` 취향 수정 화면(Figma 220:5925, FR8~FR10) — 서버에 저장된 연령대·직업·장르·기억에 남는 작품으로 채우고, [변경사항 저장] → `PUT /me/survey/` → `POST /recommendations/refresh/`(실패해도 저장은 성공) → `/profile`, [취소] → `/profile`. 이 화면의 강조색은 Figma대로 보라(`#b99aff`)
- 공용 파일: 3-1 설문의 질문 부품(연령대·직업·장르·기억에 남는 작품)을 `app/onboarding/page.tsx` 에서 **`app/_components/survey-questions.tsx` 로 옮김** — 설문 화면 모양은 그대로(선택 옵션 `violet`·`hideHeading` 만 추가). `app/_lib/account.ts` 가 `/me/` 의 `memorable_contents` 를 받도록(`survey.memorable`), `viewfit.ts` 에 `refreshRecommendations()`
- 고친 버그: 다른 브라우저에서 취향 수정을 열면 기억에 남는 작품이 빈칸 → 그대로 저장하면 DB 에서 지워지던 문제(서버 값을 먼저 쓰도록)
- 커밋: `bf6f543` (11/23 Copilot 으로 시작한 작업을 Claude Code 로 마무리)
- 확인: 테스트 81개 통과, 타입 검사 통과. 정재준 PC 브라우저: `/onboarding` 전과 같음, `/me/taste` 기존 값 채워짐, 저장 → `/profile`, 다시 열면 바뀐 값 유지, 취소 → `/profile`
- 남은 일·주의: Figma와 다른 곳 — 기억에 남는 작품의 포스터 카드·돋보기 입력창·"+ 작품 추가" 버튼(다음 작업), 왼쪽 카드 한 줄 소개·취향 문장(D8 팀 결정 + Step 1 `profile_summary` 후). 작품 데이터가 없어 기억에 남는 작품 채우기·"비선호에 공포 추가 → 추천에서 사라짐"은 TMDB 수집 후 확인. **홍준화**: 설문 부품 위치가 바뀌었으니 3-1 고칠 때 `survey-questions.tsx` 를 보세요. **정준교**: `account.ts` 에 칸 하나 추가

### 11/23 · 중간 발표 이해 가이드 · 요청: 정준교
- 한 일: 노션 발표 내용을 발표자가 이해·설명할 수 있게 풀어 쓴 `docs/presentation/발표 이해 가이드.md` — 용어 풀이(프론트·백엔드·API·토큰·ERD·PK/FK·N:M), 지수·추천 점수 계산 예시, GitHub 용어, 명령어 뜻, 확인 문제 12개
- 확인: 문서만 바뀜 (추천 점수·랭킹 계산은 7-1·6-1 PRD와 코드 기준)
- 남은 일·주의: 없음

### 11/23 · 11/24 중간 발표 대본 · 요청: 정준교
- 한 일: 팀원이 정리한 노션 발표 페이지(1. 개발 환경 → 2. 프로그램 목록표 → 3. 구현 진도) 순서에 맞춘 발표 대본 `docs/presentation/발표 대본 (11-24 중간 발표).md` — 준비 체크리스트, 화면 지시, 시연 순서, 예상 질문 7개
- 확인: 문서만 바뀜
- 남은 일·주의: 없음

### 11/23 · 물리 ERD 그림을 지금 DB와 맞춤 · 요청: 정준교
- 한 일: `docs/erd/ViewFit_ERD_physical_preview.png`·`.drawio` 에 11/17 이후 추가된 칸 8개 반영 — content 6칸(D6), ranking.score(D7), recommendation.reason(7-1). recommendation → tpo 점선이 ranking 표 뒤로 지나가 "랭킹–상황 관계"처럼 보이던 것 고침 (ERD 문서 표는 이미 최신이라 그대로)
- 확인: models.py 14개 테이블·칸과 그림 대조
- 남은 일·주의: 노션 발표 자료의 ERD 이미지는 이 새 그림으로 바꿔야 함

### 11/23 · 11/24 중간 발표 자료 · 요청: 정준교
- 한 일: 노션 가져오기용 발표 자료 `docs/presentation/ViewFit 중간 발표.md` + 실행 화면 8장(`docs/presentation/images/`) + 가져오기용 zip. 개발 환경·프로그램 목록표(진도율)·주차 보고서·PRD 예시·실행 결과·GitHub·남은 일정·예상 질문
- 커밋: `eab3ae6`
- 확인: 화면은 테스트 데이터로 캡처(실제 TMDB 작품은 시연에서)
- 남은 일·주의: 진도율과 "~11/9" 주차 줄은 기록 기준으로 잡은 값 — 홍준화·정재준 확인 필요

### 11/23 · 3-1 설문 화면 검수·수정 / 4-1 기록 정정 · 요청: 정재준
- 한 일: 설문 화면(Figma 39:3071) 검수. 화면 폭이 1280px보다 좁으면(노트북 125% 배율 등) 설문 카드가 줄어 장르 칩 글자가 한 글자씩 잘리던 문제 수정 — `app/onboarding/page.tsx` 중간 화면에서 왼쪽 칸 300px, 칩 `whitespace-nowrap`, 제목 `break-keep`, 왼쪽 제목·설명 크기와 줄바꿈 조정. 큰 화면(xl)은 그대로
- 4-1: 작품 데이터가 없어 확인 못 한 완료 기준 2개 체크 해제, 검색창 항목 커밋 번호 `2bbce66`으로 정정
- 확인: 정재준 PC 브라우저(125% 배율)에서 설문 화면 칩·제목 한 줄 확인
- 남은 일·주의: Figma와 작은 차이 3개 남음(기억에 남는 작품 안내 아이콘 ⓘ→체크리스트, 버튼 위 구분선 없음, "지금은 건너뛰고" 밑줄 없음) — 홍준화 확인 필요. 정재준 PC 작품 데이터 수집(TMDB 키) 후 4-1 검색 결과·상세 팝업·통합 랭킹 검수 예정

### 11/23 · 6-2 세대별 랭킹 (Step 1~2) · 요청: 정준교
- 한 일: 평가 당시 연령대별 평균 평점 TOP 30 — `backend/core/ranking.py`(`generation_rows`), `GET /api/v1/rankings/generation/`(age 없으면 내 연령대 → 20대, 평가 3개 미만 제외, 유형·OTT·장르 필터, `has_demo`), 화면 `/generation`(Figma 144:33778). 랭킹 위쪽 탭을 공용 부품 `app/_components/ranking-tabs.tsx` 로 (6-1 화면도 사용)
- 커밋: `1d9e632`
- 확인: 테스트 7개 추가·전체 81개 통과(MariaDB), 20대 1~3위가 PRD SQL 직접 계산과 같음, 브라우저에서 연령대 탭·펼치기·상세 팝업·가상 평점 안내
- 남은 일·주의: 홈의 "세대별 교차 평점" 영역은 아직 임시 계산(`home.py` `cross_age_picks`) — 0-4 PRD대로 세대 간 차이(Δ)가 큰 순으로 바꾸는 것은 다음에. 공용 부품 `ranking-tabs.tsx` 새로 추가. 정준교 PC 확인·정재준 화면 검수 남음

### 11/23 · 4-1 상단 검색창 화면(FR1·FR6) · 요청: 정재준
- 한 일: 공통 상단 바의 4-1 TODO를 완성하고 검색 결과를 분리 컴포넌트로 만들었음. `app/_components/site-header.tsx`는 300ms 디바운스·2글자 제한·Esc/바깥 클릭 닫기·홈 돋보기 열기·기존 `onSearch` 유지·선택 시 상세 팝업을 처리하고, `app/_components/search-results.tsx`는 포스터·제목·연도·유형·최대 20개 스크롤·없음 문구·검색 중 문구를 표시함
- 커밋: `2bbce66`
- 확인: `npx tsc --noEmit` 통과, 브라우저에서 2글자 제한·"찾는 작품이 아직 없어요"·Esc/바깥 클릭 닫기·홈 돋보기 열기 확인 (작품 데이터가 없어 결과 목록·팝업 열기는 데이터 수집 후 확인)
- 남은 일·주의: 상세 팝업의 좋아요·별점(FR3)은 5-1·5-2 구현 후 남음. 브라우저에서 실제 검색어와 팝업 화면 검수 필요

### 11/23 · 2-1 OTT 바로가기 주소 열어 보기 · 요청: 홍준화
- 한 일: OTT 6개마다 저장된 바로가기(`deeplink_url`) 1개씩 Chrome 에서 열어 봄 (OTT 로그인 안 한 상태). 결과는 `docs/prd/2-1_tmdb_import.md` 6번
- 확인: 티빙·웨이브·왓챠 ✅ 검색 결과에 그 작품이 나옴 / 넷플릭스·쿠팡플레이 🟡 로그인(첫) 화면으로 가지만 주소에 검색어가 남아 로그인 뒤 이어지는 구조 / **디즈니+ ❌ "없는 페이지"** (`/search?q=` 주소가 틀림)
- 남은 일·주의: **디즈니+ 제공 작품(홍준화 PC 200개 중 57개)의 [바로 보기] → 디즈니+ 는 오류 페이지.** 11/23 홍준화 결정으로 지금은 그대로 둠. 고칠 때는 `backend/core/tmdb.py` OTT 검색 주소 표의 `DISNEY_PLUS` 를 바꾸고 `import_tmdb` 다시 실행 (디즈니+ 계정이 있으면 로그인해서 진짜 검색 주소 확인 부탁)

### 11/23 · 프롬프트 기록 2번(2-1)·3번(3-1) · 요청: 홍준화
- 한 일: `docs/prompts/2_tmdb_import.md`, `docs/prompts/3_survey.md` 작성. 11/17 작업은 다른 Claude 세션이라 **원문이 남아 있지 않아** 커밋·PRD Step 프롬프트·작업 일지로 정리하고, 원래 대화를 볼 수 있는 세션 주소를 적음. 2-1 PRD 완료 기준을 홍준화 PC DB(작품 200개·중복 0·모두 포스터/장르/OTT/상황 있음·가상 회원 60명)와 테스트로 확인해 체크
- 확인: 문서만 바뀜
- 남은 일·주의: 2-1 의 "OTT 검색 주소 열어 보기"·정재준 PC 수집 남음. 2c8e557(TMDB 짧은 키)은 작업 일지대로 정준교 요청으로 적었음 — 다르면 고쳐 주세요

### 11/23 · 0-4 홈 PRD 규칙 2개 (설문 안내 · 오류 안내) · 요청: 홍준화
- 한 일: 설문을 안 한 회원은 오늘의 추천 자리에 "취향을 알려주시면 딱 맞는 작품을 골라 드릴게요 [설문하기]"(`SurveyPrompt`, `app/_components/home/today-pick.tsx`). 홈 API 가 실패(404·연결 실패)하면 샘플 데이터 대신 오류 안내 + [다시 시도] (`fetchHomeFeed` 의 TODO(11/17) 대체 처리 삭제)
- 커밋: `4b4ba24`
- 확인: 타입 검사 통과. 홍준화 PC 브라우저: 설문 안 함 → 설문 안내·[설문하기] → `/onboarding`, 홈 피드 요청 실패 → "서버에 연결할 수 없어요…" + [다시 시도] → 다시 누르면 정상
- 남은 일·주의: **백엔드 서버가 꺼져 있으면 이제 홈이 샘플 대신 오류 안내를 보여 줌** (예전처럼 "폭싹 속았수다" 샘플이 보이면 `.env.local` 이 없는 것). `fetchContent`(4-1 작품 상세)에도 같은 TODO(11/17) 대체 처리가 남아 있음 — 4-1 담당(정재준) 확인 필요. 이 상태의 Figma 화면은 없어서 정재준 검수 때 같이 봐 주기

### 11/22 · 7-2 재방문 추천 피드백 (Step 1~2) · 요청: 홍준화
- 한 일: 추천받은 작품을 [바로 보기]로 열고 12시간 뒤 홈에 오면 "이번 작품은 어떠셨나요?" 팝업(Figma 145:2341). 별점 0.5 단위 → 평점 저장 + `feedback=rated`, "아직 못 봤어요" → `feedback=not_watched`, [나중에 할게요]는 이번 방문 동안 안 뜸. `backend/core/feedback.py`, API `GET /api/v1/recommendations/pending-feedback/`·`POST /api/v1/recommendations/<id>/feedback/`, 화면 `app/_components/feedback-modal.tsx`(홈 `app/page.tsx` 에서 띄움)
- **5-1(정준교) 참고**: 평점 저장 `common.save_rating()`(한 작품 1개·다시 하면 수정)과 입력 검사 `serializers.RatingInputSerializer`(0.5 단위·한마디 200자, 한국어 오류)를 만들어 둠 → 5-1 평점 PUT 에서 그대로 쓰면 같은 규칙
- 공용 파일: `Modal` 에 `frameClassName` 옵션(기본값 그대로), `viewfit.ts` 의 `authHeader`·`getWithLogin` 을 export, `settings.FEEDBACK_DELAY_HOURS`(`.env.example` 에 설명)
- 7-1 규칙 추가(홍준화 결정): "아직 못 봤어요" 작품은 [바로 보기] 기록이 있어도 다시 추천 후보
- 커밋: `e442e93`
- 확인: 테스트 74개 통과, 타입 검사 통과. 홍준화 PC 브라우저: 3.5점 + 한마디 → `rating` 3.5·`rated`, 못 봤어요 → 평점 없음·`not_watched`, 나중에 할게요 → 새로고침해도 안 뜨고 브라우저 다시 열면 뜸, 375px 화면 넘침 없음
- 남은 일·주의: 화면 검수(정재준). 손으로 확인하려면 `backend/.env` 에 `FEEDBACK_DELAY_HOURS=0.02`(약 1분) 넣고 서버 다시 켜기

### 11/22 · 0-4 홈 오늘의 추천 문구를 설문 답으로 · 요청: 홍준화
- 한 일: 설문을 마친 회원의 오늘의 추천 칩을 시간대 상황 이름("주말에 함께") 대신 **직업 + 요일**로("저녁 · 과제 끝난 금요일 밤", Figma 예시와 같은 모양), 한 줄은 **기억에 남는 작품 → 선호 장르 → 취향 점수 1위** 순서로 설문 답과 겹치는 것, 태그는 작품 장르(선호 장르 먼저). `backend/core/home.py` 의 `member_moment`·`taste_headline`·`taste_tags` (직업별 말은 `JOB_MOMENTS` 표 한 곳에서 고침)
- 이유: 홈 칩은 "저녁 · 주말에 함께"인데 한 줄은 "혼자 보는 밤에 어울리는 …"으로 서로 어긋났음
- 커밋: `db87a8e`
- 확인: 테스트 67개 통과. 홍준화 PC 실제 데이터: "저녁 · 과제 없는 일요일" / "20대 학생 ○○님, 스릴러·SF 좋아하는 취향에 딱 맞는 한 편"
- 남은 일·주의: 오늘의 추천 **작품**은 그대로 7-1 맞춤 추천 1위. 설문 안 한 회원·손님은 예전 그대로. 화면 코드는 안 바뀜(`tpo.situation`·`headline`·`mood_tags` 값만 바뀜)

### 11/22 · 7-1 맞춤 추천 (Step 1~4) · 요청: 홍준화
- 한 일: 취향 점수로 회원×상황 TOP 50을 `recommendation`에 저장(`backend/core/recommend.py`), 상황 라벨·한 줄 이유 문장 틀(`backend/core/curation.py`, D10 — LLM 없음), `GET /api/v1/recommendations/`·`POST /api/v1/recommendations/refresh/`, 화면 `/recommend`(Figma 144:36577), 홈 오늘의 추천 = 맞춤 추천 1위
- DB: `recommendation.reason` 칸 추가(D9, migration `0005`, 정준교 확인) → **받은 뒤 `python manage.py migrate` 필요**
- 공용 부품: `TopPickCard`(plainLabel·note), `RangeHeader`(accent·note), `filter-bar.tsx`의 `ChipGroup`, `viewfit.ts`의 `fetchRecommendations` — 선택 옵션만 추가해서 기존 화면은 그대로 (통합 랭킹 화면 확인)
- 커밋: `398859e` (11/19 작업을 6-1 위에 합침 — `home.py`·`views.py`·`tests.py` 두 작업 모두 살림), 기록 `docs/prompts/7_recommend.md`
- 확인: 테스트 65개 통과(SQLite), 타입 검사 통과. 홍준화 PC에서 실제 작품 200편으로 홈 오늘의 추천 = 맞춤 추천 1위, 홈 TOP 10 = 통합 랭킹 1~10위
- 남은 일·주의: 화면 검수(정재준). 8-1 취향 수정·8-2에서 추천을 새로 만들 때는 `POST /api/v1/recommendations/refresh/` 를 부르면 됨. 다음은 7-2 재방문 피드백(11/26)

### 11/21 · 팀 작업 안내 `CLAUDE.md` + 작업 일지 · 요청: 정준교
- 한 일: 팀원 Claude가 작업 전에 읽을 안내(`CLAUDE.md`)와 이 작업 일지(`docs/WORKLOG.md`)를 만듦
- 확인: 문서만 바뀜
- 남은 일·주의: **앞으로 작업이 끝나면 이 파일 맨 위에 항목을 꼭 추가**

### 11/21 · 1-2 로그인 오류 수정 · 요청: 정준교
- 한 일: 저장된 로그인 토큰이 DB에 없으면(예: DB를 새로 만듦) 홈이 "HTTP 401"로 멈추던 문제 → 로그인 정보를 지우고 웹 시작 화면으로 (`app/_lib/viewfit.ts`)
- 커밋: `be7cc12`
- 남은 일·주의: DB를 새로 만들었다면 예전 회원은 없으니 새로 가입하거나 `createsuperuser`

### 11/21 · 6-1 통합 랭킹 (Step 2~4) · 요청: 정준교
- 한 일: ViewFit 지수 계산·저장(`backend/core/ranking.py`), 집계 명령 `build_rankings`, `GET /api/v1/rankings/`, 화면 `/ranking`(Figma 144:6421), 홈 TOP 10을 주간 랭킹으로 교체
- 커밋: `8804b70`, 기록 `4a17b01`, 확인 `c86472a`
- 확인: 테스트 51개 통과(SQLite·MariaDB), 정준교 PC에서 실제 TMDB 작품으로 통합 랭킹 TOP 10 = 홈 TOP 10
- 남은 일·주의: 화면 검수(정재준). 주간 = 최근 7일 평점, 월간 = 최근 30일. 다음은 6-2 세대별 랭킹

### 11/17 · 3-1 취향 설문 (Figma 39:3071) · 요청: 홍준화
- 한 일: 한 화면 5문항, 기억에 남는 작품 검색·등록·삭제 → `watch_history`(source=survey), 수면·생활 패턴·스트레스 질문 삭제
- 커밋: `27c031a`
- 남은 일·주의: 화면 검수(정재준)

### 11/17 · 4-1 작품 상세 팝업 + 0-4 홈 피드 API · 요청: 홍준화
- 한 일: 작품 검색·상세·바로 보기 API(`views.py` 4-1 구역), 홈 피드 API(`backend/core/home.py`), 작품 상세 공통 팝업(`app/_components/content-detail-modal.tsx`, Figma 375:1666)
- 커밋: `8b0a6c3`, `0298c41`
- 남은 일·주의: **상단 검색창 화면(4-1 FR1·FR6)은 아직 없음.** 정재준의 브랜치 `jaejun/4-1-search`(커밋 `d8de531`)에도 같은 검색·상세 API가 따로 있음 → 합치지 말고 공용 브랜치 위에서 검색창 화면만 이어서 하기

### 11/17 · 2-1 작품 데이터 수집 + 0번 백엔드 공통 규칙 · 요청: 홍준화
- 한 일: `backend/core/tmdb.py`, 명령 `import_tmdb`·`seed_demo`, 공통 목록 규칙 `backend/core/common.py`, `GET /api/v1/contents/`
- 커밋: `4afba5f`, `9cda9f9`, `6eab85c`
- 남은 일·주의: 각자 PC에서 `import_tmdb` 실행 필요 (정준교 ✅ 11/21)

### 11/17 · 0-1 DB 칸 추가 (D6·D7) + TMDB 키 형식 수정 · 요청: 정준교
- 한 일: `content` 에 배경 이미지·관람 등급·상영 시간·회차·TMDB 평점·평가 수, `ranking.score` (migration `0004`). TMDB 짧은 API 키도 동작하게
- 커밋: `451b5ff`, `93c9752`, `2c8e557`
- 남은 일·주의: 받은 뒤 `python manage.py migrate` 필요

### 11/17 · 담당 재배정·.gitignore · 요청: 홍준화 / 기록 없음
- 한 일: 담당을 0번 3명 공동 · 1·5·6 정준교 · 2·3·7 홍준화 · 4·8 정재준 으로 (`docs/prd/README.md`), 모든 `.env` 를 GitHub에서 제외
- 커밋: `66f12b9`(홍준화), `fb102f0`, `073ae19`

### 11/16 · 1번 회원관리 화면 + 홈을 Figma와 똑같이 · 요청: 정준교
- 한 일: 회원가입(닉네임 중복 확인)·가입 완료·웹 시작 화면·로그인 창, 홈 화면 Figma 9:5 맞춤
- 커밋: `38b42a3`, `fd5f1ca`

### 11/10 · 0번 공통 기반 + 회원가입·로그인·설문 저장 · 요청: 정준교
- 한 일: 공통 상단 바·프로필 메뉴·하단·공통 부품·홈 틀, 회원가입·로그인·설문 API와 MariaDB 저장, PRD 15개 작성
- 커밋: `651d70f`, `2f39ac5`, `b998b00`, `0f04d58`
