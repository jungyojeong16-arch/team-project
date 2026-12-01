"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/* ============================================================================
 * 12/1 예고편 플레이어 (YouTube) — 홈 오늘의 추천(0-4)·작품 상세 팝업(4-1)이 같이 씀
 *
 *  <TrailerPlayer youtubeKey muted onPlaying onEnded onError />
 *   - 예고편만 보여 줌: 재생 막대·건너뛰기·일시정지 없음, 영상을 눌러도 아무 일 없음, 키보드 조작 없음 (12/1 정준교 요청)
 *   - YouTube 가 영상 위에 그리는 제목·채널(위), 로고·"동영상 더보기"(아래), 가운데 ‖ 표시는 끌 수 있는 설정이 없음 (12/1 정준교 요청)
 *     → "시간으로 숨기기": 이 표시는 재생을 시작할 때 몇 초만 보이므로, 재생이 시작되고 REVEAL_MS 뒤에 보이게 함 (그 전엔 대표 이미지)
 *     → 남은 띠 끝부분만 위아래 CROP_PX 씩 상자 밖으로 (처음엔 110px 를 잘라 영상이 많이 잘려서 줄임)
 *     서버에서 실제 YouTube 로 보고 표시가 남으면 두 숫자만 조정
 *   - revealMs(재생 뒤 숨기는 시간)·minHiddenMs(처음 나타난 뒤 최소로 숨기는 시간)를 화면마다 바꿀 수 있음
 *     홈은 미리 불러와 숨긴 채 재생 → 2초에 보이기 (12/1 정준교 — 머문 뒤 불러오면 4~5초 걸려서)
 *   - onVisible: 영상이 실제로 보이기 시작할 때 (소리 버튼을 이때 보여 주기)
 *   - 끝나면 onEnded, 재생할 수 없는 영상(퍼가기 금지·삭제)이면 onError → 부모가 다음 후보나 대표 이미지로
 *   - 소리: muted 를 바꾸면 그대로 켜고 끔. 소리 끔으로 바꿀 때는 재생도 다시 시도(소리 있는 자동 재생이 막혔을 때)
 *   - YouTube 스크립트를 따로 불러오지 않고 postMessage 로 명령·상태를 주고받음
 * ========================================================================== */

const YT_ORIGINS = ["https://www.youtube-nocookie.com", "https://www.youtube.com"];
/** 위아래로 상자 밖에 숨길 높이(px). 영상 가장자리가 덜 잘리게 조금만 (예전 110) */
const CROP_PX = 30;
/** 재생이 시작되고 이만큼 뒤에 보이기 — 시작할 때 뜨는 YouTube 제목·로고·‖ 표시가 사라진 뒤 */
const REVEAL_MS = 3000;

type Props = {
  youtubeKey: string;
  title: string;
  muted: boolean;
  /** 재생이 시작되고 이만큼 뒤에 보이기 (기본 REVEAL_MS) */
  revealMs?: number;
  /** 이 부품이 나타나고 적어도 이만큼은 숨겨 두기 (기본 0) */
  minHiddenMs?: number;
  onPlaying?: () => void;
  onVisible?: () => void;
  onEnded?: () => void;
  onError?: () => void;
  className?: string;
};

export function TrailerPlayer({
  youtubeKey,
  title,
  muted,
  revealMs = REVEAL_MS,
  minHiddenMs = 0,
  onPlaying,
  onVisible,
  onEnded,
  onError,
  className = "",
}: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [visible, setVisible] = useState(false);
  const callbacks = useRef({ onPlaying, onVisible, onEnded, onError, revealMs, minHiddenMs });
  callbacks.current = { onPlaying, onVisible, onEnded, onError, revealMs, minHiddenMs };
  const mountedAt = useRef(0);
  // 처음 주소의 mute= 값 (바뀌어도 주소는 그대로 두고 명령으로 바꿈 — 주소가 바뀌면 처음부터 다시 재생됨)
  const [initialMuted] = useState(muted);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback((func: string) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  }, []);

  useEffect(() => {
    send(muted ? "mute" : "unMute");
    if (muted) send("playVideo"); // 소리 있는 자동 재생이 막혀 멈춰 있던 경우
  }, [muted, send]);

  useEffect(() => {
    mountedAt.current = Date.now();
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
        if (!revealTimer.current) {
          const { revealMs: after, minHiddenMs: atLeast } = callbacks.current;
          const delay = Math.max(after, atLeast - (Date.now() - mountedAt.current));
          revealTimer.current = setTimeout(() => {
            setVisible(true);
            callbacks.current.onVisible?.();
          }, delay);
        }
        callbacks.current.onPlaying?.();
      } else if (state === 0) {
        callbacks.current.onEnded?.();
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (revealTimer.current) clearTimeout(revealTimer.current);
    };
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
    // 감싼 상자 크기(cqw·cqh) 기준으로 16:9 영상을 꽉 채우고, 위아래 CROP_PX 만큼 더 크게 → YouTube 띠가 상자 밖으로
    <div
      className={`pointer-events-none overflow-hidden transition-opacity duration-700 [container-type:size] ${visible ? "opacity-100" : "opacity-0"} ${className}`}
    >
      <iframe
        ref={frame}
        title={`${title} 예고편`}
        tabIndex={-1}
        src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?${params}`}
        allow="autoplay; encrypted-media"
        // 상태를 받으려면 불러온 뒤 "듣고 있어요" 를 한 번 보내야 함
        onLoad={() => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: youtubeKey }), "*")}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-0"
        style={{
          height: `calc(max(100cqh, 56.25cqw) + ${CROP_PX * 2}px)`,
          width: `calc((max(100cqh, 56.25cqw) + ${CROP_PX * 2}px) * 16 / 9)`,
        }}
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
