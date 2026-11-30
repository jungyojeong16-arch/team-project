"""
8-1 프로필 요약 — GET /api/v1/me/profile-summary/ (docs/prd/8-1_profile_taste.md Step 1)

  profile_summary(member)    프로필 화면(Step 2)에 필요한 계산값 (저장하지 않고 조회할 때 계산, ERD 원칙 ⑤)
  recent_ratings(member)     최근 남긴 평점 3개 (Rating 행 — 응답 모양은 views._my_rating_payload)

  genre_ratio(member)        장르 비율 상위 3개 (c-1) — 좋아요 ∪ 4.0점 이상 작품, 없으면 설문 선호 장르
  main_situation(member)     주로 찾는 시청 상황 (c-2) — [바로 보기]를 누른 추천 작품의 상황 최다값

진행 (PRD Step 1 의 3단계):
  1단계 ✅ stats(a) · recent_ratings(b) · joined_at(e)
  2단계 ✅ taste — 장르 비율 상위 3개 · 주로 찾는 시청 상황
  3단계 ⬜ peer — 내 평균 vs 같은 작품의 내 연령대 평균 (지금은 빈 값)

좋아요(5-2)는 따로 임시 값을 두지 않고 content_like 표를 그대로 읽음
→ 5-2 가 좋아요 저장을 만들면 이 파일을 고치지 않아도 숫자가 바로 바뀜 (stats·장르 비율 모두).
"""
from collections import Counter
from decimal import Decimal

from django.utils import timezone

from . import models as m
from . import rating as rating_logic

RECENT_RATING_COUNT = 3  # Figma 130:846 "최근 남긴 평점" 3개
TOP_GENRE_COUNT = 3  # 장르 비율 상위 3개 (PRD FR3)
LIKED_SCORE = Decimal("4.0")  # 장르 비율에 넣는 평점 기준 (4.0점 이상, 11/29 결정)


def _percent(part, total):
    """반올림 정수 % — 파이썬 round() 는 .5 를 짝수 쪽으로 보내서(12.5 → 12) 정수 계산으로 사사오입"""
    return (part * 200 + total) // (total * 2)


def genre_ratio(member):
    """(basis, [{name, percent}] 상위 3개) — basis: activity(좋아요·평점) / survey(설문 선호 장르) / none"""
    liked_ids = set(m.ContentLike.objects.filter(member=member).values_list("content_id", flat=True))
    rated_ids = set(
        m.Rating.objects.filter(member=member, score__gte=LIKED_SCORE).values_list("content_id", flat=True)
    )
    content_ids = liked_ids | rated_ids  # 좋아요하고 평점도 준 작품은 한 번만
    counts = Counter(
        m.ContentGenre.objects.filter(content_id__in=content_ids).values_list("genre__name", flat=True)
    )
    if counts:
        basis = "activity"
    else:
        # 좋아요·4점 이상 평점이 없으면(또는 그 작품들에 장르가 없으면) 설문 선호 장르로 똑같이 나눔
        liked_genres = (
            m.GenrePreference.objects.filter(member=member, kind=m.PreferenceKind.LIKE)
            .order_by("id")
            .values_list("genre__name", flat=True)
        )
        counts = Counter({name: 1 for name in liked_genres})
        basis = "survey" if counts else "none"

    total = sum(counts.values())
    top = sorted(counts.items(), key=lambda item: (-item[1], item[0]))[:TOP_GENRE_COUNT]  # 많은 순, 같으면 이름순
    return basis, [{"name": name, "percent": _percent(count, total)} for name, count in top]


def main_situation(member):
    """[바로 보기](watch_history direct)를 누른 작품 중, 누르기 전에 상황(tpo)이 있는 추천으로 받은 작품만 세서
    가장 많은 상황 이름 — 같으면 더 최근에 누른 상황. 없으면 None.
    같은 작품을 여러 상황에서 추천받았으면 누르기 직전의 추천 상황 1개로 셈."""
    clicks = list(
        m.WatchHistory.objects.filter(member=member, source=m.WatchSource.DIRECT)
        .order_by("watched_at", "id")
        .values_list("content_id", "watched_at")
    )
    if not clicks:
        return None
    recs = {}  # 작품 번호 → [(추천일시, 상황 이름)] 오래된 순
    for content_id, at, tpo in (
        m.Recommendation.objects.filter(
            member=member, tpo__isnull=False, content_id__in={c for c, _ in clicks}
        )
        .order_by("recommended_at", "id")
        .values_list("content_id", "recommended_at", "tpo__name")
    ):
        recs.setdefault(content_id, []).append((at, tpo))

    counts, last_click = Counter(), {}
    for content_id, clicked_at in clicks:
        before = [tpo for at, tpo in recs.get(content_id, []) if at <= clicked_at]
        if before:
            counts[before[-1]] += 1
            last_click[before[-1]] = clicked_at
    if not counts:
        return None
    return max(counts, key=lambda tpo: (counts[tpo], last_click[tpo]))


def taste(member):
    basis, genres = genre_ratio(member)
    return {"basis": basis, "genres": genres, "main_situation": main_situation(member)}


def recent_ratings(member):
    """5-1 나의 평점 목록의 첫 쪽(최근 평가순 — 수정한 것도 최근)을 그대로 씀"""
    _, rows, _, _ = rating_logic.my_ratings(member, {})
    return rows[:RECENT_RATING_COUNT]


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
        "taste": taste(member),
        "peer": empty_peer(member),
        "joined_at": timezone.localtime(member.date_joined).date().isoformat(),
    }
