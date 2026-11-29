"""
8-1 프로필 요약 — GET /api/v1/me/profile-summary/ (docs/prd/8-1_profile_taste.md Step 1)

  profile_summary(member)    프로필 화면(Step 2)에 필요한 계산값 (저장하지 않고 조회할 때 계산, ERD 원칙 ⑤)
  recent_ratings(member)     최근 남긴 평점 3개 (Rating 행 — 응답 모양은 views._my_rating_payload)

진행 (PRD Step 1 의 3단계):
  1단계 ✅ stats(a) · recent_ratings(b) · joined_at(e)
  2단계 ⬜ taste — 장르 비율 상위 3개 · 주로 찾는 시청 상황 (지금은 빈 값)
  3단계 ⬜ peer — 내 평균 vs 같은 작품의 내 연령대 평균 (지금은 빈 값)

좋아요(5-2)는 따로 임시 값을 두지 않고 content_like 표를 그대로 읽음
→ 5-2 가 좋아요 저장을 만들면 이 파일을 고치지 않아도 숫자가 바로 바뀜.
"""
from django.utils import timezone

from . import models as m
from . import rating as rating_logic

RECENT_RATING_COUNT = 3  # Figma 130:846 "최근 남긴 평점" 3개


def recent_ratings(member):
    """5-1 나의 평점 목록의 첫 쪽(최근 평가순 — 수정한 것도 최근)을 그대로 씀"""
    _, rows, _, _ = rating_logic.my_ratings(member, {})
    return rows[:RECENT_RATING_COUNT]


def empty_taste():
    """2단계 전 — 장르 비율·주로 찾는 시청 상황 자리"""
    return {"basis": "none", "genres": [], "main_situation": None}


def empty_peer(member):
    """3단계 전 — 또래 비교 자리. 연령대 '응답 안 함'이면 영역을 숨기도록 null (PRD 5. 규칙)"""
    if not member.age_group:
        return None
    return {
        "age_group": member.age_group,
        "age_group_label": m.AgeGroup(member.age_group).label,
        "my_average": None,
        "peer_average": None,
        "difference": None,
        "compared_count": 0,
    }


def profile_summary(member):
    """recent_ratings 는 Rating 행 그대로 — 5-1 과 같은 모양으로 바꾸는 일은 views 에서"""
    return {
        "stats": rating_logic.summary(member),  # like_count · rating_count · rating_average (5-1 정준교)
        "recent_ratings": recent_ratings(member),
        "taste": empty_taste(),
        "peer": empty_peer(member),
        "joined_at": timezone.localtime(member.date_joined).date().isoformat(),
    }
