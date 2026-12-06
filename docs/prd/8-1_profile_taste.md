# 8-1 프로필 · 취향 수정

| 항목 | 내용 |
|---|---|
| 상태 | ✅ 12/6 완료 기준 모두 확인 (서버 화면 검수 남음) — 프로필에 닉네임·이메일·설문 결과 표시 ✅(11/10), 취향 수정 화면(Step 3, FR8~FR10) ✅(11/24, 기억에 남는 작품 카드 모양·D8 남음), **프로필 요약 API(Step 1) ✅**(11/30 — `GET /me/profile-summary/` 좋아요·평점 수·평균, 최근 평점 3개, 장르 비율, 주로 찾는 시청 상황, 또래 비교, 가입일 / 최근 좋아요·취향 키워드·FR6·D8 제외), **프로필 화면(Step 2) ✅**(12/1 홍준화가 이어서 — Figma 130:846, 한 줄 소개 D8 = 직업 문장, 취향 키워드·문장, FR6 세대별 평점 미리보기 추가 · [프로필 수정](닉네임 변경)은 이번 범위에서 뺌 · 12/6 정재준 Step 2 와 겹침 → 홍준화 버전 사용, 정재준 단계별 기록은 Step 2 아래·prompts 기록 5) · **완료 기준 '비선호 공포 → 추천에서 사라짐' ✅ 12/6** · **취향 수정 기억에 남는 작품 칸 Figma 모양(Step 4) ✅ 12/6** (정재준 PC 확인 — 375px·중복 막기·키보드 추가·Network 응답은 서버 검수 때) · 남은 것: 서버 화면 검수 |
| Figma | [프로필 정보](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=130-846) · [취향 수정](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=220-5925) |
| 코드 | `app/profile/page.tsx`(Step 2 화면), `app/_lib/profile.ts`(fetchProfileSummary), `app/_components/profile-header.tsx`(active="profile" 모양), `views.py`(me, save_survey, profile_summary), `backend/core/profile.py`(intro·taste_words·generation_preview), `app/me/taste/page.tsx`, `app/_components/survey-questions.tsx` |
| 테이블 | `member`, `genre_preference`, `watch_history`, `rating`, `content_like`, `recommendation` |
| 담당 | **정재준** (PRD 확정·바이브 코딩) |
| 함께 확인 | 정준교(API) |

## 1. 목적
내 활동(좋아요·평점)과 취향을 한눈에 보고, 취향이 바뀌면 직접 고쳐서 추천에 바로 반영한다.

## 2. 사용자 이야기
- 회원으로서, 내가 어떤 장르를 많이 보는지, 내 평점이 또래와 어떻게 다른지 보고 싶다.
- 회원으로서, 요즘 취향이 바뀌어서 선호 장르를 다시 고르고 싶다.

## 3. 기능 요구사항
### 프로필 정보
| ID | 내용 | 구분 |
|---|---|---|
| FR1 | 상단: 닉네임, 연령대·직업, 한 줄 소개(D8), 좋아요 수 · 남긴 평점 수 · 나의 평균 평점, [프로필 수정] [취향 수정] | 필수 |
| FR2 | 최근 좋아요 4개 + [좋아요 전체보기] (5-2) | 필수 |
| FR3 | 나의 시청 취향: 취향 키워드(#힐링 등), 장르 비율(상위 3개 %), 주로 찾는 시청 상황 | 필수 |
| FR4 | 최근 남긴 평점 3개 + [평점 전체보기] (5-1) | 필수 |
| FR5 | "내 평점, 또래와 비교하면?": 내가 평가한 작품들에서 내 평균 vs 같은 작품의 내 연령대 평균 ("20대 평균보다 0.3점 높아요") | 필수 |
| FR6 | 세대별 평점 미리보기: 내가 평가한 작품 1개의 20·30·40대 평균, "40대가 가장 높게 평가" + [세대별 평점 더 보기] | 선택 |
| FR7 | "2026년 3월부터 ViewFit과 함께하고 있어요" (가입일) | 선택 |

### 취향 수정
| ID | 내용 | 구분 |
|---|---|---|
| FR8 | 설문(3-1)과 같은 항목을 **기존 값이 채워진 상태**로 보여 줌: 연령대, 직업, 선호·비선호 장르, 기억에 남는 작품 | 필수 |
| FR9 | [변경사항 저장] → `PUT /me/survey/` + 추천 새로 만들기(7-1 refresh), [취소] → 프로필 | 필수 |
| FR10 | 안내: "변경사항은 저장 후 맞춤 추천에 반영돼요", "같은 장르는 동시에 선택할 수 없어요" | 필수 |

### 계산 방법 (저장하지 않음)
| 값 | 계산 |
|---|---|
| 장르 비율 | 좋아요한 작품 + 4.0점 이상 평가한 작품의 장르 개수 비율 (없으면 선호 장르 기준) |
| 취향 키워드 | 장르 비율 상위 장르 + 가장 많이 고른 상황(TPO)을 정해진 단어로 변환 (예: 로맨스 → #설렘) |
| 주로 찾는 시청 상황 | 내 추천 중 [바로 보기]를 누른 작품의 상황(tpo) 최다값 |
| 또래 비교 | 내가 평가한 작품마다 (내 점수 − 그 작품의 내 연령대 평균) 의 평균 |

## 4. 데이터 · API
| 방식 | 주소 | 내용 |
|---|---|---|
| GET | `/api/v1/me/` 🔒 | 기본 정보 + 설문 (있음 ✅) |
| GET | `/api/v1/me/profile-summary/` 🔒 | FR1~FR7 계산값 한 번에 |
| PUT | `/api/v1/me/survey/` 🔒 | 취향 저장 (있음 ✅, 3-1에서 기억에 남는 작품 추가) |
| POST | `/api/v1/recommendations/refresh/` 🔒 | 추천 새로 만들기 (7-1) |

## 5. 규칙 · 예외
- 평점·좋아요가 없으면 해당 영역에 "아직 남긴 평점이 없어요" + 둘러보기 버튼.
- 연령대 "응답 안 함"이면 또래 비교 영역을 숨긴다.
- [프로필 수정](닉네임 변경 등)은 Figma에 화면이 없어 이번 범위에서는 닉네임 변경만 팝업으로 (중복 확인 포함).
- Figma의 "프로필 예시 · 샘플 데이터" 문구는 지운다.

## 6. 완료 기준
- [x] 프로필 숫자(좋아요 수·평점 수·평균)가 HeidiSQL에서 센 값과 같다 (11/30 평점 수·평균·또래 비교 확인 — 좋아요 수는 5-2 후 다시 확인)
- [x] 로맨스 작품 3개에 좋아요 → 장르 비율에서 로맨스가 올라간다 (테스트 `test_genre_ratio_from_likes_and_high_ratings` — 좋아요·4점 이상 작품의 장르로 비율·취향 문장·키워드가 바뀜)
- [x] 취향 수정 화면에 기존 설문 값이 채워져 있다 (11/24 정재준 PC — 기억에 남는 작품은 작품 데이터 수집 후 다시 확인)
- [x] 비선호에 공포 추가 후 저장 → 맞춤 추천에서 공포 작품이 사라진다 (12/6 정재준 PC — 취향 수정에서 비선호 공포 추가·저장 → 맞춤 추천에 공포 작품 없음)
- [x] 화면이 Figma 130:846, 220:5925 와 같다 — **220:5925 취향 수정 ✅ 12/6** (정재준 PC — 기억에 남는 작품 카드 2열·포스터·OTT·✕ 삭제까지 Figma 와 같음, Step 4) · **130:846 프로필 ✅ 12/1** (홍준화 PC 1440px·375px: 머리·숫자·탭, 최근 좋아요 4개, 최근 평점 3개, 시청 취향, 또래 비교 + 세대별 카드. 다른 점: [프로필 수정] 버튼 뺌, 콘셉트 이미지·샘플 문구 지움, 평점 줄의 [⋯] 메뉴는 [평점 전체보기]에서) · 정재준 버전 비교 기록(12/1, 다른 점 5가지)은 Step 2 범위에 '정재준 버전 기준'으로 남김

## 7. 범위 밖
- 프로필 사진 업로드, 회원 탈퇴 화면 (관리자 페이지에서 처리)

## 8. 바이브 코딩 프롬프트
### Step 1 — 프로필 요약 API

#### Step 1 범위 (11/29 정재준 정리)
`GET /api/v1/me/profile-summary/` 🔒 하나로 프로필 화면(Step 2)에 필요한 계산값을 한 번에 돌려준다. **모두 조회할 때 계산하고 저장하지 않는다** (ERD 원칙 ⑤). `models.py`·migration 은 바꾸지 않는다 (있는 표를 읽기만 함).

| 묶음 | 내용 (FR) | 계산 | 가져다 쓸 것 |
|---|---|---|---|
| a | 좋아요 수 · 남긴 평점 수 · 나의 평균 평점 (FR1) | `content_like` 개수, `rating` 개수·평균(소수 1자리, 없으면 `null`) | **`rating.summary(member)` 그대로** (5-1 정준교) |
| b | 최근 남긴 평점 3개 (FR4) | 최근 평가순(수정한 것도 최근) 3개 | **`rating.my_ratings(member, {})` 1쪽**(한 쪽 3개) + `_my_rating_payload` 모양 그대로 — 5-1 나의 평점 목록과 같은 모양 |
| c-1 | 장르 비율 상위 3개 (FR3) | 아래 "장르 비율" | 새로 |
| c-2 | 주로 찾는 시청 상황 (FR3) | 아래 "주로 찾는 시청 상황" | 새로 |
| d | 내 평균 vs 같은 작품의 내 연령대 평균 (FR5) | 아래 "또래 비교" | 새로 |
| e | 가입일 (FR7) | `member.date_joined` | 새로 |

**좋아요(5-2) 연결 방법:** 따로 임시 값을 넣지 않고 처음부터 `content_like` 표를 읽는다. 지금은 아무도 좋아요를 저장할 수 없어 `like_count` 0, 장르 비율에서 좋아요 몫 0 → **5-2 가 좋아요 저장을 만들면 이 API는 고치지 않아도 숫자가 바로 바뀐다.** 테스트에서는 `ContentLike` 행을 직접 넣어 확인한다.

**이번 Step 1 에서 빼는 것:** FR2 최근 좋아요 4개(5-2 후 `recent_likes` 칸 추가), FR3 취향 키워드(#힐링 — 단어 표를 팀이 정한 뒤), FR6 세대별 평점 미리보기(선택), FR1 한 줄 소개(D8 결정 후)

#### 계산 규칙
- **장르 비율 (c-1)**
  - 대상 작품 = 내가 좋아요한 작품 ∪ 내가 **4.0점 이상** 준 작품 (같은 작품은 한 번만)
  - 대상 작품들의 장르를 모두 세서, 장르별 개수 ÷ 전체 장르 개수 × 100 → 반올림 정수 %, 많은 순 상위 3개 (같으면 장르 이름순)
  - 대상 작품이 없으면 **설문 선호 장르**(`genre_preference` like)로 똑같이 나눔 (예: 3개 고름 → 33·33·33). 그것도 없으면 빈 목록
  - `basis`: `"activity"`(좋아요·평점 기준) / `"survey"`(선호 장르 기준) / `"none"` — 화면에서 "설문 기준이에요" 안내용
- **주로 찾는 시청 상황 (c-2)**
  - 내가 [바로 보기]를 누른 작품(`watch_history` source=`direct`) 중, 나에게 **상황(tpo)이 있는 추천**(`recommendation`)으로 받은 적 있는 작품만
  - 그 추천의 상황 이름별로 세서 가장 많은 것 1개 (같으면 더 최근에 누른 것). 없으면 `null`
- **또래 비교 (d)**
  - 내 연령대 = 지금 `member.age_group`. 비어 있으면("응답 안 함") `peer` 전체를 `null` → 화면에서 영역 숨김 (PRD 5. 규칙)
  - 내가 평가한 작품마다: 같은 작품을 **평가 당시 내 연령대였던 다른 회원**(`rating.age_group_at_rating` = 내 연령대, **나 제외**)의 평균. 그런 평가가 없는 작품은 뺀다
  - 결과 = 비교된 작품들의 (내 점수 − 그 작품 또래 평균) 의 평균, 소수 1자리. 내 평균·또래 평균도 같은 작품들로 계산
  - 비교된 작품이 0개면 `difference`·평균 `null`, `compared_count` 0 → 화면에 "아직 비교할 평점이 없어요"
- **가입일 (e)**: 날짜만 돌려주고, "2026년 11월부터 함께하고 있어요" 문장은 화면에서 만든다

#### 응답 예시
```json
{
  "stats": { "like_count": 0, "rating_count": 5, "rating_average": 3.8 },
  "recent_ratings": [ /* 5-1 GET /me/ratings/ 의 results 한 줄과 같은 모양, 최대 3개 */ ],
  "taste": {
    "basis": "activity",
    "genres": [ { "name": "로맨스", "percent": 40 }, { "name": "드라마", "percent": 30 }, { "name": "코미디", "percent": 20 } ],
    "main_situation": "혼자 보는 밤"
  },
  "peer": {
    "age_group": "20s", "age_group_label": "20대",
    "my_average": 4.1, "peer_average": 3.8, "difference": 0.3, "compared_count": 4
  },
  "joined_at": "2026-11-10"
}
```
- `peer` 는 연령대 "응답 안 함"이면 `null`
- 활동 없는 회원: `stats` 0·0·`null`, `recent_ratings` `[]`, `taste.genres` 설문 기준 또는 `[]`, `main_situation` `null`, `peer.compared_count` 0 — **오류(500) 없이 200**

#### 코드 위치
- 계산: `backend/core/profile.py` 새 파일 (6-1 `ranking.py`, 5-1 `rating.py` 와 같은 방식)
- 주소: `views.py` `profile_summary` + `urls.py` `me/profile-summary/` 한 줄
- 테스트 (`tests.py`): ① 활동 없는 회원 → 200·빈 값 ② 또래 비교 계산(다른 20대 평점 직접 넣고 차이 확인, 나 제외·다른 연령대 제외) ③ 연령대 응답 안 함 → `peer` null ④ 장르 비율(4.0 미만 평점 제외, 좋아요 행 넣으면 반영) + 활동 없으면 선호 장르 기준 ⑤ 주로 찾는 시청 상황(추천 없이 바로 보기만 한 작품은 제외) ⑥ 로그인 안 하면 401

#### 프롬프트 (3단계로 나눠 보내기)
쉬운 것(5-1 코드 연결)부터 하나씩 확인하며 간다. 한 단계가 끝나 직접 확인까지 마치면 다음 단계를 보낸다.

**결과 직접 보는 방법 (세 단계 공통)**: 서버 두 개를 켜고 http://localhost:3000 에 로그인 → F12 → Console 에 아래 한 줄 (처음 붙여 넣을 때 경고가 뜨면 `allow pasting` 입력 후 다시) → 결과의 ▶ 를 펼쳐 칸별 값 확인
```js
fetch("http://127.0.0.1:8000/api/v1/me/profile-summary/", { headers: { Authorization: "Token " + JSON.parse(localStorage.getItem("viewfit.token")) } }).then(r => r.json()).then(console.log)
```

##### 1단계 — API 뼈대 + a(숫자 3개)·b(최근 평점 3개)·e(가입일)
```
docs/prd/8-1_profile_taste.md 의 Step 1 '1단계'를 해 줘.
backend/core/profile.py 를 새로 만들고 GET /api/v1/me/profile-summary/ (로그인 필요)를 연결해 줘.
이번 단계는 stats(a), recent_ratings(b), joined_at(e) 만 채우고, taste 와 peer 는 응답 예시 모양 그대로 빈 값으로 둬
(taste: basis "none"·genres []·main_situation null / peer: 연령대 없으면 null, 있으면 값 null·compared_count 0).
a 는 rating.summary(), b 는 rating.my_ratings() 1쪽과 5-1 의 _my_rating_payload 모양을 그대로 써. 새로 계산하지 마.
좋아요는 content_like 표를 그대로 읽어. models.py 는 바꾸지 마.
tests.py 에 ① 활동 없는 회원 → 200·0·null·빈 목록, ⑥ 로그인 안 하면 401, 그리고 평점 4개 넣으면 recent_ratings 가 최근 3개인지 테스트를 추가해 줘.
끝나면 python manage.py test core 결과를 보여 주고 커밋해 줘(push 는 하지 마).
```
직접 확인
- [x] `python manage.py test core` 마지막 줄 `OK`
- [x] `rating_count`·`rating_average` = http://localhost:3000/me/ratings 위 숫자 (11/30 4개 · 3.8)
- [x] `recent_ratings` 3개 = 나의 평점 첫 쪽 3개 (평점이 없으면 2~4개 먼저 남기기) (11/30 스텝스·칼키·스파이더맨)
- [x] `like_count` 0 (5-2 전이라 맞는 값)
- [x] `joined_at` = 관리자 페이지(127.0.0.1:8000/admin) → 회원 → 내 계정 가입일

##### 2단계 — c(장르 비율 상위 3개 · 주로 찾는 시청 상황)
```
docs/prd/8-1_profile_taste.md 의 Step 1 '2단계'를 해 줘. '계산 규칙'의 장르 비율(c-1)과 주로 찾는 시청 상황(c-2)을 profile.py 에 추가해서 taste 칸을 채워 줘.
장르 비율: 좋아요한 작품 ∪ 4.0점 이상 준 작품(중복 1번), 장르 개수 비율 반올림 정수 %, 상위 3개(같으면 이름순).
대상 작품이 없으면 설문 선호 장르로 똑같이 나누고 basis "survey", 그것도 없으면 basis "none"·빈 목록.
주로 찾는 시청 상황: watch_history direct 작품 중 나에게 상황(tpo)이 있는 추천으로 받은 작품만, 상황 이름 최다값(같으면 최근에 누른 것), 없으면 null.
tests.py 에 ④ 장르 비율(4.0 미만 제외, ContentLike 행을 직접 넣으면 반영, 활동 없으면 선호 장르 기준) ⑤ 주로 찾는 시청 상황(추천 없이 바로 보기만 한 작품은 제외) 테스트를 추가해 줘.
끝나면 테스트 결과를 보여 주고 커밋해 줘(push 는 하지 마).
```
직접 확인
- [x] `python manage.py test core` `OK`
- [x] `taste.basis` — 4점 이상 평점이 있으면 `"activity"`, 없으면 `"survey"` 이고 `genres` = 취향 수정(/me/taste)의 선호 장르
- [x] 4점 이상 준 작품들의 장르를 상세 팝업에서 세어 상위 3개 %와 대략 맞는지 (11/30 SF·액션 50%)
- [x] http://localhost:3000/recommend 에서 상황 탭 하나(예: 혼자 보는 밤)의 작품 [바로 보기] 2번 → 다시 실행하면 `main_situation` 이 그 상황 이름 (11/30 혼자 보는 밤 — '전체 상황' 추천에서 누른 것은 안 셈)

##### 3단계 — d(또래 비교) + 마무리 기록
```
docs/prd/8-1_profile_taste.md 의 Step 1 '3단계'를 해 줘. '계산 규칙'의 또래 비교(d)를 profile.py 에 추가해서 peer 칸을 채워 줘.
내 연령대는 지금 member.age_group, 비어 있으면 peer 는 null.
내가 평가한 작품마다 같은 작품을 rating.age_group_at_rating 이 내 연령대인 다른 회원(나 제외)의 평균과 비교하고, 그런 평가가 없는 작품은 빼.
difference = (내 점수 − 또래 평균)의 평균 소수 1자리, my_average·peer_average 도 비교된 작품들로, compared_count 는 비교된 작품 수.
tests.py 에 ② 또래 비교 계산(다른 20대 평점 직접 넣고 차이 확인, 나 제외·다른 연령대 제외) ③ 연령대 응답 안 함 → peer null 테스트를 추가해 줘.
끝나면 전체 테스트를 돌리고, WORKLOG 맨 위 항목(요청: 정재준)·8-1 PRD 상태 줄·docs/prd/README.md 상태표·docs/prompts/8_mypage.md 기록을 갱신해서 커밋해 줘(push 는 하지 마).
```
직접 확인
- [x] `python manage.py test core` `OK` (11/30 100개)
- [x] `peer.difference` = HeidiSQL 계산 (`<내번호>` 는 관리자 페이지 회원 번호, `'20s'` 는 내 연령대로 바꾸기) (11/30 정재준 PC: 20대 · 4편 · 3.8 vs 3.4 · 차이 0.4 — API = SQL)
```sql
SELECT COUNT(*) AS 비교작품수, ROUND(AVG(r.score - p.avg_score), 1) AS 차이
FROM rating r
JOIN (SELECT content_id, AVG(score) AS avg_score FROM rating
      WHERE age_group_at_rating = '20s' AND member_id <> <내번호>
      GROUP BY content_id) p ON p.content_id = r.content_id
WHERE r.member_id = <내번호>;
```
- [x] 취향 수정(/me/taste)에서 연령대 "응답 안 함" 저장 → 다시 실행하면 `peer` 가 `null` (확인 후 원래 연령대로 되돌리기) (11/30 확인 후 20대로 되돌림)
- [x] 끝나면 6. 완료 기준 "프로필 숫자가 HeidiSQL에서 센 값과 같다" 체크
### Step 2 — 프로필 화면

> **최종 화면은 홍준화 버전(`8be13b5`)** — 같은 Step 2 를 홍준화 님이 먼저 올려 12/6 정리 때 화면 코드는 홍준화 버전을 씀(한 줄 소개 D8·취향 키워드·FR6 포함, WORKLOG 12/1 홍준화 항목). 아래 범위·3단계 프롬프트·확인 체크는 **정재준 버전 기준** 기록 (`docs/prompts/8_mypage.md` 기록 5)

#### Step 2 범위 (12/1 정재준 정리)
`app/profile/page.tsx` 를 Figma 130:846 "프로필 정보" 기준으로 다시 만든다. **백엔드는 바꾸지 않는다** (Step 1 API 와 5-2 API 를 읽기만 함).

| 영역 (Figma 130:846) | 데이터 | 가져다 쓸 것 |
|---|---|---|
| 위쪽 머리 — 이름·연령대·직업, 좋아요 수·남긴 평점·평균, [프로필 요약 \| 좋아요 표시한 작품 \| 나의 평점] 탭 | `profile-summary` 의 `stats`, `/me/` 의 닉네임·설문 | **`app/_components/profile-header.tsx` `<ProfileHeader active="profile">`** (5-1 정준교) |
| 왼쪽 위 — 최근 좋아요 표시한 작품 4개 (FR2) + [좋아요 전체보기 >] → `/me/likes` | **`GET /me/likes/` 첫 페이지** (한 쪽 4개, 최근 좋아요순) | `fetchMyLikes()` (`app/_lib/likes.ts`, 5-2), `PlatformBadge` |
| 왼쪽 아래 — 최근 남긴 평점 3개 (FR4) + [평점 전체보기 >] → `/me/ratings` | `profile-summary` 의 `recent_ratings` (`/me/ratings/` 첫 쪽과 같은 모양) | `StarRating`, 타입 `MyRating` (`app/_lib/rating.ts`) |
| 오른쪽 위 — 나의 시청 취향: 장르 비율 막대 상위 3개 · 주로 찾는 시청 상황 (FR3) + [취향 수정 >] → `/me/taste` | `profile-summary` 의 `taste` | 새로 |
| 오른쪽 아래 — 내 평점, 또래와 비교하면? (FR5) + [세대별 평점 더 보기 >] → `/generation` | `profile-summary` 의 `peer` | 새로 — **Figma 의 오른쪽 글자 부분 모양 그대로**: 작은 "나의 평점" → 큰 ★ 내 평균 → 구분선 → 보라색 2줄 "20대 평균보다 / 0.4점 높아요" → 회색 설명 "같은 작품도 다른 감상. 내 취향과 세대별 평점을 함께 살펴보세요." → [세대별 평점 더 보기 >]. 왼쪽 작품 1편 카드·세대별 막대(FR6)만 뺌 |
| 카드를 누르면 작품 상세 팝업 | 카드의 `movie` | `openContentDetail(movie, "내 프로필")` |

- **불러오기**: 화면을 열 때 `profile-summary` 와 `me/likes`(page 1) 를 **동시에** 부른다. 로그인 안 했으면 `openLoginModal()`. 실패하면 `ErrorState` + [다시 시도]
- **새 파일**: `app/_lib/profile.ts` — `fetchProfileSummary()` 와 응답 타입 (Step 1 '응답 예시' 모양). 공용 파일(`viewfit.ts`)은 안 고침
- **카드는 프로필 화면 안에 새로 만든다**: 5-1·5-2 화면의 `RatingCard`·`LikedCard` 는 그 화면 파일 안에만 있어서(page.tsx 는 다른 곳에서 가져다 쓸 수 없음) 남의 파일을 고치지 않고 Figma 130:846 모양대로 만든다
- **지울 것**: 지금 `/profile` 의 설문 요약 카드·로그아웃 버튼(로그아웃은 상단 프로필 메뉴에 있음), Figma 의 샘플 문구("프로필 예시 · 샘플 데이터", "포스터는 … 콘셉트 이미지입니다") (PRD 5. 규칙)
- **이번에 빼는 것**: 한 줄 소개(D8), 취향 키워드("여운이 남는 이야기…", #힐링 태그), FR6 세대별 평점 미리보기(Figma 의 작품 1편 세대별 막대), [프로필 수정] 닉네임 변경 팝업, 가입일(FR7 — Figma 에 자리 없음, API 에는 `joined_at` 있음)
- **Figma 와 다른 점 (12/1 결정 — 공용 부품 `profile-header.tsx` 는 고치지 않음)**: 머리 위 줄이 Figma 130:846 "내 프로필 [나만의 공간] … ← 홈으로 돌아가기" 대신 부품 그대로 "← 내 프로필로 돌아가기 … 나만의 공간" (돌아가기 문구를 바꾸는 옵션이 없음). [프로필 수정] 버튼 없음. 5-1·5-2 화면과 같은 머리
- **Figma 130:846 과 다른 점 — 완성 후 확인 (12/1 정재준 비교, 정재준 버전 기준 — 홍준화 버전에는 ①의 "내 프로필" 제목·②의 키워드·③의 FR6 가 있음)**
  1. 머리: Figma 의 "내 프로필" 큰 제목·"← 홈으로 돌아가기" 대신 공용 머리(`profile-header.tsx`) 그대로. 이름 아래 줄은 한 줄 소개 대신 좋아하는 장르(5-1 과 같게)
  2. [프로필 수정] 버튼·취향 키워드 없음 (이번에 뺌)
  3. 또래 비교의 작품 포스터·세대별 막대(FR6) 없음 — 대신 "같은 작품 N편 기준 · 20대 평균 ★3.4" 한 줄로 비교 근거 표시
  4. 최근 평점 줄의 [⋯] 메뉴 없음 — 수정·삭제는 나의 평점 화면(`/me/ratings`)에서
  5. 장르 % 는 좋아요·4점 이상 평점 작품의 장르 전체 중 상위 3개라 합이 100 이 아님 (예: SF 25%·드라마 19%·액션 19%). 장르 막대도 Figma "액션 · 판타지" 묶음이 아닌 장르 하나씩

#### 빈 상태 · 문구 (Figma 에 없는 상태는 이 문구로)
| 상황 | 화면 |
|---|---|
| 좋아요 0개 | "아직 좋아요 표시한 작품이 없어요" + [작품 둘러보기] → `/ranking` |
| 평점 0개 | "아직 남긴 평점이 없어요" + [작품 둘러보기] → `/ranking` (PRD 5. 규칙) |
| `taste.basis` = `"survey"` | 막대는 그대로, 아래에 "설문에서 고른 선호 장르 기준이에요" |
| `taste.basis` = `"none"` | "좋아요나 평점을 남기면 취향을 알려 드릴게요" |
| `main_situation` = null | "아직 없어요 · 맞춤 추천에서 상황을 골라 보세요" |
| `peer` = null (연령대 응답 안 함) | "내 평점, 또래와 비교하면?" 영역 전체 숨김 (PRD 5. 규칙) |
| `peer.compared_count` = 0 | "아직 비교할 평점이 없어요" |
| 또래 비교 문장 | `difference` > 0 "20대 평균보다 0.4점 높아요" / < 0 "… 낮아요" / = 0 "20대 평균과 같아요" + 작게 "같은 작품 4편 기준 · 20대 평균 ★3.4" |

#### 결과 직접 보는 방법 (세 단계 공통)
- 서버 두 개를 켜고 http://localhost:3000/profile 에 로그인한 상태로 연다
- 숫자는 브라우저 콘솔의 Step 1 확인 명령(`/me/profile-summary/` fetch) 결과, `/me/likes`·`/me/ratings` 화면과 비교한다
- 좁은 화면: F12 → 휴대폰 모양 아이콘 → 폭 375px

##### 1단계 — 화면 틀 + 위쪽 머리 + 데이터 불러오기
```
docs/prd/8-1_profile_taste.md 의 Step 2 '1단계'를 해 줘.
app/_lib/profile.ts 를 새로 만들어 fetchProfileSummary() 와 응답 타입을 Step 1 '응답 예시' 모양대로 넣어 줘 (viewfit.ts 는 고치지 마).
app/profile/page.tsx 를 SiteShell + PageContainer 안에 <ProfileHeader active="profile"> 로 다시 만들어 줘.
머리의 숫자는 profile-summary 의 stats, 이름·연령대·직업은 useAccount() 의 계정 값으로.
화면을 열면 profile-summary 와 fetchMyLikes({ page: 1 }) 를 동시에 부르고, 로그인 안 했으면 openLoginModal(), 실패하면 ErrorState + [다시 시도].
아래 본문은 Figma 130:846 처럼 왼쪽(넓게)·오른쪽(좁게) 두 칸 자리만 만들고, 좁은 화면에서는 한 칸으로 쌓이게 해 줘. 내용은 2·3단계에서 채워.
지금 /profile 의 설문 요약 카드·로그아웃 버튼은 지워 줘. 백엔드·남의 화면 파일은 고치지 마.
끝나면 npx tsc --noEmit 결과를 보여 주고 커밋하지 말고 멈춰.
```
직접 확인
- [x] `npx tsc --noEmit` 오류 없음
- [x] `/profile` 머리의 좋아요 수·남긴 평점·평균 = `/me/ratings` 머리 숫자 (12/1 4개 · 3.8)
- [x] 탭 [프로필 요약] 이 선택됨, [좋아요 표시한 작품]·[나의 평점] 탭을 누르면 그 화면으로
- [x] 로그아웃 상태로 `/profile` → 로그인 창
- [x] 백엔드 서버를 끄고 새로 고침 → 오류 안내 + [다시 시도], 서버를 켜고 [다시 시도] → 정상

##### 2단계 — 왼쪽: 최근 좋아요 4개 · 최근 남긴 평점 3개
```
docs/prd/8-1_profile_taste.md 의 Step 2 '2단계'를 해 줘. 1단계에서 만든 왼쪽 칸을 채워 줘.
① "최근 좋아요 표시한 작품" — fetchMyLikes 첫 페이지 4개를 Figma 130:846 처럼 포스터 카드 4칸(OTT 뱃지·제목·★평균·연도)으로, 오른쪽 위 [좋아요 전체보기 >] → /me/likes.
② "최근 남긴 평점" — profile-summary 의 recent_ratings 3개를 Figma 처럼 한 줄 카드(포스터·제목·연도·장르·별점·한마디·"N월 N일 평가함")로, [평점 전체보기 >] → /me/ratings.
카드를 누르면 openContentDetail(movie, "내 프로필"). 빈 상태 문구는 PRD Step 2 '빈 상태 · 문구' 표대로.
카드는 프로필 화면 안에 만들고 5-1·5-2 화면 파일은 고치지 마. 좁은 화면에서는 포스터 2칸씩.
끝나면 npx tsc --noEmit 결과를 보여 주고 커밋하지 말고 멈춰.
```
직접 확인
- [x] 최근 좋아요 4개 = `/me/likes` 첫 페이지 4개 (같은 순서) (12/1)
- [x] 최근 평점 3개 = `/me/ratings` 첫 쪽 3개 (별점·한마디·날짜 같음)
- [x] 카드를 누르면 상세 팝업, [좋아요 전체보기]·[평점 전체보기] 이동
- [x] 좋아요·평점이 없는 새 계정 → 빈 상태 문구 + [작품 둘러보기] (12/1 3단계에서 새 계정으로 같이 확인)
- [x] 375px 에서 포스터 2칸, 글자 잘림·가로 넘침 없음 (12/1)

##### 3단계 — 오른쪽: 나의 시청 취향 · 또래 비교 + 마무리 기록
```
docs/prd/8-1_profile_taste.md 의 Step 2 '3단계'를 해 줘. 1단계에서 만든 오른쪽 칸을 채워 줘.
① "나의 시청 취향" — taste.genres 상위 3개를 Figma 130:846 처럼 장르 이름·막대·% 로, 아래에 "주로 찾는 시청 상황" 과 main_situation, 오른쪽 위 [취향 수정 >] → /me/taste. 취향 키워드·한 줄 소개는 넣지 마.
② "내 평점, 또래와 비교하면?" — Figma 130:846 오른쪽 글자 부분 모양 그대로: 작은 "나의 평점", 큰 ★ my_average, 구분선, 보라색 2줄 "20대 평균보다 / 0.4점 높아요(낮아요·같아요)", 작게 "같은 작품 N편 기준 · 20대 평균 ★3.4", 회색 설명 "같은 작품도 다른 감상. 내 취향과 세대별 평점을 함께 살펴보세요.", [세대별 평점 더 보기 >] → /generation. Figma 왼쪽의 작품 1편 카드·세대별 막대(FR6)는 넣지 마.
basis·main_situation·peer 가 비었을 때는 PRD Step 2 '빈 상태 · 문구' 표대로.
끝나면 npx tsc --noEmit 과 python manage.py test core 를 돌리고, Figma 130:846 과 비교해서 다른 곳을 알려 줘.
그다음 WORKLOG 맨 위 항목(요청: 정재준)·8-1 PRD 상태 줄·docs/prd/README.md 상태표·docs/prompts/8_mypage.md 기록을 갱신하고 커밋하지 말고 멈춰.
```
직접 확인
- [x] 장르 막대 3개의 이름·% = 콘솔 `taste.genres`, 주로 찾는 시청 상황 = `taste.main_situation` (12/1 SF 25%·드라마 19%·액션 19%, 혼자 보는 밤)
- [x] 또래 비교 숫자·문장 = 콘솔 `peer` (12/1 ★3.8, "20대 평균보다 0.4점 높아요", "같은 작품 4편 기준 · 20대 평균 ★3.4")
- [x] 취향 수정(/me/taste)에서 연령대 "응답 안 함" 저장 → 또래 비교 영역이 사라짐 (확인 후 20대로 되돌림)
- [x] 평점·좋아요 없는 새 계정 → 취향·또래 비교 빈 상태 문구
- [x] [취향 수정]·[세대별 평점 더 보기] 이동, PC 두 칸 · 375px 에서 한 칸으로 쌓임
- [x] Figma 130:846 과 나란히 놓고 비교 (빼기로 한 것 제외) → 다른 점 5가지는 위 Step 2 범위 "Figma 와 다른 점"에 기록
### Step 3 — 취향 수정 화면
```
Figma 노드 220:5925 "취향 수정" 을 app/me/taste/page.tsx 로 만들어 줘.
설문(app/onboarding)의 선택 컴포넌트를 재사용하고, 처음에 /me/ 값으로 채워 줘.
[변경사항 저장] → PUT /me/survey/ 성공 후 POST /recommendations/refresh/ 를 부르고 프로필로 이동, [취소] → 프로필.
```

### Step 4 — 취향 수정 '기억에 남는 작품' 칸을 Figma 220:5925 모양으로
#### Step 4 범위 (12/6 정재준 정리)
> 진행: 1단계 `4e942e7` · 2단계 `18f5811` · 3단계 `b8233c6`. 12/6 정재준 PC 에서 한 번에 확인 — 아래 체크된 것만 확인함, 나머지(375px·중복 막기·키보드 추가·Network 응답·저장된 작품 포스터)는 서버 검수 때. **확인은 3단계 뒤 한 번에 함** (정재준 요청 — 시간이 부족해 단계마다 멈추지 않고 1·2·3단계를 이어서 커밋, 브라우저 확인 전) — 아래 직접 확인 칸은 확인 뒤 체크

`/me/taste` 의 '기억에 남는 작품' 칸만 Figma 220:5925 "Memorable works"(220:6405) 모양으로 바꾼다. **저장 API·models.py·백엔드는 바꾸지 않는다.**

| 영역 (Figma 220:6405) | 지금 | 바꿀 모양 |
|---|---|---|
| 입력창 (220:6412) | 글자만 | 왼쪽에 **돋보기 아이콘**(lucide `Search` 16px), 문구 "작품 제목을 입력해주세요" |
| 추가 버튼 (220:6415) | 분홍색 꽉 찬 [추가] | **테두리만 있는 [+ 작품 추가]** (보라 테두리·보라 글자, `Plus` 16px) |
| 목록 제목 (220:6418) | 상자 안 "저장된 작품 · N개 등록됨" | 상자 없이 **"등록한 작품 N"** (N 은 보라색) |
| 목록 (220:6421) | 한 줄씩 제목·메타·OTT·✕ 버튼 | **카드 2열**(PC) — 작은 포스터 46×66 · 제목 · "2025 · 드라마 · 로맨스" · OTT 뱃지 · 오른쪽 **"✕ 삭제"** 글자 버튼. 휴대폰은 1열 |
| 아래 안내 (220:6443) | 없음 | "등록한 작품은 취향 추천에 참고해요. 기억에 남는 작품이 없다면 비워두어도 괜찮아요." |

- **설문 화면(3-1 `/onboarding`)은 그대로**: `MemorableWorks`(공용 `app/_components/survey-questions.tsx`)는 `hideHeading` 일 때(= 취향 수정 화면)만 새 모양, 기본값은 지금 모양 그대로. 검색·키보드(↑↓·엔터)·중복 막기·오류 문구 동작은 두 화면 똑같이
- **포스터**: 저장된 작품도 나올 수 있음 — `/me/` 의 `memorable_contents` 가 이미 `poster_url` 을 줌(`serializers.content_brief`), 검색 결과(`ContentBrief`)에도 있음. 화면 쪽 한 줄 모양 `WatchedItem`(`app/_lib/account.ts`)에 **`poster_url?` 선택 칸**만 더하고 `watchedFromBrief` 가 채움 → 백엔드 변경 없음. 포스터 주소가 비었거나 예전 기록(설문 임시 저장)이면 회색 상자 + `Film` 아이콘
- **비었을 때**: 목록 제목 "등록한 작품 0" 아래 "아직 등록한 작품이 없어요." (Figma 에 없는 상태)
- **공용 파일**: `survey-questions.tsx`(app/_components), `account.ts`(1·3번 쪽 파일, 선택 칸 하나) → 고치기 전에 단톡방 알리기
- **이번에 안 하는 것**: 저장 방식·API, 설문 화면 모양, 작품 순서 바꾸기

#### 프롬프트 (3단계로 나눠 보내기)
##### 1단계 — 포스터 데이터 연결 (모양은 그대로)
```
docs/prd/8-1_profile_taste.md 의 Step 4 '1단계'를 해 줘.
app/_lib/account.ts 의 WatchedItem 에 poster_url?: string | null 선택 칸을 더하고, survey-questions.tsx 의 watchedFromBrief 가 ContentBrief 의 poster_url 을 넣게 해 줘.
화면 모양·저장 API·백엔드는 바꾸지 마. 공용 파일이니 고치기 전에 단톡방 알리라고 말해 줘.
끝나면 npx tsc --noEmit 결과를 보여 주고 커밋하지 말고 멈춰.
```
직접 확인
- [x] `npx tsc --noEmit` 오류 없음
- [ ] `/me/taste` 를 열고 F12 → Network → `me/` 응답의 `memorable_contents` 에 `poster_url` 이 있음 — 서버 검수 때 확인
- [x] `/me/taste` 에서 작품 추가·삭제·[변경사항 저장] → 새로고침해도 그대로 (12/6 정재준 — 2개 추가·저장 → 다시 열어도 남아 있음)
- [x] `/onboarding` 설문 화면 모양·동작 그대로 (12/6 — 분홍 [추가], "저장된 작품 · 2개 등록됨")

##### 2단계 — 입력줄 + 카드 2열 목록 (취향 수정 화면만)
```
docs/prd/8-1_profile_taste.md 의 Step 4 '2단계'를 해 줘.
MemorableWorks 가 hideHeading 일 때만 Figma 220:6405 모양으로: 입력창 왼쪽 돋보기, 테두리만 있는 [+ 작품 추가], 목록 제목 "등록한 작품 N", 카드 2열(포스터 46×66·제목·연도·장르·OTT 뱃지, 오른쪽 "✕ 삭제", 휴대폰 1열), 포스터가 없으면 회색 상자+Film 아이콘.
hideHeading 이 아닐 때(설문 화면)는 지금 모양 그대로. 검색·키보드·중복 막기 동작은 같이 써.
끝나면 npx tsc --noEmit 결과를 보여 주고 커밋하지 말고 멈춰.
```
직접 확인
- [x] `/me/taste`: 돋보기·[+ 작품 추가]·"등록한 작품 N"·카드 2열·포스터가 Figma 220:6405 와 같음 (12/6 정재준 — 2개 추가, 포스터·제목·연도·장르·OTT·"✕ 삭제")
- [ ] 이미 저장된 작품에도 포스터가 나옴, 포스터 없는 작품은 회색 상자 — 서버 검수 때 확인
- [ ] 제목 입력 → 목록에서 고르기·엔터·[+ 작품 추가] 로 추가, "✕ 삭제" 로 빠짐, 같은 작품 두 번 안 들어감 — [+ 작품 추가] 로 추가는 확인, 키보드 추가·중복 막기는 서버 검수 때 확인
- [x] `/onboarding` 설문 화면은 예전 모양 그대로

##### 3단계 — 안내 문구 · 빈 상태 · 휴대폰 + 기록
```
docs/prd/8-1_profile_taste.md 의 Step 4 '3단계'를 해 줘.
목록 아래 안내 "등록한 작품은 취향 추천에 참고해요. 기억에 남는 작품이 없다면 비워두어도 괜찮아요.", 작품이 0개일 때 "아직 등록한 작품이 없어요."를 넣고, 375px 에서 입력줄·카드가 넘치지 않게 해 줘.
npx tsc --noEmit 과 python manage.py test core 를 돌리고 Figma 220:5925 와 다른 곳을 알려 줘.
그다음 WORKLOG 맨 위(요청: 정재준)·8-1 PRD 상태 줄·docs/prd/README.md·docs/prompts/8_mypage.md 기록을 갱신하고 커밋하지 말고 멈춰.
```
직접 확인
- [x] 안내 문구가 Figma 글자 그대로, 작품 0개면 빈 상태 문구
- [ ] 375px 에서 입력줄·카드 1열, 가로 넘침·글자 잘림 없음 — 서버 검수 때 확인
- [x] 저장 → 프로필로 이동 → 다시 `/me/taste` 열면 등록한 작품 그대로
- [x] Figma 220:5925 와 나란히 놓고 비교 → 6. 완료 기준 "화면이 Figma … 220:5925 와 같다" 판단
