"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronRight, Film } from "lucide-react";
import { openContentDetail } from "../_components/content-detail-modal";
import { openLoginModal } from "../_components/login-modal";
import { PlatformBadge } from "../_components/platform-badge";
import { ProfileHeader } from "../_components/profile-header";
import { PageContainer, SiteShell } from "../_components/site-shell";
import { StarRating } from "../_components/star-rating";
import { EmptyState, ErrorState } from "../_components/status-view";
import { PROFILE_LINKS } from "../_lib/catalog";
import { fetchMyLikes, type MyLike, type MyLikeList } from "../_lib/likes";
import { fetchProfileSummary, type ProfileSummary } from "../_lib/profile";
import { formatRatedDay } from "../_lib/rating";
import { useAccount } from "../_lib/use-account";
import type { Movie } from "../_lib/viewfit";

/* ============================================================================
 * 8-1 내 프로필 — Figma "프로필 정보" 130:846 (docs/prd/8-1_profile_taste.md Step 2)
 *  위쪽 머리: 공용 <ProfileHeader active="profile"> (5-1 정준교) — 숫자는 profile-summary 의 stats
 *  왼쪽: 최근 좋아요 표시한 작품 4개(GET /me/likes/ 첫 페이지) · 최근 남긴 평점 3개(profile-summary)   ← 2단계
 *  오른쪽: 나의 시청 취향(장르 비율·주로 찾는 시청 상황) · 내 평점, 또래와 비교하면?               ← 3단계
 *  빼는 것: 한 줄 소개(D8) · 취향 키워드 · 작품 1편 세대별 막대(FR6) · [프로필 수정] · 가입일
 *  Figma 와 다른 점: 머리 위 줄은 공용 부품 그대로 "← 내 프로필로 돌아가기" (돌아가기 문구 옵션 없음)
 * ========================================================================== */

interface ProfileData {
  summary: ProfileSummary;
  likes: MyLikeList;
}

/** 영역 제목 + 오른쪽 [○○ 전체보기 >] — Figma 130:846 의 "최근 좋아요 표시한 작품" 등 */
function Section({ title, description, link, children }: { title: string; description?: string; link?: { label: string; href: string }; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="text-[22px] font-bold tracking-[-0.44px] text-white">{title}</h2>
          {description && <p className="text-xs text-[#777580]">{description}</p>}
        </div>
        {link && (
          <Link href={link.href} className="flex shrink-0 items-center gap-1 pt-1.5 text-xs text-[#b3b1bc] transition hover:text-white">
            {link.label}
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

const DETAIL_FROM = "내 프로필";
const BROWSE = { label: "작품 둘러보기", href: "/ranking" };

/** 포스터가 없을 때 (5-2 와 같은 Figma Ranking Card 색) */
const POSTER_FALLBACK = "linear-gradient(124deg, #fda4af 0%, #7c3aed 50%, #1e1b4b 100%)";

/** "2025 · 드라마 · 로맨스" */
const metaLine = (movie: Movie) => [movie.release_year || null, ...movie.genres.slice(0, 2).map((g) => g.name)].filter(Boolean).join(" · ");

/** 최근 좋아요 포스터 카드 — Figma 130:846 (OTT 뱃지 · 제목 · ★평균 · 연도 · 저장됨) */
function LikedPoster({ item }: { item: MyLike }) {
  const { movie } = item;
  const primary = movie.platforms[0]?.code;
  return (
    <button
      type="button"
      onClick={() => openContentDetail(movie, DETAIL_FROM)}
      aria-label={`${movie.title} 상세 보기`}
      className="group flex w-full min-w-0 flex-col gap-3 text-left outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[10px] border border-white/10 shadow-[0_11px_28px_rgba(0,0,0,0.5)] transition group-hover:border-white/30 group-focus-visible:ring-2 group-focus-visible:ring-[#b99aff]">
        {movie.poster_url ? (
          <img src={movie.poster_url} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 flex items-start justify-center px-3 pt-[15%]" style={{ backgroundImage: POSTER_FALLBACK }}>
            <span className="text-center text-lg font-black text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">{movie.title}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-black/10 via-45% to-black/80" />
        {primary && (
          <div className="absolute left-2 top-2">
            <PlatformBadge code={primary} />
          </div>
        )}
      </div>
      <div className="flex w-full min-w-0 flex-col gap-1">
        <p className="truncate text-[15px] font-bold text-white">{movie.title}</p>
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-white/55">
            ★ {movie.rating.total_count ? movie.rating.overall.toFixed(1) : "–"}
            {movie.release_year ? ` · ${movie.release_year}` : ""}
          </span>
          <span className="shrink-0 font-bold text-[#b99aff]">저장됨</span>
        </div>
      </div>
    </button>
  );
}

/** 최근 남긴 평점 한 줄 카드 — Figma 130:846 (포스터 · 제목 · 연도·장르 · 한마디 · N월 N일 평가함 · 별점) */
function RecentRatingRow({ item }: { item: ProfileSummary["recent_ratings"][number] }) {
  const { movie } = item;
  return (
    <button
      type="button"
      onClick={() => openContentDetail(movie, DETAIL_FROM)}
      aria-label={`${movie.title} 상세 보기`}
      className="flex w-full min-w-0 items-start gap-4 rounded-lg border border-white/[0.08] bg-[#141416] p-4 text-left transition hover:border-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#b99aff] sm:items-center sm:gap-5 sm:px-5"
    >
      {movie.poster_url ? (
        <img src={movie.poster_url} alt="" className="h-[68px] w-[52px] shrink-0 rounded object-cover" />
      ) : (
        <span className="flex h-[68px] w-[52px] shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#b4464f] to-[#2a1416]">
          <Film className="size-5 text-white/50" strokeWidth={1.5} aria-hidden />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="truncate text-[15px] font-bold text-white">{movie.title}</span>
          <span className="text-[11px] text-[#777580]">{metaLine(movie)}</span>
        </div>
        <p className={`line-clamp-2 break-words text-sm leading-[1.5] ${item.comment ? "text-[#b3b1bc]" : "text-[#777580]"}`}>
          {item.comment || "남긴 감상이 없어요."}
        </p>
        <p className="text-[11px] text-[#777580]">{formatRatedDay(item.updated_at)} 평가함</p>
        {/* 좁은 화면: 별점을 아래 줄에 */}
        <div className="flex items-center gap-2 sm:hidden">
          <StarRating value={item.score} size={14} />
          <span className="text-sm font-bold tabular-nums text-white">{item.score.toFixed(1)}</span>
        </div>
      </div>
      <div className="hidden shrink-0 items-center gap-2 self-start pt-0.5 sm:flex">
        <StarRating value={item.score} size={15} />
        <span className="text-[15px] font-bold tabular-nums text-white">{item.score.toFixed(1)}</span>
      </div>
    </button>
  );
}

/** 2·3단계에서 채울 자리 — 불러오는 동안은 회색 상자가 깜빡임 */
function Placeholder({ loading, height }: { loading: boolean; height: string }) {
  return loading ? (
    <div className={`animate-pulse rounded-xl bg-white/[0.05] ${height}`} role="status" aria-label="불러오는 중" />
  ) : (
    <div className={`rounded-xl border border-dashed border-white/[0.12] ${height}`} />
  );
}

export default function ProfilePage() {
  const { account, ready } = useAccount();
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  // 로그인 안 했으면 로그인 창 (로그인하면 useAccount 가 바뀌어 아래에서 바로 불러옴)
  useEffect(() => {
    if (ready && !account) openLoginModal();
  }, [ready, account]);

  // 프로필 요약과 최근 좋아요(첫 페이지 4개)를 동시에
  useEffect(() => {
    if (!ready || !account) return;
    const controller = new AbortController();
    setError(null);
    Promise.all([fetchProfileSummary(controller.signal), fetchMyLikes({ page: 1 }, controller.signal)])
      .then(([summary, likes]) => {
        if (!controller.signal.aborted) setData({ summary, likes });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : "프로필을 불러오지 못했어요.");
      });
    return () => controller.abort();
  }, [ready, account, reload]);

  if (ready && !account) {
    return (
      <SiteShell>
        <PageContainer className="py-24">
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-lg font-bold text-white">로그인하면 내 프로필을 볼 수 있어요</p>
            <button
              type="button"
              onClick={openLoginModal}
              className="rounded-md bg-[#b99aff] px-5 py-2.5 text-sm font-bold text-[#181321] transition hover:bg-[#c9b0ff]"
            >
              로그인
            </button>
          </div>
        </PageContainer>
      </SiteShell>
    );
  }

  // 머리: 5-1 나의 평점 화면과 같은 값 (한 줄 소개 D8 대신 좋아하는 장르)
  const survey = account?.survey;
  const badge = [survey?.age_group, survey?.occupation].filter((v) => v && v !== "응답 안 함").join(" · ");
  const liked = survey?.liked ?? [];
  const loading = !data && !error;

  return (
    <SiteShell>
      <PageContainer className="pb-16">
        <ProfileHeader
          nickname={account?.nickname || account?.email || ""}
          badge={badge || undefined}
          line={liked.length ? `좋아하는 장르 · ${liked.slice(0, 4).join(", ")}${liked.length > 4 ? " 외" : ""}` : undefined}
          stats={data?.summary.stats ?? null}
          active="profile"
        />

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => {
              setError(null);
              setReload((n) => n + 1);
            }}
          />
        ) : (
          // Figma 130:846: 왼쪽 856 · 오른쪽 440 (좁은 화면에서는 한 칸으로 쌓임)
          <div className="grid gap-12 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-12">
            <div className="flex min-w-0 flex-col gap-12">
              <Section title="최근 좋아요 표시한 작품" description="보고 싶은 순간을 위해 모아둔 나만의 리스트" link={{ label: "좋아요 전체보기", href: PROFILE_LINKS.likes }}>
                {!data ? (
                  <Placeholder loading={loading} height="h-[360px]" />
                ) : data.likes.results.length === 0 ? (
                  <EmptyState title="아직 좋아요 표시한 작품이 없어요" description="마음에 드는 작품의 하트를 눌러 모아 보세요." action={BROWSE} />
                ) : (
                  // /me/likes/ 첫 페이지 = 최근 좋아요순 4개 (좁은 화면은 2칸씩)
                  <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 sm:gap-x-6">
                    {data.likes.results.slice(0, 4).map((item) => (
                      <LikedPoster key={item.content_id} item={item} />
                    ))}
                  </div>
                )}
              </Section>
              <Section title="최근 남긴 평점" description="내가 본 이야기, 내가 느낀 만큼" link={{ label: "평점 전체보기", href: PROFILE_LINKS.ratings }}>
                {!data ? (
                  <Placeholder loading={loading} height="h-[336px]" />
                ) : data.summary.recent_ratings.length === 0 ? (
                  <EmptyState title="아직 남긴 평점이 없어요" description="작품을 눌러 상세 정보에서 별점을 남겨 보세요." action={BROWSE} />
                ) : (
                  // profile-summary 의 recent_ratings = /me/ratings/ 첫 쪽 3개 (최근 평가순)
                  <div className="flex flex-col gap-3">
                    {data.summary.recent_ratings.map((item) => (
                      <RecentRatingRow key={item.content_id} item={item} />
                    ))}
                  </div>
                )}
              </Section>
            </div>
            <div className="flex min-w-0 flex-col gap-12">
              <Section title="나의 시청 취향" link={{ label: "취향 수정", href: PROFILE_LINKS.taste }}>
                {/* TODO(8-1 Step 2 3단계): data.summary.taste 장르 막대 3개 · 주로 찾는 시청 상황 */}
                <Placeholder loading={loading} height="h-[240px]" />
              </Section>
              {/* 연령대 '응답 안 함'(peer null)이면 영역 전체를 숨김 */}
              {(loading || data?.summary.peer) && (
                <Section title="내 평점, 또래와 비교하면?">
                  {/* TODO(8-1 Step 2 3단계): data.summary.peer — Figma 오른쪽 글자 부분 모양 */}
                  <Placeholder loading={loading} height="h-[260px]" />
                </Section>
              )}
            </div>
          </div>
        )}
      </PageContainer>
    </SiteShell>
  );
}
