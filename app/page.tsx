"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchHomeFeed, getAgeAverage, type HomeFeed, type Movie } from "./_lib/viewfit";
import { useAccount } from "./_lib/use-account";
import { StartScreen } from "./_components/start-screen";
import { SiteShell } from "./_components/site-shell";
import { ErrorState, LoadingCards } from "./_components/status-view";
import { SurveyPrompt, TodayPick } from "./_components/home/today-pick";
import { CrossAgePicks, PeerPicks, RankingTop10, RecommendRow } from "./_components/home/home-rows";
import { FeedbackModal } from "./_components/feedback-modal";
import { InterestModal } from "./_components/interest-modal";

/* ============================================================================
 * 0-4 홈 화면 (Figma Home Feed 9:5) — 로그인 안 했으면 1-2 웹 시작 화면(Figma 179:1801)
 * 화면 순서: ① 오늘의 추천 → ② 맞춤 추천작품 → ③ 통합 랭킹 TOP 10 → ④ 세대별 교차 평점 → ⑤ 또래 추천
 * 홈 위 팝업: 7-2 재방문 추천 피드백 (app/_components/feedback-modal.tsx — 물어볼 추천이 있을 때만)
 * 영역별 부품: app/_components/home/ , 데이터: GET /api/v1/home/feed/ (실패하면 오류 안내 + [다시 시도])
 * 설문을 안 한 회원: 오늘의 추천 자리에 설문 안내 SurveyPrompt (PRD 0-4 5번)
 * ========================================================================== */

function useHomeFeed() {
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    fetchHomeFeed(controller.signal)
      .then((data) => !controller.signal.aborted && setFeed(data))
      .catch((e: unknown) => !controller.signal.aborted && setError(e instanceof Error ? e.message : "알 수 없는 오류가 발생했어요."));
    return () => controller.abort();
  }, [reloadKey]);

  return { feed, error, retry: useCallback(() => setReloadKey((k) => k + 1), []) };
}

function HomeSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-[720px] w-full bg-gradient-to-b from-white/[0.06] to-[#0a0a0a]" />
      <div className="px-4 pt-2 md:px-12">
        <LoadingCards rows={2} count={8} />
      </div>
    </div>
  );
}

export default function HomePage() {
  const { account, ready } = useAccount();
  if (!ready) return <div className="min-h-screen bg-[#0a0a0a]" />;
  if (!account) return <StartScreen />;
  return <HomeFeedView surveyDone={account.survey_completed} />;
}

/** surveyDone: 취향 설문을 마쳤는지 — 안 했으면 오늘의 추천 자리에 설문 안내 (PRD 0-4 5번) */
function HomeFeedView({ surveyDone }: { surveyDone: boolean }) {
  const { feed, error, retry } = useHomeFeed();

  // 또래가 극찬한 작품: 서버의 peer_picks(6-2 세대별 랭킹 내 연령대 1~10위, 12/1).
  // 백엔드 없이 샘플 데이터로 볼 때만 랭킹 + 교차 평점 작품을 내 연령대 평균으로 정렬해서 대신 씀
  const peerPicks = useMemo<Movie[]>(() => {
    if (!feed) return [];
    if (feed.peer_picks) return feed.peer_picks;
    const age = feed.user.age_group;
    if (!age) return [];
    const unique = new Map<number, Movie>();
    [...feed.rankings.map((r) => r.movie), ...feed.cross_age_picks].forEach((m) => unique.set(m.id, m));
    return [...unique.values()].sort((a, b) => getAgeAverage(b, age) - getAgeAverage(a, age)).slice(0, 10);
  }, [feed]);

  return (
    <SiteShell variant="home" underHeader>
      {error ? (
        <div className="pt-16">
          <ErrorState message={error} onRetry={retry} />
        </div>
      ) : !feed ? (
        <HomeSkeleton />
      ) : (
        <>
          {!surveyDone ? (
            <SurveyPrompt user={feed.user} tpo={feed.tpo} />
          ) : (
            feed.hero && <TodayPick hero={feed.hero} user={feed.user} tpo={feed.tpo} />
          )}
          {/* Figma "Content Rows": 위 8 · 아래 72 · 줄 사이 48 (맞춤 추천작품과 랭킹 TOP 10 은 한 묶음, 사이 20) */}
          <div className="flex flex-col gap-12 pb-[72px] pt-2">
            <div className="flex flex-col gap-5">
              <RecommendRow nickname={feed.user.nickname} movies={feed.recommendations ?? []} />
              <RankingTop10 items={feed.rankings} />
            </div>
            {/* 평가가 부족하거나 연령대를 모르면 그 줄은 숨김 (PRD 0-4 5번) */}
            {feed.cross_age_picks.length > 0 && <CrossAgePicks movies={feed.cross_age_picks} myAge={feed.user.age_group} />}
            {feed.user.age_group && peerPicks.length > 0 && (
              <PeerPicks nickname={feed.user.nickname} myAge={feed.user.age_group} movies={peerPicks} />
            )}
          </div>
          {/* 7-2 재방문 추천 피드백 — 홈을 다 불러온 뒤 확인 */}
          <FeedbackModal />
          {/* 8-2 최근 관심사 반영 — 7-2 를 띄울 차례가 아닐 때만, 반영하면 홈을 다시 불러와 오늘의 추천이 바뀜 */}
          {surveyDone && <InterestModal onApplied={retry} />}
        </>
      )}
    </SiteShell>
  );
}
