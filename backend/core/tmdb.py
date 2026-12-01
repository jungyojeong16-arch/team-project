"""
2-1 TMDB 연결 모듈 — TMDB API 를 부르는 함수와, TMDB 정보를 ViewFit 값으로 바꾸는 규칙

  - 키: backend/.env 의 TMDB_API_TOKEN (TMDB "API Read Access Token")
  - 실패하면 3번까지 다시 시도, 요청 사이 0.25초 쉬기 (TMDB 사용량 제한)
  - 추가 패키지 없이 Python 기본 urllib 로 호출

규칙 표: docs/prd/2-1_tmdb_import.md 의 "장르 연결", "상황(TPO) 규칙"
"""
import json
import re
import time
from decimal import Decimal
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings

BASE_URL = "https://api.themoviedb.org/3"
POSTER_BASE = "https://image.tmdb.org/t/p/w500"
BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280"  # 오늘의 추천 큰 배경 (D6)
REQUEST_PAUSE = 0.25  # 요청 사이 쉬는 시간(초)
RETRIES = 3

# ViewFit 작품유형 → TMDB 주소 이름
TMDB_KIND = {"movie": "movie", "series": "tv"}


class TmdbError(Exception):
    """TMDB 요청이 3번 모두 실패했거나 키가 없을 때"""


class MissingToken(TmdbError):
    pass


# =============================================================================
# 1. TMDB 부르기
# =============================================================================


def _token():
    # 붙여 넣을 때 자주 섞이는 따옴표·공백·"Bearer " 는 떼고 씀
    token = (getattr(settings, "TMDB_API_TOKEN", "") or "").strip().strip("'\"").strip()
    if token.lower().startswith("bearer "):
        token = token[7:].strip()
    if not token:
        raise MissingToken("backend/.env 에 TMDB_API_TOKEN 을 넣어 주세요.")
    return token


def _is_short_api_key(token):
    """TMDB 화면의 짧은 'API 키'(32자 영문·숫자) 인지 — 긴 '읽기 액세스 토큰'(eyJ…)이 아니면 주소에 붙여 보냄"""
    return bool(re.fullmatch(r"[0-9a-fA-F]{32}", token))


def get(path, _retries=RETRIES, _timeout=15, **params):
    """TMDB GET 요청 → JSON. 실패하면 3번까지 다시 시도.
    키는 '읽기 액세스 토큰'(권장, 헤더로 보냄)과 짧은 'API 키'(주소의 api_key 로 보냄) 둘 다 받음.
    화면이 기다리는 요청(예고편)은 _retries=1·_timeout 을 짧게 (12/1 — 수집 명령은 그대로 3번)"""
    token = _token()
    headers = {"Accept": "application/json"}
    if _is_short_api_key(token):
        params = {**params, "api_key": token}
    else:
        headers["Authorization"] = f"Bearer {token}"
    url = f"{BASE_URL}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers=headers)
    last_error = None
    for attempt in range(1, _retries + 1):
        time.sleep(REQUEST_PAUSE)
        try:
            with urllib.request.urlopen(request, timeout=_timeout) as res:
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 401:
                raise TmdbError(
                    "TMDB 키가 올바르지 않아요. backend/.env 의 TMDB_API_TOKEN 을 확인해 주세요. "
                    f"(지금 키: {len(token)}자, '{token[:3]}…' 로 시작 — 읽기 액세스 토큰은 보통 200자 이상, 'eyJ' 로 시작)"
                ) from e
            if e.code == 404:
                raise TmdbError(f"TMDB 에 없는 주소예요: {path}") from e
            last_error = e
            if e.code == 429:  # 사용량 제한 → 조금 더 쉬기
                time.sleep(2 * attempt)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            last_error = e
            time.sleep(attempt)
    raise TmdbError(f"TMDB 요청 실패 ({_retries}번 시도): {path} — {last_error}")


# 작품을 고르는 방법 (12/1 정준교 — 인기순만으로는 한국 작품·옛날 명작이 거의 안 들어와서 나눠 모음)
#   popular        요즘 인기 (전 세계 인기도 순)
#   korean         한국어 작품 · 요즘 인기 순
#   korean_famous  한국어 작품 · 평가 많은 순 (기생충·부산행처럼 오래 사랑받은 작품)
#   classic        평가 많은 순 (한때 유명했던 명작)
DISCOVER_SOURCES = {
    "popular": {"sort_by": "popularity.desc"},
    "korean": {"sort_by": "popularity.desc", "with_original_language": "ko"},
    "korean_famous": {"sort_by": "vote_count.desc", "with_original_language": "ko"},
    "classic": {"sort_by": "vote_count.desc"},
}


def discover(content_type, page=1, source="popular"):
    """한국(KR)에서 구독형 OTT 로 볼 수 있는 작품 한 페이지(20개) — 고르는 방법은 DISCOVER_SOURCES"""
    return get(
        f"/discover/{TMDB_KIND[content_type]}",
        language="ko-KR",
        watch_region="KR",
        with_watch_monetization_types="flatrate",
        include_adult="false",
        page=page,
        **DISCOVER_SOURCES[source],
    )


def details(content_type, tmdb_id):
    """작품 상세 + KR 제공처 + 관람 등급 (+ 시리즈는 키워드) 를 요청 1번으로"""
    extra = "watch/providers,release_dates" if content_type == "movie" else "watch/providers,content_ratings,keywords"
    return get(f"/{TMDB_KIND[content_type]}/{tmdb_id}", language="ko-KR", append_to_response=extra)


# 예고편 (12/1 정준교 요청 — 홈 오늘의 추천·작품 상세 팝업). DB 에 저장하지 않고 필요할 때 TMDB 에서 찾음
TRAILER_TYPES = ("Trailer", "Teaser")  # 예고편 > 티저 (메이킹·클립은 안 씀)
# 한국어 > 영어 > 일본어(애니) > 그 밖. 12/1 처음엔 한국어·영어만 찾아서 주술회전 같은 일본 애니가 안 나왔음
TRAILER_LANGS = ("ko", "en", "ja")
TRAILER_REQUEST_LANGS = "ko,en,ja,zh,es,fr,de,hi,th,null"
TRAILER_MAX = 5  # 퍼가기가 막힌 영상이 있으면 화면이 다음 후보로 넘어감


def _lang_rank(lang):
    return TRAILER_LANGS.index(lang) if lang in TRAILER_LANGS else len(TRAILER_LANGS)


def pick_trailers(results, limit=TRAILER_MAX):
    """TMDB videos 결과에서 YouTube 예고편 후보 (좋은 순서, 최대 limit 개) → [{key, name, language}]

    순서: 예고편 > 티저 → 한국어 > 영어 > 일본어 > 그 밖 → 공식(official) 먼저 → 최근 것
    """
    videos = [v for v in results if v.get("site") == "YouTube" and v.get("key") and v.get("type") in TRAILER_TYPES]
    videos.sort(key=lambda v: v.get("published_at") or "", reverse=True)  # 최근 것 먼저 (아래 정렬은 순서를 유지함)
    videos.sort(key=lambda v: (
        TRAILER_TYPES.index(v["type"]),
        _lang_rank(v.get("iso_639_1")),
        0 if v.get("official") else 1,
    ))
    seen, picked = set(), []
    for v in videos:
        if v["key"] in seen:
            continue
        seen.add(v["key"])
        picked.append({"key": v["key"], "name": v.get("name", ""), "language": v.get("iso_639_1")})
    return picked[:limit]


def pick_trailer(results):
    """가장 좋은 예고편 1개 (없으면 None)"""
    picked = pick_trailers(results, limit=1)
    return picked[0] if picked else None


def _videos(path):
    data = get(path, _retries=1, _timeout=6, language="ko-KR", include_video_language=TRAILER_REQUEST_LANGS)
    return data.get("results", [])


def needs_korean_captions(original_language, trailer_language):
    """한국어 자막을 켤지 (12/1 정준교 — 한국 작품은 자막 없이, 외국 작품은 한국어 자막)
    한국어 예고편은 외국 작품이라도 이미 한국어(더빙·자막 입힘)라서 켜지 않음"""
    return original_language != "ko" and trailer_language != "ko"


def trailer_info(content_type, tmdb_id):
    """작품의 원래 언어 + YouTube 예고편 후보 목록 → {"original_language", "trailers": [{key, name, language, captions}]}
    작품 정보와 예고편을 요청 1번으로 (append_to_response=videos). 화면이 기다리므로 한 번만 짧게 시도.
    시리즈는 작품 전체에 예고편이 없으면 시즌 1 예고편에서 찾음"""
    kind = TMDB_KIND[content_type]
    data = get(
        f"/{kind}/{tmdb_id}", _retries=1, _timeout=6, language="ko-KR",
        append_to_response="videos", include_video_language=TRAILER_REQUEST_LANGS,
    )
    original = data.get("original_language")
    picked = pick_trailers((data.get("videos") or {}).get("results", []))
    if not picked and content_type == "series":
        try:
            picked = pick_trailers(_videos(f"/tv/{tmdb_id}/season/1/videos"))
        except TmdbError:
            pass  # 시즌 정보가 없는 작품
    for p in picked:
        p["captions"] = needs_korean_captions(original, p["language"])
    return {"original_language": original, "trailers": picked}


def trailers(content_type, tmdb_id):
    """예고편 후보 목록만 (없으면 [])"""
    return trailer_info(content_type, tmdb_id)["trailers"]


def trailer(content_type, tmdb_id):
    """가장 좋은 예고편 1개 (없으면 None)"""
    picked = trailers(content_type, tmdb_id)
    return picked[0] if picked else None


def genre_list(content_type):
    """TMDB 장르 목록 (확인용)"""
    return get(f"/genre/{TMDB_KIND[content_type]}/list", language="ko-KR")["genres"]


# =============================================================================
# 2. TMDB 정보 → ViewFit 값
# =============================================================================

# TMDB 장르 번호 → ViewFit 장르 이름 (PRD "장르 연결" 표). TMDB 장르 번호는 고정값입니다.
MOVIE_GENRES = {
    18: ["드라마"], 10749: ["로맨스"], 35: ["코미디"], 28: ["액션"], 12: ["액션"],
    53: ["스릴러"], 80: ["스릴러"], 9648: ["미스터리"], 878: ["SF"], 14: ["판타지"],
    27: ["공포"], 99: ["다큐멘터리"], 16: ["애니메이션"],
}
SERIES_GENRES = {
    18: ["드라마"], 35: ["코미디"], 10759: ["액션"], 80: ["스릴러"], 9648: ["미스터리"],
    10765: ["SF", "판타지"], 99: ["다큐멘터리"], 16: ["애니메이션"], 10764: ["예능"], 10767: ["예능"],
}

# TMDB 제공처 이름(소문자·기호 제거) 앞부분 → ViewFit OTT 코드
PROVIDERS = [
    ("netflix", "NETFLIX"),
    ("tving", "TVING"),
    ("coupangplay", "COUPANG_PLAY"),
    ("wavve", "WAVVE"),
    ("disneyplus", "DISNEY_PLUS"),
    ("watcha", "WATCHA"),
]

# 각 OTT 의 작품 검색 주소 (FR5 — OTT 들이 작품별 공식 주소를 공개하지 않아 검색 결과로 이동)
# 주소를 바꾸면 이미 모은 작품은 python manage.py import_tmdb --relink 로 다시 만들기 (TMDB 접속 없음)
SEARCH_URLS = {
    "NETFLIX": "https://www.netflix.com/search?q={q}",
    "TVING": "https://www.tving.com/search?keyword={q}",
    "COUPANG_PLAY": "https://www.coupangplay.com/search?keyword={q}",
    "WAVVE": "https://www.wavve.com/search?searchWord={q}",
    # 디즈니+ 는 검색 주소를 공개하지 않음 — /search?q= · /ko-kr/search?q= · /ko-kr/browse/search?q= 모두
    # "없는 페이지"(11/23·12/1 Chrome 확인) → 오류 페이지 대신 디즈니+ 첫 화면으로 (검색어는 이어지지 않음)
    "DISNEY_PLUS": "https://www.disneyplus.com/ko-kr",
    "WATCHA": "https://watcha.com/search?query={q}",
}

# 상황(TPO) 규칙 (PRD "상황(TPO) 규칙" 표 — 추천 품질을 보며 조정)
TPO_RULES = {
    "혼자 보는 밤": {"스릴러", "미스터리", "공포", "SF"},
    "퇴근 후": {"코미디", "예능", "애니메이션", "로맨스"},
    "주말에 함께": {"액션", "판타지", "SF", "코미디"},
    "가족과 함께": {"애니메이션", "다큐멘터리"},  # + 코미디는 관람등급 12세 이하만 (아래 함수)
    "여행이 필요할 때": {"다큐멘터리", "드라마", "로맨스"},
}
FAMILY_MAX_AGE = 12


def _normalize(name):
    return re.sub(r"[^a-z0-9]", "", (name or "").lower())


def map_genres(content_type, data):
    """TMDB 상세 → ViewFit 장르 이름 집합"""
    table = MOVIE_GENRES if content_type == "movie" else SERIES_GENRES
    names = set()
    for g in data.get("genres", []):
        names.update(table.get(g.get("id"), []))
    # 시리즈에는 TMDB 로맨스 장르가 없어서 키워드 "romance" 가 붙은 것만 로맨스로
    if content_type == "series":
        keywords = (data.get("keywords") or {}).get("results", [])
        if any("romance" in (k.get("name") or "").lower() for k in keywords):
            names.add("로맨스")
    return names


def map_platforms(data):
    """TMDB 상세의 KR 제공처 → ViewFit OTT 코드 집합 (6개 OTT 만)"""
    kr = ((data.get("watch/providers") or {}).get("results") or {}).get("KR") or {}
    codes = set()
    for kind in ("flatrate", "ads", "free"):
        for p in kr.get(kind, []):
            name = _normalize(p.get("provider_name"))
            for prefix, code in PROVIDERS:
                if name.startswith(prefix):
                    codes.add(code)
    return codes


def deeplink(code, title):
    return SEARCH_URLS[code].format(q=urllib.parse.quote(title))


def korean_age(content_type, data):
    """KR 관람 등급 → 나이 숫자 (전체관람가 0). 모르면 None"""
    if content_type == "movie":
        for r in (data.get("release_dates") or {}).get("results", []):
            if r.get("iso_3166_1") == "KR":
                certs = [d.get("certification") for d in r.get("release_dates", []) if d.get("certification")]
                return _age_number(certs[0]) if certs else None
    else:
        for r in (data.get("content_ratings") or {}).get("results", []):
            if r.get("iso_3166_1") == "KR":
                return _age_number(r.get("rating"))
    return None


def _age_number(cert):
    cert = (cert or "").strip()
    if not cert:
        return None
    if cert.upper() in {"ALL", "G"} or "전체" in cert:
        return 0
    if "청소년" in cert:
        return 19
    digits = re.match(r"\d+", cert)
    return int(digits.group()) if digits else None


def age_rating_code(age):
    """관람 나이 숫자 → content.age_rating 값 (ALL·7·12·15·19). 모르면 "" (D6)"""
    if age is None:
        return ""
    if age == 0:
        return "ALL"
    for limit in (7, 12, 15):
        if age <= limit:
            return str(limit)
    return "19"  # 18세·청소년 관람불가


def map_tpos(genres, age):
    """ViewFit 장르 + 관람 나이 → 어울리는 상황 이름 집합"""
    tpos = {name for name, rule in TPO_RULES.items() if genres & rule}
    if "코미디" in genres and age is not None and age <= FAMILY_MAX_AGE:
        tpos.add("가족과 함께")
    return tpos


def to_content_fields(content_type, data):
    """TMDB 상세 → content 테이블 칸"""
    date = data.get("release_date") if content_type == "movie" else data.get("first_air_date")
    year = int(date[:4]) if date and date[:4].isdigit() else None
    poster = data.get("poster_path")
    backdrop = data.get("backdrop_path")
    title = data.get("title") if content_type == "movie" else data.get("name")
    vote = data.get("vote_average")
    return {
        "title": (title or data.get("original_title") or data.get("original_name") or "")[:255],
        "overview": data.get("overview") or "",
        "poster_url": f"{POSTER_BASE}{poster}" if poster else "",
        "release_year": year,
        # D6 칸
        "backdrop_url": f"{BACKDROP_BASE}{backdrop}" if backdrop else "",
        "age_rating": age_rating_code(korean_age(content_type, data)),
        "runtime_minutes": (data.get("runtime") or None) if content_type == "movie" else None,
        "episode_count": (data.get("number_of_episodes") or None) if content_type == "series" else None,
        "tmdb_rating": round(Decimal(str(vote)), 1) if vote else None,
        "tmdb_vote_count": data.get("vote_count") or 0,
    }
