"""
API 목록 (주소 앞에 /api/v1 이 붙음)

  [확인용]
  GET  /health/                서버·DB 연결 상태, 테이블별 행 개수
  GET  /options/               설문 선택지 (연령대, 직업, 장르, OTT, 상황)

  [0번 공통]
  GET  /contents/              작품 카드 목록 (type·platform·genre·tpo 필터, offset·limit)
  GET  /home/feed/             홈 화면 데이터 (0-4, 로그인하면 내 취향 반영)

  [4-1 작품]
  GET  /contents/search/?q=    제목 검색 (2글자 이상, 최대 20개) — 장르·OTT 코드 포함
  GET  /contents/<id>/         작품 상세 + my{score, liked}
  POST /contents/<id>/watch/   [바로 보기] 시청 기록 {platform}   * 로그인 필요
  GET  /contents/<id>/trailer/ YouTube 공식 예고편 {youtube_key, youtube_keys, name, language} (없으면 youtube_key: null) — 12/1 추가

  [5-1 평점]                                                 * 로그인 필요
  PUT    /contents/<id>/rating/          {score: 4.5, comment} 없으면 만들고 있으면 수정 (만들면 201)
  DELETE /contents/<id>/rating/          내 평점 삭제 (없으면 404)
  GET    /contents/<id>/rating-result/   내 평점 + 통합 랭킹(주간) 현재/이전 순위 + 주변 순위
  GET    /me/ratings/?type=&score=&sort=&page=   나의 평점 (3개씩) + 요약(좋아요·평점 수·평균)

  [5-2 좋아요]                                               * 로그인 필요
  PUT    /contents/<id>/like/            좋아요 (만들면 201, 이미 있으면 200)
  DELETE /contents/<id>/like/            해제 (없어도 204)
  GET    /me/likes/?type=&platform=&page=  좋아요 표시한 작품 (4개씩, 최근 좋아요순) + 요약
  GET    /me/likes/ids/                  내가 좋아요한 작품 번호 전체 (카드 하트 채우기용)
  POST   /me/likes/bulk-delete/          {content_ids: [..]} 한 번에 해제 (목록 편집)

  [6-1 통합 랭킹]
  GET  /rankings/?period=weekly|monthly&type=&platform=&genre=&offset=&limit=
                               가장 최근 집계일의 TOP 100 (필터 걸면 1위부터 다시 번호)

  [7-1 맞춤 추천]                                            * 로그인 + 취향 설문 필요 (안 했으면 403)
  GET  /recommendations/?tpo=&type=&platform=&genre=&offset=&limit=
                               오늘의 추천 묶음 (없으면 새로 만듦). tpo 비우면 전체 상황
  POST /recommendations/refresh/  {tpo}  지금 바로 새로 만들기 (8-1·8-2)

  [7-2 재방문 추천 피드백]                                    * 로그인 필요
  GET  /recommendations/pending-feedback/   물어볼 추천 1개 {recommendation: {...} | null}
  POST /recommendations/<id>/feedback/      {watched: true, score: 3.5, comment} 또는 {watched: false}

  [회원]
  GET  /auth/check-nickname/?nickname=  닉네임 사용 가능 여부
  POST /auth/signup/           회원가입 → 로그인 토큰
  POST /auth/login/            로그인 → 로그인 토큰
  POST /auth/logout/           로그아웃 (토큰 삭제)            * 로그인 필요
  GET  /me/                    내 정보 + 설문 결과              * 로그인 필요
  PUT  /me/survey/             취향 설문 저장 (+ 기억에 남는 작품)  * 로그인 필요
  GET  /me/profile-summary/    8-1 프로필 요약 (좋아요·평점 수·평균, 최근 평점 3개, 가입일 …)  * 로그인 필요
  GET  /me/interest-check/     8-2 최근 관심사를 추천에 반영할지 물어볼지  * 로그인 필요
  POST /me/interest-apply/     8-2 최근 관심사 반영해서 추천 새로 만들기 → 새 1위  * 로그인 필요

로그인이 필요한 API 는 요청 헤더에  Authorization: Token <토큰>  을 붙입니다.
"""
import re

from django.core.cache import cache
from django.db import connection, transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import models as m
from . import feedback, profile, ranking, recommend, tmdb
from . import likes as like_logic
from . import rating as rating_logic
from .common import contents_for_cards, filter_contents, page_bounds, paginate, save_rating
from .curation import ALL_SITUATIONS, situation_label
from .home import build_home_feed
from .serializers import (
    ContentCardSerializer, FeedbackSerializer, LoginSerializer, MeSerializer, RatingInputSerializer, SignupSerializer,
    SurveySerializer, check_nickname, content_brief,
)


def me_payload(member):
    member = m.Member.objects.prefetch_related("genre_preferences__genre").get(pk=member.pk)
    return MeSerializer(member).data


def token_payload(member, http_status=status.HTTP_200_OK):
    token, _ = Token.objects.get_or_create(user=member)
    return Response({"token": token.key, "member": me_payload(member)}, status=http_status)


# -----------------------------------------------------------------------------
# 확인용
# -----------------------------------------------------------------------------


@api_view(["GET"])
def health(request):
    tables = {
        model._meta.db_table: model.objects.count()
        for model in [
            m.Member, m.Genre, m.Platform, m.Tpo, m.Content, m.Ranking,
            m.Rating, m.ContentLike, m.WatchHistory, m.Recommendation,
            m.GenrePreference, m.ContentGenre, m.ContentPlatform, m.ContentTpo,
        ]
    }
    return Response({"status": "ok", "database": connection.vendor, "tables": tables})


@api_view(["GET"])
def options(request):
    def choices(enum):
        return [{"value": value, "label": label} for value, label in enum.choices]

    return Response(
        {
            "age_groups": choices(m.AgeGroup),
            "jobs": choices(m.Job),
            "genres": list(m.Genre.objects.values("id", "name")),
            "platforms": list(m.Platform.objects.values("id", "code", "name")),
            "tpos": list(m.Tpo.objects.values("id", "name")),
        }
    )


# -----------------------------------------------------------------------------
# 0번 공통 — 작품 카드 목록
# -----------------------------------------------------------------------------


@api_view(["GET"])
def contents(request):
    """작품 카드 목록. 공통 규칙(필터·offset/limit·카드 모양)을 보여 주는 기본 목록이기도 합니다.

    정렬: 평가 수 많은 순 → 작품 번호 순
    """
    qs = filter_contents(m.Content.objects.all(), request.query_params)
    qs = contents_for_cards(qs).order_by("-rating_count", "id")
    return paginate(qs, request, ContentCardSerializer)


# -----------------------------------------------------------------------------
# 회원가입 · 로그인
# -----------------------------------------------------------------------------


@api_view(["GET"])
@authentication_classes([])
def check_nickname_view(request):
    nickname = request.query_params.get("nickname", "").strip()
    reason = check_nickname(nickname)
    return Response({"nickname": nickname, "available": reason is None, "reason": reason})


@api_view(["POST"])
@authentication_classes([])
def signup(request):
    serializer = SignupSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    member = serializer.save()
    return token_payload(member, status.HTTP_201_CREATED)


@api_view(["POST"])
@authentication_classes([])
def login(request):
    serializer = LoginSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    member = serializer.validated_data["member"]
    member.last_login = timezone.now()
    member.save(update_fields=["last_login"])
    return token_payload(member)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


# -----------------------------------------------------------------------------
# 내 정보 · 취향 설문
# -----------------------------------------------------------------------------


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(me_payload(request.user))


@api_view(["PUT"])
@permission_classes([IsAuthenticated])
def save_survey(request):
    serializer = SurveySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    member = request.user

    with transaction.atomic():
        member.age_group = data.get("age_group")
        member.job = data.get("job")
        member.survey_completed_at = timezone.now()
        member.save(update_fields=["age_group", "job", "survey_completed_at"])

        # 다시 설문하면 예전 장르 취향을 지우고 새로 저장
        member.genre_preferences.all().delete()
        genres = {g.name: g for g in m.Genre.objects.all()}
        m.GenrePreference.objects.bulk_create(
            [m.GenrePreference(member=member, genre=genres[n], kind=m.PreferenceKind.LIKE) for n in data["liked_genres"]]
            + [m.GenrePreference(member=member, genre=genres[n], kind=m.PreferenceKind.DISLIKE) for n in data["disliked_genres"]]
        )

        # 3-1 기억에 남는 작품: 설문에서 넣은 기록(source=survey)만 지우고 새로 넣음 — [바로 보기] 기록(direct)은 그대로
        member.watch_histories.filter(source=m.WatchSource.SURVEY).delete()
        m.WatchHistory.objects.bulk_create(
            [
                m.WatchHistory(member=member, content_id=cid, source=m.WatchSource.SURVEY)
                for cid in data["memorable_content_ids"]
            ]
        )
    return Response(me_payload(member))


# -----------------------------------------------------------------------------
# 4-1 작품 검색 · 상세 · OTT 바로가기 (백엔드 — 화면은 정재준)
# -----------------------------------------------------------------------------

SEARCH_LIMIT = 20  # 검색창 결과 창
SEARCH_LIMIT_MAX = 100  # 엔터 → 검색 결과 화면 (12/1 정준교)


def _search_order(content):
    """검색 결과 순서: 나온 해 → 제목(숫자는 크기대로) — 해리 포터 1·2·3… 처럼 시리즈 순서로 (12/1 정준교).
    해가 없는 작품은 맨 뒤"""
    title = [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", content.title)]
    return (content.release_year is None, content.release_year or 0, title, content.id)


def _content_or_404(content_id):
    content = contents_for_cards(m.Content.objects.filter(pk=content_id)).first()
    if content is None:
        raise NotFound("작품을 찾을 수 없어요.")
    return content


@api_view(["GET"])
def content_search(request):
    """제목에 q 가 들어간 작품 최대 20개 (FR1). 2글자 미만이면 400.
    limit=N (1~100): 검색창에서 엔터를 누르면 나오는 검색 결과 화면은 한 번에 더 많이 (12/1)
    고르기는 평가 많은 순(많으면 잘리므로), 보여 주는 순서는 나온 해 순 — 시리즈가 1편부터 차례로 (12/1)"""
    q = request.query_params.get("q", "").strip()
    if len(q) < 2:
        return Response({"q": ["두 글자 이상 입력해 주세요."]}, status=status.HTTP_400_BAD_REQUEST)
    try:
        limit = min(max(int(request.query_params.get("limit", SEARCH_LIMIT)), 1), SEARCH_LIMIT_MAX)
    except ValueError:
        limit = SEARCH_LIMIT
    rows = (
        m.Content.objects.filter(title__icontains=q)
        .annotate(rating_count=Count("ratings"))
        .order_by("-rating_count", "id")
        .prefetch_related("genres", "contentplatform_set__platform")[:limit]
    )
    return Response([content_brief(c) for c in sorted(rows, key=_search_order)])


@api_view(["GET"])
def content_detail(request, content_id):
    """작품 상세 = 작품 카드 + my{score, liked} (로그인했을 때만, 아니면 null)"""
    content = _content_or_404(content_id)
    data = ContentCardSerializer(content).data
    my = None
    if request.user.is_authenticated:
        rating = m.Rating.objects.filter(member=request.user, content=content).first()
        my = {
            "score": float(rating.score) if rating else None,
            "comment": rating.comment if rating else "",  # 5-1 — 별점 입력 창을 미리 채움
            "liked": m.ContentLike.objects.filter(member=request.user, content=content).exists(),
        }
    data["my"] = my
    return Response(data)


TRAILER_CACHE_SECONDS = 60 * 60 * 24  # 예고편은 자주 안 바뀌어서 하루 동안 다시 묻지 않음 (없음도 저장)


@api_view(["GET"])
def content_trailer(request, content_id):
    """작품의 YouTube 공식 예고편 (12/1 — 홈 오늘의 추천·작품 상세 팝업).

    {youtube_key: 첫 후보, youtube_keys: [후보 최대 5개], name, language,
     original_language: 작품 원래 언어, trailers: [{key, language, captions}]}
    captions = 한국어 자막을 켤지 (한국 작품·한국어 예고편은 끔, 외국 작품은 켬 — 12/1 정준교)
    DB 에 저장하지 않고 TMDB 에서 찾아 하루 동안 기억함. TMDB 실패·키 없음·예고편 없음 → youtube_key null (화면은 대표 이미지만)
    화면은 첫 후보가 퍼가기 금지 등으로 안 나오면 다음 후보로 넘어감
    """
    content = m.Content.objects.filter(pk=content_id).only("id", "tmdb_id", "content_type").first()
    if content is None:
        raise NotFound("작품을 찾을 수 없어요.")
    empty = {"youtube_key": None, "youtube_keys": [], "name": "", "language": None, "original_language": None, "trailers": []}
    if not content.tmdb_id:
        return Response(empty)
    cache_key = f"trailers:v2:{content.content_type}:{content.tmdb_id}"  # v2: 자막 정보 추가 (12/1)
    found = cache.get(cache_key)
    if found is None:
        try:
            info = tmdb.trailer_info(content.content_type, content.tmdb_id)
        except tmdb.TmdbError:
            return Response(empty)  # 잠깐 실패한 것은 기억하지 않음 (다음에 다시 시도)
        picked = info["trailers"]
        found = (
            {
                "youtube_key": picked[0]["key"],
                "youtube_keys": [p["key"] for p in picked],
                "name": picked[0]["name"],
                "language": picked[0]["language"],
                "original_language": info["original_language"],
                "trailers": [{"key": p["key"], "language": p["language"], "captions": p["captions"]} for p in picked],
            }
            if picked
            else {**empty, "original_language": info["original_language"]}
        )
        cache.set(cache_key, found, TRAILER_CACHE_SECONDS)
    return Response(found)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def content_watch(request, content_id):
    """[바로 보기] 를 누르면 시청 기록(source=direct) 저장 (FR5). body: {platform: "NETFLIX"}"""
    content = _content_or_404(content_id)
    code = (request.data or {}).get("platform", "")
    if not m.ContentPlatform.objects.filter(content=content, platform__code=code).exists():
        codes = ", ".join(cp.platform.code for cp in content.contentplatform_set.all())
        return Response({"platform": [f"이 작품을 볼 수 있는 OTT가 아니에요. ({codes})"]}, status=status.HTTP_400_BAD_REQUEST)
    m.WatchHistory.objects.create(member=request.user, content=content, source=m.WatchSource.DIRECT)
    return Response(status=status.HTTP_204_NO_CONTENT)


# -----------------------------------------------------------------------------
# 5-1 평점 (정준교) — 저장은 common.save_rating (7-2 와 같은 규칙), 목록·반영 결과는 core/rating.py
# -----------------------------------------------------------------------------


def _my_rating_payload(rating, card=None):
    """나의 평점 카드 1개 (FR6) — 평가 날짜는 수정했으면 수정한 날"""
    data = {
        "content_id": rating.content_id,
        "score": float(rating.score),
        "comment": rating.comment,
        "age_group_at_rating": rating.age_group_at_rating,
        "rated_at": _local_iso(rating.rated_at),
        "updated_at": _local_iso(rating.updated_at),
    }
    if card is not None:
        data["movie"] = ContentCardSerializer(card).data
    return data


@api_view(["PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def content_rating(request, content_id):
    """PUT {score, comment} → 없으면 만들고(201) 있으면 수정(200). DELETE → 내 평점 삭제(204, 없으면 404)"""
    content = _content_or_404(content_id)
    if request.method == "DELETE":
        deleted, _ = m.Rating.objects.filter(member=request.user, content=content).delete()
        if not deleted:
            raise NotFound("아직 평가하지 않은 작품이에요.")
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = RatingInputSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    existed = m.Rating.objects.filter(member=request.user, content=content).exists()
    rating = save_rating(request.user, content, serializer.validated_data["score"], serializer.validated_data["comment"])
    return Response(
        _my_rating_payload(rating),
        status=status.HTTP_200_OK if existed else status.HTTP_201_CREATED,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def content_rating_result(request, content_id):
    """평점 반영 결과 (FR7) — 내 평점 + 작품 카드 + 통합 랭킹(주간) 순위 변화. 평가 안 했으면 404"""
    content = _content_or_404(content_id)
    rating = m.Rating.objects.filter(member=request.user, content=content).first()
    if rating is None:
        raise NotFound("아직 평가하지 않은 작품이에요.")
    return Response(
        {
            "rating": _my_rating_payload(rating, content),
            "ranking": rating_logic.rating_result(request.user, content),
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_ratings(request):
    """나의 평점 (FR5) — ?type=all|movie|series &score=all|5|4|3|2|1 &sort=recent|score_desc|score_asc &page=1"""
    count, rows, page, total_pages = rating_logic.my_ratings(request.user, request.query_params)
    cards = rating_logic.cards_by_id([r.content_id for r in rows])
    return Response(
        {
            "summary": rating_logic.summary(request.user),
            "count": count,
            "page": page,
            "page_size": rating_logic.PAGE_SIZE,
            "total_pages": total_pages,
            "results": [_my_rating_payload(r, cards[r.content_id]) for r in rows],
        }
    )


# -----------------------------------------------------------------------------
# 8-1 프로필 요약 (정재준) — 계산은 core/profile.py
# -----------------------------------------------------------------------------


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def profile_summary(request):
    """프로필 화면 계산값 한 번에 — stats · intro · recent_ratings(5-1 나의 평점과 같은 모양) · taste · peer ·
    generation_preview({my_score, movie} — 12/1 FR6) · joined_at"""
    data = profile.profile_summary(request.user)
    rows = data["recent_ratings"]
    preview = data["generation_preview"]
    cards = rating_logic.cards_by_id([r.content_id for r in rows] + ([preview["content_id"]] if preview else []))
    data["recent_ratings"] = [_my_rating_payload(r, cards[r.content_id]) for r in rows]
    if preview:
        card = cards.get(preview["content_id"])
        data["generation_preview"] = (
            {"my_score": preview["my_score"], "movie": ContentCardSerializer(card).data} if card else None
        )
    return Response(data)


# -----------------------------------------------------------------------------
# 8-2 최근 관심사 반영 (정재준 담당 · 12/1 홍준화가 이어서) — 조건·점수는 core/recommend.py
# -----------------------------------------------------------------------------


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def interest_check(request):
    """{should_ask, new_activity_count, sample_content(가장 최근 관심 작품 카드 또는 null)} — 아무것도 저장하지 않음"""
    data = recommend.interest_check(request.user)
    content_id = data.pop("sample_content_id")
    card = rating_logic.cards_by_id([content_id]).get(content_id) if content_id else None
    data["sample_content"] = ContentCardSerializer(card).data if card else None
    return Response(data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def interest_apply(request):
    """회원이 [반영해서 추천 바꾸기]를 눌렀을 때만 — 최근 관심 작품 장르 점수(+2)를 더해 전체 상황 추천을 새로 만듦.
    {count, top(새 추천 1위 작품 카드 또는 null)}"""
    if request.user.survey_completed_at is None:
        return Response(SURVEY_REQUIRED, status=status.HTTP_403_FORBIDDEN)
    rows = recommend.build_recommendations(request.user, use_recent_activity=True)
    return Response({"count": len(rows), "top": ContentCardSerializer(rows[0].content).data if rows else None})


# -----------------------------------------------------------------------------
# 5-2 좋아요 (정준교) — 목록은 core/likes.py
# -----------------------------------------------------------------------------


def _like_payload(like, card=None):
    data = {"content_id": like.content_id, "liked": True, "liked_at": _local_iso(like.liked_at)}
    if card is not None:
        data["movie"] = ContentCardSerializer(card).data
    return data


@api_view(["PUT", "DELETE"])
@permission_classes([IsAuthenticated])
def content_like(request, content_id):
    """PUT → 좋아요 (두 번 눌러도 1행, 만들면 201). DELETE → 해제 (없어도 204 — 화면은 이미 해제된 모양)"""
    content = m.Content.objects.filter(pk=content_id).only("id").first()
    if content is None:
        raise NotFound("작품을 찾을 수 없어요.")
    if request.method == "DELETE":
        m.ContentLike.objects.filter(member=request.user, content=content).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    like, created = m.ContentLike.objects.get_or_create(member=request.user, content=content)
    return Response(_like_payload(like), status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_likes(request):
    """좋아요 표시한 작품 (FR2) — ?type=all|movie|series &platform=all|NETFLIX… &page=1 (4개씩, 최근 좋아요순)"""
    count, rows, page, total_pages = like_logic.my_likes(request.user, request.query_params)
    cards = rating_logic.cards_by_id([r.content_id for r in rows])
    return Response(
        {
            "summary": rating_logic.summary(request.user),
            "count": count,
            "page": page,
            "page_size": like_logic.PAGE_SIZE,
            "total_pages": total_pages,
            "results": [_like_payload(r, cards[r.content_id]) for r in rows],
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def my_like_ids(request):
    """내가 좋아요한 작품 번호 전체 — 홈·랭킹 카드의 하트를 처음부터 채워 두려고"""
    return Response({"content_ids": like_logic.liked_ids(request.user)})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def my_likes_bulk_delete(request):
    """목록 편집 (FR4) — {content_ids: [1, 2]} 한 번에 해제 → {deleted: 지운 개수}"""
    ids = (request.data or {}).get("content_ids")
    if not isinstance(ids, list) or not ids or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
        return Response({"content_ids": ["해제할 작품 번호 목록을 보내 주세요."]}, status=status.HTTP_400_BAD_REQUEST)
    if len(ids) > like_logic.BULK_MAX:
        return Response({"content_ids": [f"한 번에 {like_logic.BULK_MAX}개까지 해제할 수 있어요."]}, status=status.HTTP_400_BAD_REQUEST)
    deleted, _ = m.ContentLike.objects.filter(member=request.user, content_id__in=ids).delete()
    return Response({"deleted": deleted})


# -----------------------------------------------------------------------------
# 6-1 통합 랭킹 (정준교) — 계산·저장은 core/ranking.py, 집계 명령 build_rankings
# -----------------------------------------------------------------------------

RANKING_FILTERS = ("type", "platform", "genre")


@api_view(["GET"])
def rankings(request):
    """통합 랭킹 TOP 100 (가장 최근 집계일).

    ?period=weekly|monthly &type= &platform= &genre= &offset=0 &limit=20
    - 필터를 걸면 조건에 맞는 작품만 1위부터 다시 번호를 매김 (rank). 전체 순위는 overall_rank.
    - rank_change(+상승/−하락)·is_new 는 전체 순위로 바로 전 집계와 비교
    """
    params = request.query_params
    period = params.get("period") or m.RankingPeriod.WEEKLY
    if period not in m.RankingPeriod.values:
        return Response({"period": ["weekly, monthly 중 하나로 입력해 주세요."]}, status=status.HTTP_400_BAD_REQUEST)
    offset, limit = page_bounds(params)

    ranked_on = ranking.latest_date(period)
    rows = ranking.ranking_rows(period, ranked_on) if ranked_on else []
    if rows and any((params.get(k) or "all") != "all" for k in RANKING_FILTERS):
        ids = [r.content_id for r in rows]
        allowed = set(filter_contents(m.Content.objects.filter(pk__in=ids), params).values_list("pk", flat=True))
        rows = [r for r in rows if r.content_id in allowed]
    else:
        filter_contents(m.Content.objects.none(), params)  # 잘못된 필터 값은 집계가 없어도 400

    page = rows[offset : offset + limit]
    prev = ranking.previous_ranks(period, ranked_on) if ranked_on else None
    page_contents = list(contents_for_cards(m.Content.objects.filter(pk__in=[r.content_id for r in page])))
    cards = dict(zip((c.id for c in page_contents), ContentCardSerializer(page_contents, many=True).data))
    items = []
    for i, row in enumerate(page, start=offset + 1):
        change, is_new = ranking.change_of(row, prev)
        items.append(
            {
                "rank": i,
                "overall_rank": row.rank,
                "rank_change": change,
                "is_new": is_new,
                "score": float(row.score) if row.score is not None else None,
                "movie": cards[row.content_id],
            }
        )
    return Response(
        {
            "period": period,
            "ranked_on": ranked_on,
            "total": len(rows),
            "offset": offset,
            "limit": limit,
            "next_offset": offset + limit if offset + limit < len(rows) else None,
            "items": items,
        }
    )


# -----------------------------------------------------------------------------
# 7-1 맞춤 추천 — 계산은 core/recommend.py, 한 줄 문구는 core/curation.py
# -----------------------------------------------------------------------------

SURVEY_REQUIRED = {"detail": "취향 설문을 먼저 해 주세요.", "survey_required": True}


def recommendation_page(request, rows, tpo):
    """추천 묶음 → 목록 응답. type·platform·genre 로 묶음 안에서 거르고 offset·limit 으로 나눔.

    {tpo, recommended_at, count, offset, limit, next_offset,
     results: [{rank, tpo, situation_label, reason, content: 작품 카드}]}
    """
    recommended_at = timezone.localtime(rows[0].recommended_at).isoformat(timespec="seconds") if rows else None
    filters = {name: request.query_params.get(name) for name in ("type", "platform", "genre")}
    allowed = set(
        filter_contents(m.Content.objects.filter(pk__in=[r.content_id for r in rows]), filters).values_list("pk", flat=True)
    )
    # 상황 라벨은 묶음 전체 순서로 정해지므로 거르기 전에 계산
    items = [item for item in recommend.batch_items(request.user, rows, tpo) if item[0].content_id in allowed]
    offset, limit = page_bounds(request.query_params)
    results = [
        {
            "rank": row.rank,
            "tpo": situation,
            "situation_label": situation_label(situation),
            "reason": row.reason,
            "content": ContentCardSerializer(content).data,
        }
        for row, content, situation in items[offset : offset + limit]
    ]
    return Response(
        {
            "tpo": tpo.name if tpo else ALL_SITUATIONS,
            "recommended_at": recommended_at,
            "count": len(items),
            "offset": offset,
            "limit": limit,
            "next_offset": offset + limit if offset + limit < len(items) else None,
            "results": results,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def recommendations(request):
    if request.user.survey_completed_at is None:
        return Response(SURVEY_REQUIRED, status=status.HTTP_403_FORBIDDEN)
    tpo = recommend.tpo_from_param(request.query_params.get("tpo"))
    return recommendation_page(request, recommend.current_recommendations(request.user, tpo), tpo)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def recommendations_refresh(request):
    """지금 바로 새 묶음 만들기 (8-1 취향 수정·8-2 최근 관심사 반영에서 호출). body: {tpo} — 비우면 전체 상황"""
    if request.user.survey_completed_at is None:
        return Response(SURVEY_REQUIRED, status=status.HTTP_403_FORBIDDEN)
    tpo = recommend.tpo_from_param((request.data or {}).get("tpo"))
    return recommendation_page(request, recommend.build_recommendations(request.user, tpo), tpo)


# -----------------------------------------------------------------------------
# 7-2 재방문 추천 피드백 — 조건·저장은 core/feedback.py, 평점 저장은 common.save_rating (5-1 과 같은 규칙)
# -----------------------------------------------------------------------------


def _local_iso(value):
    return timezone.localtime(value).isoformat(timespec="seconds") if value else None


def _rating_payload(rating):
    return {"score": float(rating.score), "comment": rating.comment} if rating else None


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def pending_feedback(request):
    """홈에 들어왔을 때 물어볼 추천 1개 (없으면 recommendation: null). 이미 평점이 있으면 my_rating 으로 미리 채움"""
    rec = feedback.pending_feedback(request.user)
    if rec is None:
        return Response({"recommendation": None})
    content = contents_for_cards(m.Content.objects.filter(pk=rec.content_id)).first()
    mine = m.Rating.objects.filter(member=request.user, content_id=rec.content_id).first()
    return Response(
        {
            "recommendation": {
                "id": rec.id,
                "tpo": rec.tpo.name if rec.tpo else ALL_SITUATIONS,
                "recommended_at": _local_iso(rec.recommended_at),
                "clicked_at": _local_iso(rec.clicked_at),
                "content": ContentCardSerializer(content).data,
                "my_rating": _rating_payload(mine),
            }
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_feedback(request, rec_id):
    """[의견 보내기] — 별점이면 평점 저장 + feedback=rated, 못 봤어요면 feedback=not_watched"""
    rec = m.Recommendation.objects.filter(pk=rec_id, member=request.user).select_related("content").first()
    if rec is None:
        raise NotFound("추천을 찾을 수 없어요.")
    if rec.feedback != m.RecommendationFeedback.PENDING:
        return Response({"detail": "이미 의견을 보낸 추천이에요."}, status=status.HTTP_400_BAD_REQUEST)
    serializer = FeedbackSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    rating = feedback.submit_feedback(request.user, rec, **serializer.validated_data)
    return Response({"id": rec.id, "feedback": rec.feedback, "rating": _rating_payload(rating)})


# -----------------------------------------------------------------------------
# 6-2 세대별 랭킹 (정준교) — 저장하지 않고 조회할 때 계산 (core/ranking.py generation_rows)
# -----------------------------------------------------------------------------


@api_view(["GET"])
def generation_rankings(request):
    """연령대별 평균 평점 TOP 30.

    ?age=20s (없으면 로그인한 회원의 연령대, 그것도 없으면 20s) &type= &platform= &genre= &offset=0 &limit=20
    - 평가할 당시 연령대로 묶고, 평가 3개 미만 제외, 평균 높은 순 → 같으면 평가 수 많은 순
    """
    params = request.query_params
    age = params.get("age")
    if not age:
        member_age = getattr(request.user, "age_group", None) if request.user.is_authenticated else None
        age = member_age or m.AgeGroup.TWENTIES
    if age not in m.AgeGroup.values:
        return Response({"age": [f"{', '.join(m.AgeGroup.values)} 중 하나로 입력해 주세요."]}, status=status.HTTP_400_BAD_REQUEST)
    offset, limit = page_bounds(params)

    content_ids = None
    if any((params.get(k) or "all") != "all" for k in RANKING_FILTERS):
        content_ids = filter_contents(m.Content.objects.all(), params).values("pk")
    else:
        filter_contents(m.Content.objects.none(), params)  # 잘못된 필터 값은 400
    rows = ranking.generation_rows(age, content_ids)

    page = rows[offset : offset + limit]
    page_contents = list(contents_for_cards(m.Content.objects.filter(pk__in=[r["content_id"] for r in page])))
    cards = dict(zip((c.id for c in page_contents), ContentCardSerializer(page_contents, many=True).data))
    items = [
        {
            "rank": i,
            "average": round(float(row["average"]), 2),
            "count": row["count"],
            "movie": cards[row["content_id"]],
        }
        for i, row in enumerate(page, start=offset + 1)
    ]
    return Response(
        {
            "age": age,
            "age_label": dict(m.AgeGroup.choices)[age],
            "total": len(rows),
            "offset": offset,
            "limit": limit,
            "next_offset": offset + limit if offset + limit < len(rows) else None,
            "min_count": ranking.GENERATION_MIN_COUNT,
            "has_demo": ranking.has_demo_ratings(age, [r["content_id"] for r in rows]) if rows else False,
            "items": items,
        }
    )


# -----------------------------------------------------------------------------
# 0-4 홈 피드 (3명 공동) — 계산은 core/home.py
# -----------------------------------------------------------------------------


@api_view(["GET"])
def home_feed(request):
    member = request.user if request.user.is_authenticated else None
    return Response(
        {
            "success": True,
            "data": build_home_feed(member),
            "meta": {"generated_at": timezone.localtime().isoformat(timespec="seconds"), "version": "v1"},
        }
    )
