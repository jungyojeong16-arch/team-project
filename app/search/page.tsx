"use client";
/* eslint-disable @next/next/no-img-element */

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { openContentDetail } from "../_components/content-detail-modal";
import { LikeButton } from "../_components/like-button";
import { PlatformBadge } from "../_components/platform-badge";
import { PageContainer, SiteShell } from "../_components/site-shell";
import { EmptyState, ErrorState } from "../_components/status-view";
import { fetchContent, searchContents, SEARCH_MIN_LENGTH, type ContentBrief, type ContentType } from "../_lib/viewfit";

/* ============================================================================
 * 4-1 검색 결과 화면 /search?q= (12/1 정준교 요청 — PRD·Figma 밖 추가)
 *   상단 검색창에서 엔터 → 검색어가 제목에 들어간 작품을 한 화면에 모두 (최대 100개, 포스터 격자)
 *   전체·영화·시리즈로 나눠 보기, 작품을 누르면 상세 팝업, 하트로 좋아요(5-2)
 *   결과 없음 문구는 검색창과 같은 "찾는 작품이 아직 없어요" (4-1 FR6)
 * ========================================================================== */

const RESULT_LIMIT = 100;
type TypeFilter = "all" | ContentType;
const TYPES: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "movie", label: "영화" },
  { value: "series", label: "시리즈" },
];
const FALLBACK = "linear-gradient(124deg, #38bdf8 0%, #1d4ed8 50%, #0b1020 100%)";

function ResultCard({ item }: { item: ContentBrief }) {
  const [opening, setOpening] = useState(false);
  const open = () => {
    if (opening) return;
    setOpening(true);
    fetchContent(item.id)
      .then((movie) => openContentDetail(movie, "검색 결과"))
      .catch(() => window.alert("작품 정보를 불러오지 못했어요."))
      .finally(() => setOpening(false));
  };
  const primary = item.platforms[0];
  return (
    <button type="button" onClick={open} aria-label={`${item.title} 상세 보기`} className="group flex w-full flex-col gap-2.5 text-left outline-none">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-white/10 shadow-[0_8px_20px_rgba(0,0,0,0.5)] transition group-hover:border-white/30 group-focus-visible:ring-2 group-focus-visible:ring-fuchsia-400">
        {item.poster_url ? (
          <img src={item.poster_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 flex items-start justify-center px-3 pt-[15%]" style={{ backgroundImage: FALLBACK }}>
            <span className="text-center text-lg font-black text-white/90">{item.title}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-black/10 via-45% to-black/80" />
        {primary && (
          <div className="absolute left-2 top-2">
            <PlatformBadge code={primary} />
          </div>
        )}
        <div className="absolute right-2 top-2 z-10">
          <LikeButton contentId={item.id} title={item.title} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate text-sm font-bold text-white">{item.title}</p>
        <p className="text-xs text-white/55">
          {[item.release_year, item.content_type === "series" ? "시리즈" : "영화"].filter(Boolean).join(" · ")}
        </p>
      </div>
    </button>
  );
}

function SearchResultsPage() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const [results, setResults] = useState<ContentBrief[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<TypeFilter>("all");
  const [reload, setReload] = useState(0);
  const tooShort = q.length < SEARCH_MIN_LENGTH;

  useEffect(() => {
    setType("all");
    setResults(null);
    setError(null);
    if (tooShort) return;
    const controller = new AbortController();
    searchContents(q, controller.signal, RESULT_LIMIT)
      .then(setResults)
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : "작품을 찾지 못했어요.");
      });
    return () => controller.abort();
  }, [q, tooShort, reload]);

  const count = (t: TypeFilter) => (results ?? []).filter((r) => t === "all" || r.content_type === t).length;
  const shown = (results ?? []).filter((r) => type === "all" || r.content_type === type);

  return (
    <PageContainer className="flex flex-col gap-6 pb-20 pt-10">
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-bold text-[#f0abfc]">검색 결과</p>
        <h1 className="text-2xl font-bold text-white md:text-[28px]">
          {tooShort ? "작품 검색" : <>‘{q}’ 검색 결과{results && <span className="ml-2 text-lg font-medium text-white/50">{results.length}개</span>}</>}
        </h1>
      </div>

      {tooShort ? (
        <EmptyState title="두 글자 이상 입력해 주세요" description="위 검색창에 작품 제목을 넣고 엔터를 누르면 여기에 모두 보여요." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
      ) : !results ? (
        <div className="grid animate-pulse grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" role="status" aria-label="불러오는 중">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-lg bg-white/[0.06]" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState title="찾는 작품이 아직 없어요" description="다른 제목이나 더 짧은 검색어로 찾아보세요." action={{ label: "통합 랭킹 보러 가기", href: "/ranking" }} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="작품 유형">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
                className={`flex h-9 items-center gap-1.5 rounded-full border px-4 text-[13px] transition ${
                  type === t.value
                    ? "border-[rgba(240,171,252,0.45)] bg-[rgba(240,171,252,0.1)] font-bold text-[#f0abfc]"
                    : "border-white/[0.1] bg-white/[0.02] text-white/70 hover:border-white/25"
                }`}
              >
                {t.label}
                <span className="text-xs opacity-70">{count(t.value)}</span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <EmptyState title="이 유형에는 찾는 작품이 없어요" description="전체를 눌러 다른 유형의 결과를 보세요." />
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 md:gap-x-6 lg:grid-cols-6">
              {shown.map((item) => (
                <ResultCard key={item.id} item={item} />
              ))}
            </div>
          )}
          {results.length >= RESULT_LIMIT && <p className="text-center text-xs text-white/45">결과가 많아 {RESULT_LIMIT}개까지만 보여요. 검색어를 더 길게 넣어 보세요.</p>}
        </>
      )}
    </PageContainer>
  );
}

export default function SearchPage() {
  return (
    <SiteShell>
      <Suspense fallback={null}>
        <SearchResultsPage />
      </Suspense>
    </SiteShell>
  );
}
