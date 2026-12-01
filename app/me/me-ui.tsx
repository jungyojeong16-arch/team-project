"use client";

import { ChevronDown } from "lucide-react";

/* ============================================================================
 * 마이페이지 화면들이 같이 쓰는 필터 모양 (Figma 나의 평점 220:2672 · 좋아요 표시한 작품 220:2521 의 "Filter control")
 * 5-1 나의 평점에서 만든 것을 5-2 좋아요 화면도 쓰게 옮김 (12/1)
 * ========================================================================== */

export const CONTROL = "flex h-9 items-center rounded-md border px-3.5 text-[13px] transition";
export const CONTROL_OFF = "border-white/[0.08] bg-[#141416] text-[#b3b1bc] hover:border-white/20";
export const CONTROL_ON = "border-[rgba(185,154,255,0.4)] bg-[rgba(167,139,250,0.08)] font-medium text-[#b99aff]";

/** 드롭다운 (Figma "Filter control" + chevron-down) — 모양만 Figma, 동작은 브라우저 기본 선택 상자 */
export function SelectControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <label className={`${CONTROL} ${CONTROL_OFF} relative gap-2 pr-9 focus-within:border-white/30`}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="cursor-pointer appearance-none bg-transparent text-[13px] text-[#b3b1bc] outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#141416] text-white">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 size-3.5 text-[#b3b1bc]" aria-hidden />
    </label>
  );
}
