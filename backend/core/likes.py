"""
5-2 좋아요 — 좋아요 표시한 작품 목록 (docs/prd/5-2_like.md)

  my_likes(member, params)   type·platform 필터, 최근 좋아요순, 4개씩 페이지
  liked_ids(member)          내가 좋아요한 작품 번호 전체 (카드 하트를 채울 때)

저장·해제는 views 에서 바로 (get_or_create / delete) — DB 규칙 UNIQUE(member, content) 로 한 작품 1개.
"""
from . import models as m
from .common import _int_param, filter_contents

PAGE_SIZE = 4  # Figma 220:2521 — 한 페이지 4개
BULK_MAX = 100


def my_likes(member, params):
    """(전체 개수, 이번 페이지 좋아요 목록, page, total_pages) — 잘못된 type·platform 은 400"""
    contents = filter_contents(m.Content.objects.all(), {k: params.get(k) for k in ("type", "platform")})
    qs = m.ContentLike.objects.filter(member=member, content__in=contents).order_by("-liked_at", "-id")
    count = qs.count()
    total_pages = max(1, -(-count // PAGE_SIZE))
    page = min(_int_param(params, "page", 1, 1), total_pages)  # 해제하고 나서 마지막 페이지가 사라져도 빈 화면 대신 마지막 페이지
    rows = list(qs[(page - 1) * PAGE_SIZE : page * PAGE_SIZE])
    return count, rows, page, total_pages


def liked_ids(member):
    return list(m.ContentLike.objects.filter(member=member).order_by("-liked_at").values_list("content_id", flat=True))
