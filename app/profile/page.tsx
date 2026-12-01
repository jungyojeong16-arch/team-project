"use client";

import { ChevronRight, Film, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { openContentDetail } from "../_components/content-detail-modal";
import { openLoginModal } from "../_components/login-modal";
import { PlatformBadge } from "../_components/platform-badge";
import { PosterCard } from "../_components/poster-card";
import { ProfileHeader } from "../_components/profile-header";
import { PageContainer, SiteShell } from "../_components/site-shell";
import { StarRating } from "../_components/star-rating";
import { ErrorState } from "../_components/status-view";
import { PROFILE_LINKS } from "../_lib/catalog";
import { fetchMyLikes, type MyLike } from "../_lib/likes";
import { fetchProfileSummary, type ProfilePeer, type ProfileSummary, type ProfileTaste } from "../_lib/profile";
import { formatRatedDay, type MyRating } from "../_lib/rating";
import { useAccount } from "../_lib/use-account";
import { AGE_GROUPS, AGE_GROUP_META, getAgeAverage, type AgeGroup, type Movie } from "../_lib/viewfit";

/* ============================================================================
 * 8-1 프로필 요약 (Figma 130:846 "프로필 정보") — 담당: 정재준 · 12/1 Step 2 를 홍준화가 이어서 함
 *   마이페이지 머리(공통 ProfileHeader, 한 줄 소개 = D8 직업 문장) → 왼쪽: 최근 좋아요 4개 · 최근 남긴 평점 3개
 *   오른쪽: 나의 시청 취향(키워드·장르 비율·주로 찾는 상황) · 내 평점, 또래와 비교하면?(FR5 + FR6 세대별 평점)
 * 데이터: GET /me/profile-summary/ (8-1) + GET /me/likes/ 첫 쪽 4개 (5-2)
 * Figma 와 다르게 한 것: [프로필 수정](닉네임 변경)은 이번 범위에서 뺌(12/1 결정), "콘셉트 이미지·샘플 데이터" 문구는 실제 데이터라 지움
 * ========================================================================== */

const CONTEXT = "내 프로필";

const metaOf = (movie: Movie, genreCount = 2) =>
  [movie.release_year, ...movie.genres.slice(0, genreCount).map((g) => g.name)].filter(Boolean).join(" · ");

export default function ProfilePage() {
  const { account, ready } = useAccount();
  const [summary, setSummary] = useState<ProfileSummary | null>(null);
  const [likes, setLikes] = useState<MyLike[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!ready || !account) return;
    const controller = new AbortController();
    setError(null);
    Promise.all([fetchProfileSummary(controller.signal), fetchMyLikes({}, controller.signal)])
      .then(([data, likeList]) => {
        if (controller.signal.aborted) return;
        setSummary(data);
        setLikes(likeList.results);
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

  const survey = account?.survey;
  const badge = [survey?.age_group, survey?.occupation].filter((v) => v && v !== "응답 안 함").join(" · ");
  const nickname = account?.nickname || account?.email || "";

  return (
    <SiteShell>
      <PageContainer>
        <ProfileHeader nickname={nickname} badge={badge || undefined} line={summary?.intro} stats={summary?.stats ?? null} active="profile" />

        {error ? (
          <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
        ) : !summary || !likes ? (
          <DashboardSkeleton />
        ) : (
          // Figma "Personal dashboard": 왼쪽 856 · 오른쪽 440 · 사이 48, 줄 사이 40
          <div className="grid gap-x-12 gap-y-10 pb-16 pt-8 lg:grid-cols-[minmax(0,1fr)_440px]">
            <SavedWorks likes={likes} />
            <ViewingTaste taste={summary.taste} nickname={nickname} surveyDone={!!account?.survey_completed} />
            <RecentRatings ratings={summary.recent_ratings} />
            <GenerationComparison peer={summary.peer} preview={summary.generation_preview ?? null} />
          </div>
        )}
      </PageContainer>
    </SiteShell>
  );
}

/* ----------------------------------------------------------------------------
 * 공통 조각
 * -------------------------------------------------------------------------- */

/** 구역 제목 (Figma "Section heading" — 22px · 설명 12px · 오른쪽 [전체보기 >]) */
function SectionHeading({ title, description, link }: { title: string; description?: string; link?: { href: string; label: string } }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-[5px]">
        <h2 className="text-xl font-bold text-white md:text-[22px]">{title}</h2>
        {description && <p className="text-xs text-[#777580]">{description}</p>}
      </div>
      {link && (
        <Link href={link.href} className="flex shrink-0 items-center gap-1 text-xs text-[#b3b1bc] transition hover:text-white">
          {link.label}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** 활동이 없을 때 (PRD 5번: "아직 남긴 평점이 없어요" + 둘러보기 버튼) */
function EmptyBox({ title, description, action }: { title: string; description?: string; action: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/[0.12] px-6 py-12 text-center">
      <p className="text-sm font-bold text-white">{title}</p>
      {description && <p className="text-xs text-[#777580]">{description}</p>}
      <Link href={action.href} className="mt-1 rounded-md border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10">
        {action.label}
      </Link>
    </div>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <section className="flex min-w-0 flex-col gap-[22px]">{children}</section>;
}

function DashboardSkeleton() {
  return (
    <div className="grid animate-pulse gap-x-12 gap-y-10 pb-16 pt-8 lg:grid-cols-[minmax(0,1fr)_440px]" role="status" aria-label="불러오는 중">
      <div className="h-[380px] rounded-xl bg-white/[0.04]" />
      <div className="h-[380px] rounded-xl bg-white/[0.04]" />
      <div className="h-[320px] rounded-xl bg-white/[0.04]" />
      <div className="h-[320px] rounded-xl bg-white/[0.04]" />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * ① 최근 좋아요 표시한 작품 (FR2 · Figma "Saved works") — 5-2 GET /me/likes/ 첫 쪽 4개
 * -------------------------------------------------------------------------- */

function SavedWorks({ likes }: { likes: MyLike[] }) {
  return (
    <Section>
      <SectionHeading
        title="최근 좋아요 표시한 작품"
        description="보고 싶은 순간을 위해 모아둔 나만의 리스트"
        link={{ href: PROFILE_LINKS.likes, label: "좋아요 전체보기" }}
      />
      {likes.length === 0 ? (
        <EmptyBox
          title="아직 좋아요 표시한 작품이 없어요"
          description="마음에 드는 작품의 하트를 눌러 나만의 리스트를 만들어 보세요."
          action={{ href: "/ranking", label: "작품 둘러보기" }}
        />
      ) : (
        <div className="flex flex-wrap gap-x-8 gap-y-5">
          {likes.map(({ movie }) => (
            <PosterCard
              key={movie.id}
              title={movie.title}
              posterUrl={movie.poster_url}
              platforms={movie.platforms.map((p) => p.code)}
              stat={`★ ${movie.rating.overall.toFixed(1)} · ${movie.release_year}`}
              trailing={<span className="shrink-0 font-bold text-[#b99aff]">저장됨</span>}
              onClick={() => openContentDetail(movie, `${CONTEXT} · 좋아요`)}
            />
          ))}
        </div>
      )}
    </Section>
  );
}

/* ----------------------------------------------------------------------------
 * ② 나의 시청 취향 (FR3 · Figma "Viewing taste") — 키워드 문장 · 장르 비율 상위 3개 · 주로 찾는 시청 상황
 * -------------------------------------------------------------------------- */

const BASIS_NOTE: Record<ProfileTaste["basis"], string> = {
  activity: "좋아요 표시한 작품과 남긴 평점으로 취향을 알아가고 있어요.",
  survey: "아직 좋아요·평점이 없어서 설문에서 고른 선호 장르로 보여 드려요.",
  none: "좋아요나 평점을 남기면 취향이 채워져요.",
};

function ViewingTaste({ taste, nickname, surveyDone }: { taste: ProfileTaste; nickname: string; surveyDone: boolean }) {
  // "여운이 남는 이야기, 설레는 순간을 좋아해요" → Figma 처럼 쉼표에서 두 줄
  const [first, ...rest] = (taste.headline ?? "").split(", ");
  const keywords = taste.keywords ?? []; // 서버가 12/1 이전 코드면 칸이 없음
  return (
    <Section>
      <SectionHeading title="나의 시청 취향" link={{ href: surveyDone ? PROFILE_LINKS.taste : "/onboarding", label: surveyDone ? "취향 수정" : "설문하기" }} />
      <div className="flex flex-col gap-5 rounded-xl border border-white/[0.08] bg-[#141416] p-6">
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-[7px] text-[11px] text-[#b99aff]">
            <Sparkles className="size-4" strokeWidth={1.7} aria-hidden />
            {nickname}님의 취향 키워드
          </p>
          {taste.headline ? (
            <p className="break-keep text-xl font-bold leading-[1.45] text-white">
              {rest.length > 0 ? (
                <>
                  {first},<br />
                  {rest.join(", ")}
                </>
              ) : (
                first
              )}
            </p>
          ) : (
            <p className="text-sm leading-[1.6] text-[#b3b1bc]">좋아요나 평점을 남기면 취향을 한 문장으로 알려 드릴게요.</p>
          )}
          {keywords.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {keywords.map((k) => (
                <li key={k} className="rounded-full bg-[rgba(167,139,250,0.08)] px-2.5 py-[5px] text-xs text-[#b99aff]">
                  {k}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="h-px bg-white/[0.08]" />

        {taste.genres.length > 0 ? (
          <ul className="flex flex-col gap-3" aria-label="장르 비율">
            {taste.genres.map((g) => (
              <li key={g.name} className="flex items-center gap-3">
                <span className="w-[90px] shrink-0 truncate text-xs text-[#b3b1bc]">{g.name}</span>
                <span className="h-[5px] flex-1 overflow-hidden rounded-[3px] bg-[#1b1b20]">
                  <span className="block h-full rounded-[3px] bg-[#b99aff]" style={{ width: `${g.percent}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-[#777580]">{g.percent}%</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-[#777580]">장르 비율은 좋아요·평점을 남기면 보여 드려요.</p>
        )}

        <div className="flex flex-col gap-[5px]">
          <p className="text-[11px] text-[#777580]">주로 찾는 시청 상황</p>
          <p className="text-[13px] text-[#b3b1bc]">{taste.main_situation_label ?? "맞춤 추천에서 상황을 골라 작품을 보면 알려 드려요"}</p>
        </div>
      </div>
      <p className="-mt-2 text-[11px] text-[#777580]">{BASIS_NOTE[taste.basis]}</p>
    </Section>
  );
}

/* ----------------------------------------------------------------------------
 * ③ 최근 남긴 평점 (FR4 · Figma "My rating activity") — 5-1 나의 평점 최근 3개, 수정·삭제는 [평점 전체보기]에서
 * -------------------------------------------------------------------------- */

function RecentRatings({ ratings }: { ratings: MyRating[] }) {
  return (
    <Section>
      <SectionHeading title="최근 남긴 평점" description="내가 본 이야기, 내가 느낀 만큼" link={{ href: PROFILE_LINKS.ratings, label: "평점 전체보기" }} />
      {ratings.length === 0 ? (
        <EmptyBox
          title="아직 남긴 평점이 없어요"
          description="본 작품에 별점을 남기면 여기에 모여요."
          action={{ href: "/ranking", label: "작품 둘러보기" }}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {ratings.map((r) => r.movie && <RatingRow key={r.content_id} rating={r} movie={r.movie} />)}
        </ul>
      )}
    </Section>
  );
}

function RatingRow({ rating, movie }: { rating: MyRating; movie: Movie }) {
  const [broken, setBroken] = useState(false);
  return (
    <li>
      <button
        type="button"
        onClick={() => openContentDetail(movie, `${CONTEXT} · 최근 남긴 평점`)}
        className="flex w-full items-center gap-4 rounded-lg border border-white/[0.08] bg-[#141416] px-5 py-4 text-left transition hover:border-white/20"
      >
        <span className="flex h-[72px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded bg-gradient-to-r from-[#5944cb] to-[#221b34]">
          {movie.poster_url && !broken ? (
            <img src={movie.poster_url} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />
          ) : (
            <Film className="size-[22px] text-white/80" aria-hidden />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="flex min-w-0 items-center gap-3">
              <span className="truncate text-sm font-bold text-white">{movie.title}</span>
              <span className="shrink-0 text-[11px] text-[#777580]">{metaOf(movie)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <StarRating value={rating.score} size={13} />
              <span className="text-[13px] font-bold tabular-nums text-white">{rating.score.toFixed(1)}</span>
            </span>
          </span>
          {rating.comment && <span className="truncate text-[13px] text-[#b3b1bc]">{rating.comment}</span>}
          <span className="text-[10px] text-[#777580]">{formatRatedDay(rating.updated_at)} 평가함</span>
        </span>
      </button>
    </li>
  );
}

/* ----------------------------------------------------------------------------
 * ④ 내 평점, 또래와 비교하면? (FR5 또래 비교 + FR6 세대별 평점 미리보기 · Figma "Generation comparison")
 *    연령대 "응답 안 함"이면 영역을 숨김 (PRD 5번)
 * -------------------------------------------------------------------------- */

function GenerationComparison({ peer, preview }: { peer: ProfilePeer | null; preview: ProfileSummary["generation_preview"] }) {
  if (!peer) return null;
  const myAge = peer.age_group as AgeGroup;
  const diff = peer.difference;
  const diffText =
    diff == null ? null : diff === 0 ? "평균과 같아요" : `${Math.abs(diff).toFixed(1)}점 ${diff > 0 ? "높아요" : "낮아요"}`;

  return (
    <Section>
      <SectionHeading title="내 평점, 또래와 비교하면?" />
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        {preview && <GenerationCard movie={preview.movie} myAge={myAge} />}

        <div className="flex min-w-0 flex-1 flex-col gap-[18px] sm:pt-4">
          <p className="text-[11px] text-[#777580]">{preview ? "나의 평점" : "나의 평균 평점"}</p>
          <p className="text-[28px] font-bold leading-none text-white">
            <span className="text-[#facc15]">★ </span>
            {(preview ? preview.my_score : (peer.my_average ?? 0)).toFixed(1)}
          </p>
          <div className="h-px bg-white/[0.08]" />
          {diffText ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-bold leading-[1.6] text-[#b99aff]">
                {peer.age_group_label} 평균보다
                <br />
                {diffText}
              </p>
              <p className="text-[11px] text-[#777580]">내가 평가한 {peer.compared_count}편을 같은 작품의 {peer.age_group_label} 평점과 비교했어요</p>
            </div>
          ) : (
            <p className="text-sm font-bold leading-[1.6] text-[#b99aff]">
              아직 {peer.age_group_label} 평점과
              <br />
              비교할 작품이 없어요
            </p>
          )}
          <p className="break-keep text-xs leading-[1.7] text-[#b3b1bc]">
            같은 작품도 다른 감상.
            <br />
            내 취향과 세대별 평점을 함께 살펴보세요.
          </p>
          <Link href="/generation" className="flex items-center gap-[3px] text-[11px] text-[#b3b1bc] transition hover:text-white">
            세대별 평점 더 보기
            <ChevronRight className="size-3" aria-hidden />
          </Link>
        </div>
      </div>
    </Section>
  );
}

/** FR6 세대별 평점 카드 (Figma "Generation rating card" — 홈 세대별 교차 평점 카드의 유리판이 늘 보이는 모양) */
function GenerationCard({ movie, myAge }: { movie: Movie; myAge: AgeGroup }) {
  const [broken, setBroken] = useState(false);
  const rows = AGE_GROUPS.map((age) => ({ age, average: getAgeAverage(movie, age) }));
  const rated = rows.filter((r) => r.average > 0);
  const top = rated.reduce<(typeof rows)[number] | null>((a, b) => (!a || b.average > a.average ? b : a), null);
  const allSame = rated.length > 1 && rated.every((r) => r.average === rated[0].average);
  const platform = movie.platforms[0]?.code;

  return (
    <button
      type="button"
      onClick={() => openContentDetail(movie, `${CONTEXT} · 세대별 평점`)}
      className="group/card flex w-[200px] shrink-0 flex-col gap-2.5 text-left outline-none"
    >
      <span className="relative block h-[300px] w-[200px] overflow-hidden rounded-lg border border-white/30 bg-gradient-to-br from-[#5944cb] to-[#1c1917] shadow-[0_8px_20px_rgba(0,0,0,0.5)] transition group-hover/card:border-white/50 group-focus-visible/card:ring-2 group-focus-visible/card:ring-fuchsia-400">
        {movie.poster_url && !broken && (
          <img src={movie.poster_url} alt={`${movie.title} 포스터`} loading="lazy" onError={() => setBroken(true)} className="absolute inset-0 h-full w-full object-cover" />
        )}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-black/10 to-black/60" />
        {platform && (
          <span className="absolute left-[7px] top-[7px]">
            <PlatformBadge code={platform} />
          </span>
        )}
        <span className="absolute bottom-[10px] left-[9px] flex w-[180px] flex-col gap-2 rounded-xl border border-white/20 bg-[rgba(28,24,27,0.86)] p-3 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur-md">
          <span className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-white/80">세대별 평점</span>
            <span className="text-xs font-bold text-[#fde047]">★ {movie.rating.overall.toFixed(1)}</span>
          </span>
          {rows.map(({ age, average }) => {
            const meta = AGE_GROUP_META[age];
            return (
              <span key={age} className="flex items-center gap-1.5">
                <span className={`w-6 shrink-0 text-[11px] font-bold ${age === myAge ? "text-[#f0abfc]" : "text-white/80"}`}>{meta.label}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-[3px] bg-white/[0.15]">
                  <span className={`block h-full rounded-[3px] ${meta.barClass}`} style={{ width: `${(average / 5) * 100}%` }} />
                </span>
                <span className="w-6 shrink-0 text-right text-xs font-bold tabular-nums text-white">{average > 0 ? average.toFixed(1) : "–"}</span>
              </span>
            );
          })}
          <span className="h-px bg-white/[0.12]" />
          <span className="text-[10px] text-white/70">
            {allSame ? "세대 모두 비슷하게 평가" : top ? `${AGE_GROUP_META[top.age].label}가 가장 높게 평가` : "아직 세대별 평가가 적어요"}
          </span>
        </span>
      </span>
      <span className="flex flex-col gap-1">
        <span className="truncate text-sm font-bold text-white">{movie.title}</span>
        <span className="truncate text-xs text-white/45">{metaOf(movie)}</span>
      </span>
    </button>
  );
}
