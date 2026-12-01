"""
2-1 작품 데이터 수집 — python manage.py import_tmdb

TMDB 에서 한국어(ko-KR)로 영화·시리즈를 가져와 저장합니다.
  content, content_genre, content_platform(검색 주소), content_tpo

  python manage.py import_tmdb       기본 (영화·시리즈 각각): 요즘 인기 150 + 한국 작품 100 + 명작 50 = 최대 600개
                                     한국 작품 100 = 요즘 인기 50 + 평가 많은 순 50 (12/1 정준교 — 인기순만으로는
                                     한국 작품·옛날 명작이 거의 안 들어와서 나눠 모음)
  python manage.py import_tmdb --movies 500 --series 500 --korean 0 --classic 0   인기순만 1,000개
  python manage.py import_tmdb --movies 0 --series 20 --korean 0 --classic 0      시리즈만 20개
  python manage.py import_tmdb --relink               TMDB 에 접속하지 않고 OTT 바로가기 주소만 다시 만들기
                                                      (tmdb.SEARCH_URLS 를 바꿨을 때 — 12/1 디즈니+ 첫 화면으로)

- 같은 작품(tmdb_id + 작품유형)을 다시 가져오면 새로 만들지 않고 수정합니다.
- 인기·한국·명작에 겹치는 작품은 한 번만 세고, 모자란 만큼 다음 작품을 더 가져옵니다.
- 6개 OTT(넷플릭스·티빙·쿠팡플레이·웨이브·디즈니+·왓챠) 어디에도 없는 작품은 저장하지 않습니다.
- 실패한 작품은 건너뛰고 마지막에 개수를 알려 줍니다.
"""
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from core import models as m
from core import tmdb

MAX_PAGES = 500  # TMDB discover 는 500페이지까지
LABEL = {"movie": "영화", "series": "시리즈"}
SOURCE_LABEL = {"popular": "요즘 인기", "korean": "한국 · 요즘 인기", "korean_famous": "한국 · 평가 많은 순", "classic": "명작"}


class Command(BaseCommand):
    help = "TMDB 에서 인기 영화·시리즈를 가져와 작품 DB 를 채웁니다 (2-1)."

    def add_arguments(self, parser):
        parser.add_argument("--movies", type=int, default=150, help="요즘 인기 영화 수 (기본 150)")
        parser.add_argument("--series", type=int, default=150, help="요즘 인기 시리즈 수 (기본 150)")
        parser.add_argument("--korean", type=int, default=100,
                            help="한국 작품 수 — 영화·시리즈 각각, 반은 요즘 인기 · 반은 평가 많은 순 (기본 100)")
        parser.add_argument("--classic", type=int, default=50, help="평가 많은 명작 수 — 영화·시리즈 각각 (기본 50)")
        parser.add_argument("--relink", action="store_true",
                            help="TMDB 에 접속하지 않고, 저장된 작품의 OTT 바로가기 주소만 지금 주소 표로 다시 만들기")

    def handle(self, *args, **opts):
        if opts["relink"]:
            return self.relink()
        try:
            tmdb._token()
        except tmdb.MissingToken as e:
            raise CommandError(str(e))

        self.genres = {g.name: g for g in m.Genre.objects.all()}
        self.platforms = {p.code: p for p in m.Platform.objects.all()}
        self.tpos = {t.name: t for t in m.Tpo.objects.all()}

        korean = opts["korean"]
        plan = [  # (고르는 방법, 영화 수, 시리즈 수)
            ("popular", opts["movies"], opts["series"]),
            ("korean", korean - korean // 2, korean - korean // 2),
            ("korean_famous", korean // 2, korean // 2),
            ("classic", opts["classic"], opts["classic"]),
        ]
        totals = {}
        seen = {"movie": set(), "series": set()}  # 이번 실행에서 이미 본 작품 (겹치면 한 번만)
        for content_type in ("movie", "series"):
            for source, movies, series in plan:
                target = movies if content_type == "movie" else series
                if target <= 0:
                    continue
                counts = self.import_kind(content_type, target, source, seen[content_type])
                total = totals.setdefault(content_type, dict.fromkeys(counts, 0))
                for k, v in counts.items():
                    total[k] += v

        saved = ", ".join(f"{LABEL[k]} {v['created'] + v['updated']}개" for k, v in totals.items())
        self.stdout.write(self.style.SUCCESS(f"완료: {saved} 저장"))
        for k, v in totals.items():
            self.stdout.write(
                f"  {LABEL[k]}: 새로 {v['created']} · 수정 {v['updated']} · "
                f"OTT 없어서 건너뜀 {v['no_ott']} · 실패 {v['failed']}"
            )

    def relink(self):
        """저장된 content_platform 의 바로가기 주소를 tmdb.SEARCH_URLS 로 다시 만듦 (작품·장르·상황은 그대로)"""
        rows = list(m.ContentPlatform.objects.select_related("content", "platform"))
        changed = []
        for row in rows:
            if row.platform.code not in tmdb.SEARCH_URLS:
                continue
            url = tmdb.deeplink(row.platform.code, row.content.title)
            if row.deeplink_url != url:
                row.deeplink_url = url
                changed.append(row)
        m.ContentPlatform.objects.bulk_update(changed, ["deeplink_url"])
        self.stdout.write(self.style.SUCCESS(f"완료: OTT 바로가기 {len(rows)}개 중 {len(changed)}개 주소를 바꿨어요"))

    def import_kind(self, content_type, target, source="popular", seen=None):
        """source 방법으로 고른 작품을 target 개 저장 (seen 에 있는 작품은 앞에서 이미 저장해서 건너뜀)"""
        counts = {"created": 0, "updated": 0, "no_ott": 0, "failed": 0}
        seen = set() if seen is None else seen
        page, total_pages = 1, 1
        while counts["created"] + counts["updated"] < target and page <= min(total_pages, MAX_PAGES):
            try:
                result = tmdb.discover(content_type, page, source)
            except tmdb.TmdbError as e:
                self.stderr.write(f"목록 {page}페이지 실패 — 건너뜀: {e}")
                page += 1
                continue
            total_pages = result.get("total_pages") or 1
            for item in result.get("results", []):
                if counts["created"] + counts["updated"] >= target:
                    break
                tmdb_id = item.get("id")
                if not tmdb_id or tmdb_id in seen:
                    continue
                seen.add(tmdb_id)
                try:
                    data = tmdb.details(content_type, tmdb_id)
                    outcome = self.save_one(content_type, tmdb_id, data)
                except tmdb.TmdbError as e:
                    self.stderr.write(f"작품 {tmdb_id} 실패 — 건너뜀: {e}")
                    outcome = "failed"
                counts[outcome] += 1
            done = counts["created"] + counts["updated"]
            self.stdout.write(f"  {LABEL[content_type]} · {SOURCE_LABEL[source]} {page}페이지 → 누적 {done}/{target}")
            page += 1
        return counts

    @transaction.atomic
    def save_one(self, content_type, tmdb_id, data):
        codes = tmdb.map_platforms(data)
        if not codes:
            return "no_ott"  # FR7 — 6개 OTT 어디에도 없으면 저장하지 않음

        fields = tmdb.to_content_fields(content_type, data)
        content, created = m.Content.objects.update_or_create(
            tmdb_id=tmdb_id, content_type=content_type, defaults=fields
        )

        genre_names = tmdb.map_genres(content_type, data)
        tpo_names = tmdb.map_tpos(genre_names, tmdb.korean_age(content_type, data))

        # 연결 테이블은 지우고 다시 넣기 (TMDB 정보가 바뀌었을 수 있음)
        m.ContentGenre.objects.filter(content=content).delete()
        m.ContentGenre.objects.bulk_create(
            [m.ContentGenre(content=content, genre=self.genres[n]) for n in sorted(genre_names) if n in self.genres]
        )
        m.ContentPlatform.objects.filter(content=content).delete()
        m.ContentPlatform.objects.bulk_create(
            [
                m.ContentPlatform(content=content, platform=self.platforms[c], deeplink_url=tmdb.deeplink(c, content.title))
                for c in sorted(codes)
                if c in self.platforms
            ]
        )
        m.ContentTpo.objects.filter(content=content).delete()
        m.ContentTpo.objects.bulk_create(
            [m.ContentTpo(content=content, tpo=self.tpos[n]) for n in sorted(tpo_names) if n in self.tpos]
        )
        return "created" if created else "updated"
