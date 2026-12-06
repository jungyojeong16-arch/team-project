"use client";

import { ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { fetchPendingFeedback, isFeedbackPostponed } from "../_lib/feedback";
import {
  applyInterest,
  fetchInterestCheck,
  isInterestAskedToday,
  markInterestAskedToday,
  type InterestCheck,
} from "../_lib/interest";
import type { Movie } from "../_lib/viewfit";
import { Modal } from "./modal";
import { PlatformBadge } from "./platform-badge";

/* ============================================================================
 * 8-2 최근 관심사 반영 확인 팝업 (Figma 224:5091) — 담당 정재준 · 12/1 홍준화가 이어서 함
 * 홈에서 GET interest-check 가 should_ask 면 띄움 (조건: 마지막 추천 묶음 뒤 새 관심 작품 3개 이상 · backend/core/recommend.py)
 * - 같은 방문에 팝업 1개: 7-2 재방문 피드백을 띄울 차례면 이건 안 띄움
 * - [반영해서 추천 바꾸기] → POST interest-apply → 홈을 다시 불러와 오늘의 추천이 바뀜
 * - [지금 추천 유지]·닫기·Esc·바깥 클릭 → 오늘은 다시 묻지 않음 (브라우저에 날짜만 저장, 서버엔 아무것도 저장 안 함)
 * Figma 와 다른 점: PRD FR1 "최근 관심 작품 1개(포스터·정보·OTT)"를 보여 주려고 작품 줄을 넣음,
 *   닫기는 공용 Modal 의 ✕ 버튼(7-2 팝업과 같음)
 * ========================================================================== */

export function InterestModal({ onApplied }: { onApplied: () => void }) {
  const [check, setCheck] = useState<InterestCheck | null>(null);

  useEffect(() => {
    if (isInterestAskedToday()) return;
    const controller = new AbortController();
    (async () => {
      if (!isFeedbackPostponed()) {
        const pending = await fetchPendingFeedback(controller.signal).catch(() => null);
        if (pending) return; // 7-2 팝업이 먼저 (PRD 8-2 '팝업을 띄우는 조건')
      }
      const result = await fetchInterestCheck(controller.signal).catch(() => null);
      if (!controller.signal.aborted && result?.should_ask) setCheck(result);
    })();
    return () => controller.abort();
  }, []);

  if (!check) return null;
  const close = () => {
    markInterestAskedToday();
    setCheck(null);
  };
  return (
    <InterestDialog
      check={check}
      onKeep={close}
      onApplied={() => {
        close();
        onApplied();
      }}
    />
  );
}

function InterestDialog({ check, onKeep, onApplied }: { check: InterestCheck; onKeep: () => void; onApplied: () => void }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();

  const apply = async () => {
    setSending(true);
    setError(null);
    try {
      await applyInterest();
      onApplied();
    } catch (e) {
      setError(e instanceof Error ? e.message : "추천을 바꾸지 못했어요.");
      setSending(false);
    }
  };

  return (
    <Modal
      open
      onClose={onKeep}
      labelledBy={titleId}
      panelClassName="bg-[#17171d]"
      backdropClassName="bg-black/65"
      frameClassName="rounded-[20px] border-white/[0.14] p-6 md:p-8"
      eyebrow={
        <span className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[rgba(167,139,250,0.08)]">
            <Sparkles className="size-[18px] text-[#b99aff]" strokeWidth={1.7} aria-hidden />
          </span>
          <span className="text-[13px] font-medium text-[#b99aff]">나의 맞춤 추천</span>
        </span>
      }
    >
      {/* Figma 224:5225 — 머리줄 아래 24 · 구역 사이 24 */}
      <div className="flex flex-col gap-6 pt-2.5">
        <div className="flex flex-col gap-3">
          <h2 id={titleId} className="text-[26px] font-bold leading-[1.4] tracking-[-0.84px] text-[#f5f5f8] md:text-[28px]">
            최근 관심사를
            <br />
            맞춤 추천에 반영할까요?
          </h2>
          <p className="break-keep text-sm leading-[1.7] text-[#b3b1bc]">
            동의하시면 최근 보거나 찾아본 작품의 관심사를
            <br className="hidden sm:block" /> 다음 맞춤 추천에 함께 반영할게요.
          </p>
        </div>

        {check.sample_content && <WorkLine movie={check.sample_content} count={check.new_activity_count} />}

        <div className="flex items-center gap-2.5 rounded-[10px] bg-[rgba(167,139,250,0.05)] p-4">
          <ShieldCheck className="size-[18px] shrink-0 text-[#b99aff]" strokeWidth={1.7} aria-hidden />
          <p className="text-[13px] leading-[1.6] text-[#b3b1bc]">기존 선호·비선호 설정은 그대로 유지돼요.</p>
        </div>

        <div className="flex flex-col gap-3">
          {error && (
            <p role="alert" className="text-center text-xs text-rose-300">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={apply}
            disabled={sending}
            className="flex h-[50px] w-full items-center justify-center rounded-[10px] bg-[#b99aff] text-[15px] font-bold text-[#181321] transition hover:bg-[#c9b0ff] disabled:cursor-wait disabled:opacity-70"
          >
            {sending ? "추천을 바꾸는 중…" : "반영해서 추천 바꾸기"}
          </button>
          <button
            type="button"
            onClick={onKeep}
            disabled={sending}
            className="flex h-[46px] w-full items-center justify-center rounded-[10px] border border-white/[0.14] text-sm font-medium text-[#f5f5f8] transition hover:bg-white/[0.04] disabled:opacity-60"
          >
            지금 추천 유지
          </button>
          <p className="text-center text-xs leading-[1.6] text-[#a5a5b5]">동의하기 전에는 추천을 변경하지 않아요.</p>
        </div>
      </div>
    </Modal>
  );
}

/** 최근 관심 작품 1개 (Figma 에는 없지만 PRD FR1 "최근 관심 작품 1개(포스터·정보·OTT)") */
function WorkLine({ movie, count }: { movie: Movie; count: number }) {
  const meta = [movie.content_type === "series" ? "시리즈" : "영화", movie.release_year || null, movie.genres[0]?.name]
    .filter(Boolean)
    .join(" · ");
  const platform = movie.platforms[0]?.code;
  return (
    <div className="flex items-center gap-3 rounded-[10px] border border-white/[0.12] bg-[#101014] p-3">
      {movie.poster_url ? (
        <img src={movie.poster_url} alt="" className="h-[60px] w-10 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="h-[60px] w-10 shrink-0 rounded-md bg-white/10" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-[#a5a5b5]">최근 관심 작품{count > 1 ? ` 외 ${count - 1}편` : ""}</p>
        <p className="mt-0.5 truncate text-[15px] font-bold text-[#f5f5f8]">{movie.title}</p>
        <p className="mt-1 flex items-center gap-2 text-xs text-[#a5a5b5]">
          {meta}
          {platform && <PlatformBadge code={platform} />}
        </p>
      </div>
    </div>
  );
}
