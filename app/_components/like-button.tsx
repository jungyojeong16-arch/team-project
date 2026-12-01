"use client";

import { Heart } from "lucide-react";
import type { KeyboardEvent, MouseEvent } from "react";
import { useLiked } from "../_lib/likes";
import { authHeader } from "../_lib/viewfit";
import { openLoginModal } from "./login-modal";

/* ============================================================================
 * 5-2 FR1 하트 버튼 (담당: 정준교) — 홈·랭킹 카드(PosterCard topRight)·작품 상세 팝업
 *  <LikeButton contentId title />                  카드용 동그란 하트
 *  <LikeButton contentId title variant="pill" />   상세 팝업용 "좋아요" 버튼
 * - 누르는 즉시 바뀌고, 저장이 실패하면 되돌린 뒤 안내 (PRD 5번)
 * - 로그인 안 했으면 로그인 창 (1-2)
 * - 카드 전체가 <button> 이라 안에 <button> 을 넣을 수 없어서 role="button" 인 span 으로 만듦 (키보드 Enter·Space 동작)
 * ========================================================================== */

export function LikeButton({ contentId, title, variant = "card" }: { contentId: number; title: string; variant?: "card" | "pill" }) {
  const { liked, toggle } = useLiked(contentId);

  const press = (e: MouseEvent | KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation(); // 카드를 눌렀을 때 열리는 상세 팝업은 열지 않음
    if (!authHeader().Authorization) {
      openLoginModal();
      return;
    }
    toggle().catch((err: unknown) => window.alert(err instanceof Error ? err.message : "좋아요를 저장하지 못했어요."));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") press(e);
  };
  const label = liked ? `${title} 좋아요 해제` : `${title} 좋아요`;

  if (variant === "pill") {
    return (
      <span
        role="button"
        tabIndex={0}
        aria-pressed={liked}
        aria-label={label}
        onClick={press}
        onKeyDown={onKeyDown}
        className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-4 text-[13px] font-bold transition select-none ${
          liked ? "border-[#f0abfc]/60 bg-[rgba(240,171,252,0.12)] text-[#f0abfc]" : "border-white/15 bg-white/[0.04] text-white hover:border-white/30"
        }`}
      >
        <Heart className={`size-4 ${liked ? "fill-[#f0abfc] text-[#f0abfc]" : ""}`} aria-hidden />
        {liked ? "좋아요 표시됨" : "좋아요"}
      </span>
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={liked}
      aria-label={label}
      title={liked ? "좋아요 해제" : "좋아요"}
      onClick={press}
      onKeyDown={onKeyDown}
      className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/45 backdrop-blur-sm transition hover:bg-black/70"
    >
      <Heart className={`size-4 transition ${liked ? "scale-110 fill-[#f0abfc] text-[#f0abfc]" : "text-white"}`} aria-hidden />
    </span>
  );
}
