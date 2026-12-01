"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/* ============================================================================
 * 12/1 예고편 플레이어 (YouTube) — 홈 오늘의 추천(0-4)·작품 상세 팝업(4-1)이 같이 씀
 *
 *  <TrailerPlayer youtubeKey muted onPlaying onEnded onError />
 *   - 예고편만 보여 줌: 재생 막대·건너뛰기·일시정지 없음, 영상을 눌러도 아무 일 없음, 키보드 조작 없음 (12/1 정준교 요청)
 *   - 재생이 시작되기 전에는 보이지 않음(opacity 0) → 뒤의 대표 이미지가 보이다가 자연스럽게 바뀜
 *   - 끝나면 onEnded, 재생할 수 없는 영상(퍼가기 금지·삭제)이면 onError → 부모가 다음 후보나 대표 이미지로
 *   - 소리: muted 를 바꾸면 그대로 켜고 끔. 소리 끔으로 바꿀 때는 재생도 다시 시도(소리 있는 자동 재생이 막혔을 때)
 *   - YouTube 스크립트를 따로 불러오지 않고 postMessage 로 명령·상태를 주고받음
 * ========================================================================== */

const YT_ORIGINS = ["https://www.youtube-nocookie.com", "https://www.youtube.com"];

type Props = {
  youtubeKey: string;
  title: string;
  muted: boolean;
  /** 홈 배경처럼 상자를 꽉 채울 때(cover) — 영상 가장자리가 조금 잘리더라도 빈 곳이 없게 */
  cover?: boolean;
  onPlaying?: () => void;
  onEnded?: () => void;
  onError?: () => void;
  className?: string;
};

export function TrailerPlayer({ youtubeKey, title, muted, cover = false, onPlaying, onEnded, onError, className = "" }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [visible, setVisible] = useState(false);
  const callbacks = useRef({ onPlaying, onEnded, onError });
  callbacks.current = { onPlaying, onEnded, onError };
  // 처음 주소의 mute= 값 (바뀌어도 주소는 그대로 두고 명령으로 바꿈 — 주소가 바뀌면 처음부터 다시 재생됨)
  const [initialMuted] = useState(muted);

  const send = useCallback((func: string) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  }, []);

  useEffect(() => {
    send(muted ? "mute" : "unMute");
    if (muted) send("playVideo"); // 소리 있는 자동 재생이 막혀 멈춰 있던 경우
  }, [muted, send]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!YT_ORIGINS.includes(e.origin) || e.source !== frame.current?.contentWindow) return;
      let data: { event?: string; info?: unknown };
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (data.event === "onError") {
        callbacks.current.onError?.();
        return;
      }
      const state =
        data.event === "onStateChange"
          ? (data.info as number)
          : data.event === "infoDelivery" && typeof data.info === "object" && data.info
            ? (data.info as { playerState?: number }).playerState
            : undefined;
      if (state === 1) {
        setVisible(true);
        callbacks.current.onPlaying?.();
      } else if (state === 0) {
        callbacks.current.onEnded?.();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const params = new URLSearchParams({
    autoplay: "1",
    mute: initialMuted ? "1" : "0",
    controls: "0", // 재생 막대·건너뛰기 없음
    disablekb: "1", // 키보드로 앞뒤 이동 없음
    fs: "0",
    playsinline: "1",
    rel: "0",
    iv_load_policy: "3",
    enablejsapi: "1",
    origin: typeof window === "undefined" ? "" : window.location.origin,
  });

  return (
    // cover: 감싼 상자 크기(cqw·cqh) 기준으로 16:9 영상을 꽉 채움 — 홈 오늘의 추천은 높이 720px 라 화면 높이(vh) 기준이면 어긋남
    <div
      className={`pointer-events-none overflow-hidden transition-opacity duration-700 ${cover ? "[container-type:size]" : ""} ${visible ? "opacity-100" : "opacity-0"} ${className}`}
    >
      <iframe
        ref={frame}
        title={`${title} 예고편`}
        tabIndex={-1}
        src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?${params}`}
        allow="autoplay; encrypted-media"
        // 상태를 받으려면 불러온 뒤 "듣고 있어요" 를 한 번 보내야 함
        onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: youtubeKey }), "*")}
        className={
          cover
            ? "absolute left-1/2 top-1/2 h-[max(100cqh,56.25cqw)] w-[max(100cqw,177.78cqh)] -translate-x-1/2 -translate-y-1/2 border-0"
            : "absolute inset-0 h-full w-full border-0"
        }
      />
    </div>
  );
}

/** 소리 켜기/끄기 동그란 버튼 (넷플릭스처럼 오른쪽 아래) */
export function MuteToggle({ muted, onToggle, className = "" }: { muted: boolean; onToggle: () => void; className?: string }) {
  const Icon = muted ? VolumeX : Volume2;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={muted ? "예고편 소리 켜기" : "예고편 소리 끄기"}
      className={`flex size-11 items-center justify-center rounded-full border border-white/60 bg-black/30 text-white backdrop-blur-sm transition hover:border-white hover:bg-black/50 ${className}`}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
