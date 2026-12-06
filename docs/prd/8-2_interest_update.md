# 8-2 최근 관심사 반영

| 항목 | 내용 |
|---|---|
| 상태 | ✅ 완료 (12/1, 홍준화가 이어서 함 — Step 1 API·Step 2 팝업) · 우선순위 P2 · 정재준 화면 검수 ⬜ |
| Figma | [최근 관심사 반영 확인](https://www.figma.com/design/MCj90ViECjscPBHzbGNyqq?node-id=224-5091) (홈 위에 뜨는 팝업) |
| 코드 | `views.py`(interest_check, interest_apply), `backend/core/recommend.py`(recent_interest_works · interest_check · 최근 활동 점수 `recent_activity_points`, `build_recommendations(use_recent_activity=True)`), `app/_components/interest-modal.tsx`, `app/_lib/interest.ts`, 홈 `app/page.tsx`, 테스트 `InterestUpdateTests` |
| 테이블 | `watch_history`(direct), `content_like`, `rating`, `recommendation` |
| 담당 | **정재준** (PRD 확정·바이브 코딩) |
| 함께 확인 | 홍준화(추천 기준), 정준교(API) |

## 1. 목적
설문 이후에 회원이 실제로 보고·좋아한 작품(최근 관심사)을 추천에 반영할지 **회원에게 먼저 묻고**, 동의할 때만 추천을 바꾼다.

## 2. 사용자 이야기
- 회원으로서, 요즘 자주 본 장르가 추천에 반영되면 좋겠다.
- 회원으로서, 내 동의 없이 추천이 갑자기 바뀌는 건 싫다.

## 3. 기능 요구사항
| ID | 내용 | 구분 |
|---|---|---|
| FR1 | 홈에서 조건(아래)을 만족하면 팝업: "최근 관심사를 맞춤 추천에 반영할까요?" + 최근 관심 작품 1개(포스터·정보·OTT) | 필수 |
| FR2 | 안내 문구: "동의하시면 최근 보거나 찾아본 작품의 관심사를 다음 맞춤 추천에 함께 반영할게요", "기존 선호·비선호 설정은 그대로 유지돼요", "동의하기 전에는 추천을 변경하지 않아요" | 필수 |
| FR3 | [반영해서 추천 바꾸기] → 최근 활동 점수를 더해 추천 새로 만들기 → 홈의 오늘의 추천이 바뀜 | 필수 |
| FR4 | [지금 추천 유지] · 닫기 → 아무것도 바꾸지 않고 오늘은 다시 묻지 않음 | 필수 |

### 팝업을 띄우는 조건
- 마지막으로 추천을 만든 뒤 **새 활동이 3개 이상** (12/1 정함: 같은 작품에 좋아요·평점을 다 해도 1개로 셈 = 새 관심 작품 3개) (바로 보기 기록 direct, 좋아요, 4.0점 이상 평점 — 최근 14일)
- 오늘 이미 물어봤으면 띄우지 않음 (브라우저에 날짜 저장)
- 7-2 피드백 팝업이 떠야 하면 그것을 먼저 (같은 방문에 팝업 1개만)

### 최근 활동 점수 (7-1 점수에 더함)
- 최근 14일 활동 작품들의 장르와 겹치면 장르 1개당 +2
- **설문의 비선호 장르 제외 규칙은 그대로** (FR2 약속)

## 4. 데이터 · API
| 방식 | 주소 | 내용 |
|---|---|---|
| GET | `/api/v1/me/interest-check/` 🔒 | `{should_ask, sample_content, new_activity_count}` |
| POST | `/api/v1/me/interest-apply/` 🔒 | 최근 활동 반영해서 추천 새로 만들기 → 새 추천 1위 |

- 새 테이블 없이 기존 기록(`watch_history`, `content_like`, `rating`, `recommendation.recommended_at`)으로 계산한다.

## 5. 규칙 · 예외
- 동의하지 않으면 서버에 아무것도 저장하지 않는다.
- 최근 활동 작품이 모두 비선호 장르면 팝업을 띄우지 않는다.

## 6. 완료 기준
- [x] 좋아요 3개를 누른 뒤 홈 새로고침 → 팝업 (테스트 `test_two_new_works_do_not_ask_three_do` · 12/1 홍준화 PC 브라우저 — 7-2 재방문 팝업이 있으면 그것이 먼저, [나중에 할게요] 뒤 다시 열면 8-2)
- [x] [지금 추천 유지] → 오늘의 추천 그대로, 다시 새로고침해도 팝업 없음 (유지·닫기·반영 모두 브라우저에 오늘 날짜만 저장 — 브라우저에서는 반영 뒤 새로고침으로 확인, 묻기만 해서는 서버에 저장 안 함은 테스트)
- [x] (다음 날로 바꿔) [반영해서 추천 바꾸기] → `recommendation`에 새 묶음, 홈 추천이 바뀜 (테스트 `test_apply_adds_recent_genre_points_and_keeps_dislike` · 홍준화 PC: 오늘의 추천 "명탐정 코난" → "구미호뎐")
- [x] 반영 후에도 비선호 장르 작품은 추천에 없다 (테스트 · 홍준화 PC 새 묶음 50개 중 공포 0개)
- [x] 화면이 Figma 224:5091 과 같다 — 12/1 홍준화 비교. 다른 점 2개(일부러): PRD FR1 의 "최근 관심 작품 1개"를 보여 주려고 작품 줄을 넣음, 닫기는 공용 팝업의 ✕ 버튼(7-2 와 같음). 정재준 검수 남음

## 7. 범위 밖
- 작품 상세를 열어 본 기록(조회 기록) 저장 — 지금은 [바로 보기] 기록만 사용

## 8. 바이브 코딩 프롬프트
### Step 1 — 조건 확인·반영 API
```
docs/prd/8-2_interest_update.md 의 '팝업을 띄우는 조건', '최근 활동 점수', 4번 API 2개를 만들어 줘.
recommend.py 의 build_recommendations 에 use_recent_activity=True 옵션을 추가하는 방식으로 하고,
비선호 장르 제외는 그대로 지켜 줘. 새 테이블은 만들지 마.
tests.py 에 '활동 2개면 안 물음', '반영 후에도 비선호 제외' 테스트를 추가해 줘.
```
### Step 2 — 팝업 화면
```
Figma 노드 224:5091 의 팝업을 app/_components/interest-modal.tsx 로 만들어 홈에서 GET interest-check 가 should_ask 면 띄워 줘.
7-2 피드백 팝업이 있으면 그것만 띄우고 이건 띄우지 마. [지금 추천 유지]·닫기는 localStorage 에 오늘 날짜 저장.
[반영해서 추천 바꾸기] 후 홈 데이터를 다시 불러 오늘의 추천이 바뀐 걸 보여 줘.
```
