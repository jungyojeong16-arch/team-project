"use client";

import { Check, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { DETAIL_CLOSE_EVENT, openContentDetail } from "../../_components/content-detail-modal";
import { openLoginModal } from "../../_components/login-modal";
import { Pagination } from "../../_components/pagination";
import { PlatformBadge } from "../../_components/platform-badge";
import { ProfileHeader } from "../../_components/profile-header";
import { PageContainer, SiteShell } from "../../_components/site-shell";
import { EmptyState, ErrorState } from "../../_components/status-view";
import { bulkUnlike, fetchMyLikes, type MyLike, type MyLikeList, type MyLikeQuery } from "../../_lib/likes";
import { useAccount } from "../../_lib/use-account";
import { PLATFORM_STYLES, type PlatformCode } from "../../_lib/viewfit";
import { CONTROL, CONTROL_OFF, CONTROL_ON, SelectControl } from "../me-ui";

/* ============================================================================
 * 5-2 좋아요 표시한 작품 (Figma 220:2521) — 담당: 정준교
 *   마이페이지 머리(ProfileHeader) → "좋아요 표시한 작품 N" + [목록 편집] → 전체/시리즈/영화 · 플랫폼 → 포스터 4개 → 페이지 번호
 *   작품을 누르면 상세 팝업 (하트로 해제도 가능), [목록 편집] → 여러 개 골라 한 번에 해제 (FR4)
 * Figma 와 다른 점: '샘플 데이터'·'콘셉트 이미지' 안내는 지움, 정렬은 "최근 좋아요순" 하나뿐이라 고르는 칸 대신 글자로
 * ========================================================================== */

type TypeFilter = NonNullable<MyLikeQuery["type"]>;
type PlatformFilter = "all" | PlatformCode;

const TYPES: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "series", label: "시리즈" },
  { value: "movie", label: "영화" },
];
const PLATFORMS: { value: PlatformFilter; label: string }[] = [
  { value: "all", label: "플랫폼 전체" },
  ...(Object.keys(PLATFORM_STYLES) as PlatformCode[]).map((code) => ({ value: code, label: PLATFORM_STYLES[code].label })),
];

/** 포스터가 없을 때 (Figma Ranking Card 색) */
const FALLBACK = "linear-gradient(124deg, #fda4af 0%, #7c3aed 50%, #1e1b4b 100%)";

function LikedCard({
  item,
  editing,
  selected,
  onSelect,
}: {
  item: MyLike;
  editing: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { movie } = item;
  const primary = movie.platforms[0]?.code;
  return (
    <button
      type="button"
      onClick={editing ? onSelect : () => openContentDetail(movie, "좋아요 표시한 작품")}
      aria-pressed={editing ? selected : undefined}
      aria-label={editing ? `${movie.title} ${selected ? "선택 해제" : "선택"}` : `${movie.title} 상세 보기`}
      className="group flex w-full flex-col gap-3.5 text-left outline-none"
    >
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden rounded-[11px] border shadow-[0_11px_28px_rgba(0,0,0,0.5)] transition group-focus-visible:ring-2 group-focus-visible:ring-[#b99aff] ${
          editing && selected ? "border-[#b99aff] ring-2 ring-[#b99aff]" : "border-white/10 group-hover:border-white/30"
        }`}
      >
        {movie.poster_url ? (
          <img src={movie.poster_url} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 flex items-start justify-center px-4 pt-[15%]" style={{ backgroundImage: FALLBACK }}>
            <span className="text-center text-2xl font-black text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">{movie.title}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-black/10 via-45% to-black/90" />
        {primary && (
          <div className="absolute left-2.5 top-2.5">
            <PlatformBadge code={primary} />
          </div>
        )}
        {editing && (
          <span
            aria-hidden
            className={`absolute right-2.5 top-2.5 flex size-7 items-center justify-center rounded-full border-2 ${
              selected ? "border-[#b99aff] bg-[#b99aff] text-[#181321]" : "border-white/80 bg-black/40"
            }`}
          >
            {selected && <Check className="size-4" strokeWidth={3} />}
          </span>
        )}
      </div>
      <div className="flex w-full flex-col gap-1.5">
        <p className="truncate text-lg font-bold text-white">{movie.title}</p>
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-white/55">
            ★ {movie.rating.total_count ? movie.rating.overall.toFixed(1) : "–"} · {movie.release_year}
          </span>
          <span className="shrink-0 font-bold text-[#b99aff]">좋아요 표시됨</span>
        </div>
      </div>
    </button>
  );
}

export default function MyLikesPage() {
  const { account, ready } = useAccount();
  const [type, setType] = useState<TypeFilter>("all");
  const [platform, setPlatform] = useState<PlatformFilter>("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MyLikeList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!ready || !account) return;
    const controller = new AbortController();
    setError(null);
    fetchMyLikes({ type, platform, page }, controller.signal)
      .then((d) => {
        if (controller.signal.aborted) return;
        setData(d);
        if (d.page !== page) setPage(d.page); // 해제하고 나서 마지막 페이지가 사라진 경우
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof Error ? e.message : "좋아요 표시한 작품을 불러오지 못했어요.");
      });
    return () => controller.abort();
  }, [ready, account, type, platform, page, reload]);

  // 상세 팝업에서 하트를 눌러 해제했을 수 있으니, 팝업이 닫히면 목록을 다시 불러옴
  useEffect(() => {
    const refresh = () => setReload((n) => n + 1);
    window.addEventListener(DETAIL_CLOSE_EVENT, refresh);
    return () => window.removeEventListener(DETAIL_CLOSE_EVENT, refresh);
  }, []);

  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const toggleSelect = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopEditing = () => {
    setEditing(false);
    setSelected(new Set());
  };
  const removeSelected = async () => {
    if (selected.size === 0) return;
    if (!window.confirm(`선택한 ${selected.size}개 작품의 좋아요를 해제할까요?`)) return;
    setRemoving(true);
    try {
      await bulkUnlike([...selected]);
      stopEditing();
      setReload((n) => n + 1);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "좋아요를 해제하지 못했어요.");
    } finally {
      setRemoving(false);
    }
  };

  if (ready && !account) {
    return (
      <SiteShell>
        <PageContainer className="py-24">
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-lg font-bold text-white">로그인하면 좋아요 표시한 작품을 볼 수 있어요</p>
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
  const liked = survey?.liked ?? [];
  const summary = data?.summary ?? null;
  const filtered = type !== "all" || platform !== "all";

  return (
    <SiteShell>
      <PageContainer>
        <ProfileHeader
          nickname={account?.nickname || account?.email || ""}
          badge={badge || undefined}
          line={liked.length ? `좋아하는 장르 · ${liked.slice(0, 4).join(", ")}${liked.length > 4 ? " 외" : ""}` : undefined}
          stats={summary}
          active="likes"
        />

        <section className="flex flex-col gap-6 pb-7 pt-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2">
              <h2 className="flex items-center gap-3 font-bold">
                <span className="text-[28px] tracking-[-0.56px] text-white">좋아요 표시한 작품</span>
                <span className="text-[22px] text-[#b99aff]">{summary?.like_count ?? ""}</span>
              </h2>
              <p className="text-sm text-[#b3b1bc]">보고 싶은 순간을 위해 모아둔 나만의 리스트</p>
            </div>
            {data && data.count > 0 && !editing && (
              <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-[7px] self-start text-[13px] text-[#b3b1bc] transition hover:text-white sm:self-auto">
                <Pencil className="size-[15px]" aria-hidden />
                목록 편집
              </button>
            )}
          </div>

          {editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[rgba(185,154,255,0.25)] bg-[rgba(167,139,250,0.08)] px-4 py-3" role="region" aria-label="목록 편집">
              <p className="text-sm text-white">
                해제할 작품을 고르세요 · <span className="font-bold text-[#b99aff]">{selected.size}개 선택됨</span>
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={stopEditing} className={`${CONTROL} ${CONTROL_OFF}`}>
                  취소
                </button>
                <button
                  type="button"
                  onClick={removeSelected}
                  disabled={selected.size === 0 || removing}
                  className="flex h-9 items-center rounded-md bg-[#b99aff] px-3.5 text-[13px] font-bold text-[#181321] transition hover:bg-[#c9b0ff] disabled:opacity-40"
                >
                  {removing ? "해제하는 중…" : "좋아요 해제"}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="작품 유형·플랫폼">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={type === t.value}
                  onClick={() => filter(setType)(t.value)}
                  className={`${CONTROL} ${type === t.value ? CONTROL_ON : CONTROL_OFF}`}
                >
                  {t.label}
                </button>
              ))}
              <SelectControl label="플랫폼" value={platform} options={PLATFORMS} onChange={filter(setPlatform)} />
            </div>
            <span className={`${CONTROL} ${CONTROL_OFF} pointer-events-none`}>최근 좋아요순</span>
          </div>

          {error ? (
            <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
          ) : !data ? (
            <div className="grid animate-pulse grid-cols-2 gap-8 md:grid-cols-4" role="status" aria-label="불러오는 중">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-[2/3] rounded-[11px] bg-white/[0.05]" />
              ))}
            </div>
          ) : data.count === 0 ? (
            filtered ? (
              <EmptyState title="조건에 맞는 작품이 없어요" description="다른 유형이나 플랫폼을 골라 보세요." />
            ) : (
              <EmptyState
                title="아직 좋아요 표시한 작품이 없어요"
                description="작품 카드나 상세 정보의 하트를 눌러 보고 싶은 작품을 모아 보세요."
                action={{ label: "통합 랭킹 보러 가기", href: "/ranking" }}
              />
            )
          ) : (
            <>
              <div className="mx-auto grid w-full max-w-[1160px] grid-cols-2 gap-x-5 gap-y-8 pt-2 md:grid-cols-4 md:gap-x-8">
                {data.results.map((item) => (
                  <LikedCard
                    key={item.content_id}
                    item={item}
                    editing={editing}
                    selected={selected.has(item.content_id)}
                    onSelect={() => toggleSelect(item.content_id)}
                  />
                ))}
              </div>
              <div className="pb-3 pt-7">
                <Pagination
                  page={data.page}
                  pageSize={data.page_size}
                  total={data.count}
                  onChange={setPage}
                  activeClassName="bg-[#b99aff] font-bold text-[#181321]"
                />
              </div>
            </>
          )}
        </section>
      </PageContainer>
    </SiteShell>
  );
}
