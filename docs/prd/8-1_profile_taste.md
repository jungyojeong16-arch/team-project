# 8-1 프로필 · 취향 수정

| 항목 | 내용 |
|---|---|
| 상태 | 🟡 일부 완료 — 프로필에 닉네임·이메일·설문 결과 표시 ✅(11/10), 취향 수정 화면(Step 3, FR8~FR10) ✅(11/24, 기억에 남는 작품 카드 모양·D8 남음), **프로필 요약 API(Step 1) ✅**(11/30 — `GET /me/profile-summary/` 좋아요·평점 수·평균, 최근 평점 3개, 장르 비율, 주로 찾는 시청 상황, 또래 비교, 가입일 / 최근 좋아요·취향 키워드·FR6·D8 제외), **프로필 화면(Step 2) ✅**(12/1 홍준화가 이어서 — Figma 130:846, 한 줄 소개 D8 = 직업 문장, 취향 키워드·문장, FR6 세대별 평점 미리보기 추가 · [프로필 수정](닉네임 변경)은 이번 범위에서 뺌) |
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
- [ ] 비선호에 공포 추가 후 저장 → 맞춤 추천에서 공포 작품이 사라진다
- [ ] 화면이 Figma 130:846, 220:5925 와 같다 — **130:846 프로필 ✅ 12/1** (홍준화 PC 1440px·375px: 머리·숫자·탭, 최근 좋아요 4개, 최근 평점 3개, 시청 취향, 또래 비교 + 세대별 카드. 다른 점: [프로필 수정] 버튼 뺌, 콘셉트 이미지·샘플 문구 지움, 평점 줄의 [⋯] 메뉴는 [평점 전체보기]에서) / 220:5925 취향 수정은 기억에 남는 작품 카드 모양 남음(정재준)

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
```
app/profile/page.tsx 를 Figma 노드 130:846 "프로필 정보" 와 똑같이 바꿔 줘.
데이터는 /me/ 와 /me/profile-summary/ 를 쓰고, 샘플 문구는 지워 줘. 한 줄 소개는 D8 결정({결정 내용})대로 해 줘.
[좋아요 전체보기]→/me/likes, [평점 전체보기]→/me/ratings, [취향 수정]→/me/taste 로 연결해 줘.
```
### Step 3 — 취향 수정 화면
```
Figma 노드 220:5925 "취향 수정" 을 app/me/taste/page.tsx 로 만들어 줘.
설문(app/onboarding)의 선택 컴포넌트를 재사용하고, 처음에 /me/ 값으로 채워 줘.
[변경사항 저장] → PUT /me/survey/ 성공 후 POST /recommendations/refresh/ 를 부르고 프로필로 이동, [취소] → 프로필.
```
