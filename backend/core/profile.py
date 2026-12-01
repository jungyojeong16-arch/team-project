"""
8-1 프로필 요약 — GET /api/v1/me/profile-summary/ (docs/prd/8-1_profile_taste.md Step 1)

  profile_summary(member)    프로필 화면(Step 2)에 필요한 계산값 (저장하지 않고 조회할 때 계산, ERD 원칙 ⑤)
  recent_ratings(member)     최근 남긴 평점 3개 (Rating 행 — 응답 모양은 views._my_rating_payload)

  genre_ratio(member)        장르 비율 상위 3개 (c-1) — 좋아요 ∪ 4.0점 이상 작품, 없으면 설문 선호 장르
  main_situation(member)     주로 찾는 시청 상황 (c-2) — [바로 보기]를 누른 추천 작품의 상황 최다값
  peer(member)               또래 비교 (d) — 내 평균 vs 같은 작품의 내 연령대(평가 당시, 나 제외) 평균

  intro(member)              한 줄 소개 (D8) — 설문 직업으로 만든 문장
  taste_words(genres, 상황)   취향 문장·키워드 (FR3) — 장르 비율 상위 장르 + 주로 찾는 상황을 정해진 말로
  generation_preview(member) 세대별 평점 미리보기 (FR6) — 내가 평가한 작품 1개 (20·30·40대 평점은 작품 카드의 by_age_group)

진행 (PRD Step 1 의 3단계):
  1단계 ✅ stats(a) · recent_ratings(b) · joined_at(e)
  2단계 ✅ taste — 장르 비율 상위 3개 · 주로 찾는 시청 상황
  3단계 ✅ peer — 내 평균 vs 같은 작품의 내 연령대 평균
Step 2(12/1, 홍준화가 이어서 함): intro(D8) · taste 의 headline·keywords·main_situation_label · generation_preview(FR6)
최근 좋아요 4개(FR2)는 화면이 GET /me/likes/ 첫 쪽(4개)을 그대로 씀 — 여기서는 안 만듦

좋아요(5-2)는 따로 임시 값을 두지 않고 content_like 표를 그대로 읽음
→ 5-2 가 좋아요 저장을 만들면 이 파일을 고치지 않아도 숫자가 바로 바뀜 (stats·장르 비율 모두).
"""
from collections import Counter, defaultdict
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Avg
from django.utils import timezone

from . import curation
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


# 취향 문장·키워드 (PRD 3. 계산 방법 "취향 키워드" — 12/1 정함): 장르 → (문장에 쓰는 말, 해시태그)
GENRE_WORDS = {
    "드라마": ("여운이 남는 이야기", "#여운"),  # Figma 130:846 예: "여운이 남는 이야기, 설레는 순간을 좋아해요"
    "로맨스": ("설레는 순간", "#설렘"),  # PRD 예: 로맨스 → #설렘
    "코미디": ("마음껏 웃는 시간", "#웃음"),
    "액션": ("시원하게 터지는 장면", "#통쾌함"),
    "스릴러": ("손에 땀을 쥐는 긴장", "#긴장감"),
    "미스터리": ("끝까지 궁금한 이야기", "#추리"),
    "SF": ("상상 너머의 세계", "#상상력"),
    "판타지": ("다른 세계로 떠나는 모험", "#모험"),
    "공포": ("오싹한 밤", "#오싹함"),
    "다큐멘터리": ("진짜 세상의 이야기", "#실화"),
    "애니메이션": ("마음이 따뜻해지는 그림", "#동심"),
    "예능": ("부담 없이 웃는 시간", "#힐링"),
}
SITUATION_WORDS = {  # 주로 찾는 시청 상황 → 해시태그
    "혼자 보는 밤": "#혼자보는밤",
    "퇴근 후": "#퇴근길힐링",
    "주말에 함께": "#주말정주행",
    "가족과 함께": "#가족시간",
    "여행이 필요할 때": "#랜선여행",
}
KEYWORD_COUNT = 3  # Figma 해시태그 3개


def _object_particle(word):
    """을/를 — 마지막 글자에 받침이 있으면 '을'"""
    last = word[-1]
    if "가" <= last <= "힣":
        return "을" if (ord(last) - ord("가")) % 28 else "를"
    return "를"


def taste_words(genres, situation):
    """(headline, keywords) — 장르 비율 상위 2개로 문장, 상위 장르 해시태그 + 주로 찾는 상황 해시태그 (최대 3개)
    장르가 없으면 (None, [])"""
    names = [g["name"] for g in genres if g["name"] in GENRE_WORDS]
    phrases = [GENRE_WORDS[n][0] for n in names[:2]]
    if not phrases:
        headline = None
    else:
        last = phrases[-1]
        headline = ", ".join(phrases[:-1] + [f"{last}{_object_particle(last)} 좋아해요"])
    keywords = [GENRE_WORDS[n][1] for n in names]
    if situation in SITUATION_WORDS:
        keywords = keywords[: KEYWORD_COUNT - 1] + [SITUATION_WORDS[situation]]
    return headline, list(dict.fromkeys(keywords))[:KEYWORD_COUNT]


def taste(member):
    basis, genres = genre_ratio(member)
    situation = main_situation(member)
    headline, keywords = taste_words(genres, situation)
    return {
        "basis": basis,
        "genres": genres,
        "main_situation": situation,
        # 화면 글자 — 맞춤 추천 카드와 같은 상황 라벨 (예: 혼자 보는 밤 → "늦은 밤 · 혼자")
        "main_situation_label": curation.situation_label(situation) if situation else None,
        "headline": headline,
        "keywords": keywords,
    }


# 한 줄 소개 (D8 — 12/1 홍준화 결정: 회원이 쓰는 칸 대신 설문 직업으로 만든 문장, DB 변경 없음)
JOB_INTROS = {
    m.Job.STUDENT: "과제 끝나면, 좋은 이야기 한 편.",  # Figma 130:846 예시 그대로
    m.Job.OFFICE: "퇴근하면, 좋은 이야기 한 편.",
    m.Job.FREELANCE: "일 마치면, 좋은 이야기 한 편.",
    m.Job.HOME: "하루를 마치면, 좋은 이야기 한 편.",
    m.Job.SEEKING: "쉬어 가는 날, 좋은 이야기 한 편.",
}
DEFAULT_INTRO = "오늘도, 좋은 이야기 한 편."  # 기타 · 응답 안 함


def intro(member):
    return JOB_INTROS.get(member.job, DEFAULT_INTRO)


PREVIEW_AGES = ("20s", "30s", "40s")  # PRD FR6 "20·30·40대 평균"


def generation_preview(member):
    """세대별 평점 미리보기 (FR6) — 내가 평가한 작품 중 20·30·40대 평가가 가장 고른 작품 1개.
    고르는 순서: 평가가 있는 연령대 수(2개 이상만) → 세 연령대 평가 수 합 → 내가 더 최근에 평가한 작품.
    {content_id, my_score} — 연령대별 평균은 작품 카드(ContentCardSerializer)의 rating.by_age_group. 없으면 None"""
    mine = list(
        m.Rating.objects.filter(member=member).order_by("-updated_at", "-id").values_list("content_id", "score")
    )
    if not mine:
        return None
    ages = defaultdict(Counter)
    for content_id, age in m.Rating.objects.filter(
        content_id__in=[c for c, _ in mine], age_group_at_rating__in=PREVIEW_AGES
    ).values_list("content_id", "age_group_at_rating"):
        ages[content_id][age] += 1

    best = None
    for order, (content_id, score) in enumerate(mine):
        counts = ages.get(content_id)
        if not counts or len(counts) < 2:
            continue
        key = (len(counts), sum(counts.values()), -order)
        if best is None or key > best[0]:
            best = (key, content_id, score)
    if best is None:
        return None
    return {"content_id": best[1], "my_score": float(best[2])}


def recent_ratings(member):
    """5-1 나의 평점 목록의 첫 쪽(최근 평가순 — 수정한 것도 최근)을 그대로 씀"""
    _, rows, _, _ = rating_logic.my_ratings(member, {})
    return rows[:RECENT_RATING_COUNT]


def _round1(value):
    """소수 1자리 사사오입 (0.25 → 0.3, -0.25 → -0.3) — 파이썬 round() 는 .5 를 짝수 쪽으로 보냄"""
    return float(Decimal(str(value)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def peer(member):
    """또래 비교 (d) — 연령대 '응답 안 함'이면 영역을 숨기도록 None (PRD 5. 규칙)

    내가 평가한 작품마다, 같은 작품을 '평가 당시 내 연령대'였던 다른 회원(나 제외)의 평균과 비교.
    그런 평가가 없는 작품은 빼고, 비교된 작품들로만 내 평균 · 또래 평균 · 차이(내 점수 − 또래 평균의 평균)를 계산.
    """
    age = member.age_group
    if not age:
        return None
    result = {
        "age_group": age,
        "age_group_label": m.AgeGroup(age).label,
        "my_average": None,
        "peer_average": None,
        "difference": None,
        "compared_count": 0,
    }
    mine = dict(m.Rating.objects.filter(member=member).values_list("content_id", "score"))
    peer_avg = dict(
        m.Rating.objects.filter(content_id__in=mine, age_group_at_rating=age)
        .exclude(member=member)
        .values("content_id")
        .annotate(avg=Avg("score"))
        .values_list("content_id", "avg")
    )
    compared = [cid for cid in mine if cid in peer_avg]
    if not compared:
        return result  # 화면: "아직 비교할 평점이 없어요"

    n = len(compared)
    my_avg = sum(Decimal(mine[c]) for c in compared) / n
    peer_avg_all = sum(Decimal(peer_avg[c]) for c in compared) / n
    result.update(
        my_average=_round1(my_avg),
        peer_average=_round1(peer_avg_all),
        difference=_round1(my_avg - peer_avg_all),  # = (내 점수 − 또래 평균)의 평균 (반올림 전 값으로 계산)
        compared_count=n,
    )
    return result


def profile_summary(member):
    """recent_ratings 는 Rating 행 그대로 — 5-1 과 같은 모양으로 바꾸는 일은 views 에서"""
    return {
        "stats": rating_logic.summary(member),  # like_count · rating_count · rating_average (5-1 정준교)
        "intro": intro(member),  # D8
        "recent_ratings": recent_ratings(member),
        "taste": taste(member),
        "peer": peer(member),
        "generation_preview": generation_preview(member),  # FR6 — 작품 카드로 바꾸는 일은 views 에서
        "joined_at": timezone.localtime(member.date_joined).date().isoformat(),
    }
