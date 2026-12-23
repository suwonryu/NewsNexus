import { showNewsLinks } from '../../src/services/newsDiscovery';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import App from '../../src/App';
import { getKoreaIsoDate } from '../../src/lib/koreaDate';
import { getArticlesByDate, getDateTree } from '../../src/services/articleServerApi';
import { getHomeData, getIssues, type HomeIssueCluster } from '../../src/services/home';

export const metadata: Metadata = {
  title: '카카오뱅크 기사 탐색',
  description: '날짜와 관심 주제를 골라 카카오뱅크 관련 뉴스의 흐름과 핵심 내용을 살펴보세요.',
  alternates: {
    canonical: '/explore',
  },
};

interface ExplorePageProps {
  searchParams: Promise<{
    view?: string;
    date?: string;
    relevance?: string;
  }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const selectedDate = isIsoDate(params.date) ? params.date : getKoreaIsoDate();
  const relevance = params.relevance === 'INDUSTRY' ? 'INDUSTRY' : 'DIRECT';

  if (params.view !== 'articles') {
    const clusters = loadExploreClusters(selectedDate, relevance);
    return (
      <IssueExplorer
        date={selectedDate}
        relevance={relevance}
        clusters={clusters}
      />
    );
  }

  const [response, dateTree] = await Promise.all([
    getArticlesByDate(selectedDate, null),
    getDateTree(),
  ]);

  return (
    <App
      initialSelectedDate={selectedDate}
      initialDateTree={dateTree.years}
      initialArticles={response.items}
      initialNextCursor={response.nextCursor}
      initialHasMore={response.hasNext}
    />
  );
}

function IssueExplorer({
  date,
  relevance,
  clusters,
}: {
  date: string;
  relevance: 'DIRECT' | 'INDUSTRY';
  clusters: Promise<HomeIssueCluster[]>;
}) {
  const today = getKoreaIsoDate();
  const previousDate = shiftDate(date, -1);
  const nextDate = shiftDate(date, 1);
  const dateHref = (value: string) => `/explore?date=${value}&relevance=${relevance}`;

  return (
    <main className="news-page">
      <section className="explore-controls news-panel p-3 sm:p-4 lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-3" aria-label="이슈 탐색 조건">
        <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-3">
          <h1 className="text-xl font-[730] tracking-tight sm:text-2xl">이슈별 보기</h1>
          <nav className="flex items-center gap-1" aria-label="탐색 보기">
            <span aria-current="page" className="ui-action ui-action-primary">이슈별</span>
            <Link href={`/explore?view=articles&date=${date}`} className="ui-action">기사별</Link>
          </nav>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-white/10 lg:mt-0 lg:border-0 lg:pt-0">
          <form method="get" className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
            <input type="hidden" name="relevance" value={relevance} />
            <Link href={dateHref(previousDate)} className="ui-action !px-3" aria-label="이전 날짜">←</Link>
            <label className="sr-only" htmlFor="explore-date">탐색 날짜</label>
            <input
              id="explore-date"
              type="date"
              name="date"
              defaultValue={date}
              max={today}
              required
              className="ui-action min-w-0 !px-2 font-medium tabular-nums"
            />
            {date < today ? <Link href={dateHref(nextDate)} className="ui-action !px-3" aria-label="다음 날짜">→</Link> :
              <span className="ui-action !px-3 opacity-40" aria-disabled="true" aria-label="다음 날짜">→</span>}
            <button type="submit" className="ui-action">적용</button>
            {date !== today && <Link href={dateHref(today)} className="ui-text-link">오늘</Link>}
          </form>
          <fieldset className="min-w-0">
            <legend className="sr-only">관심 범위</legend>
            <div className="flex flex-wrap gap-1.5">
              <RelevanceLink active={relevance === 'DIRECT'} href={`/explore?date=${date}&relevance=DIRECT`} label="카카오뱅크 소식" />
              <RelevanceLink active={relevance === 'INDUSTRY'} href={`/explore?date=${date}&relevance=INDUSTRY`} label="금융권 흐름" />
            </div>
          </fieldset>
        </div>
      </section>

      <Suspense fallback={<ExploreResultsLoading />}>
        <IssueResults date={date} relevance={relevance} clusters={clusters} />
      </Suspense>
    </main>
  );
}

async function loadExploreClusters(date: string, relevance: 'DIRECT' | 'INDUSTRY') {
  const discover = await showNewsLinks();
  const issues = await getIssues(date, relevance, discover);
  if (issues.items.length > 0 || date !== getKoreaIsoDate() || relevance !== 'DIRECT') {
    return issues.items;
  }
  const home = await getHomeData(discover);
  return home.latestReadyBriefing?.date === date ? home.topClusters : [];
}

function ExploreResultsLoading() {
  return (
    <div role="status" className="news-panel mt-5 p-5 text-sm text-slate-600 dark:text-slate-300">
      이슈 불러오는 중…
    </div>
  );
}

async function IssueResults({ date, relevance, clusters: pendingClusters }: {
  date: string;
  relevance: 'DIRECT' | 'INDUSTRY';
  clusters: Promise<HomeIssueCluster[]>;
}) {
  const clusters = await pendingClusters;
  return (
    <>
      {clusters.length > 0 ? (
        <section className="mt-5 sm:mt-6" aria-labelledby="cluster-list-heading">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="cluster-list-heading"
              className="section-title"
            >
              {date} 이슈
            </h2>
            <span className="text-sm text-slate-600 dark:text-slate-400">{clusters.length}개 이슈</span>
          </div>
          <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
            {clusters.map((cluster) => {
              const relatedArticles = cluster.eventId
                ? cluster.articles
                : cluster.articles.filter(article => article.id === null || article.id !== cluster.representativeArticleId);
              return (
                <article
                  key={cluster.id}
                  className="news-panel flex min-w-0 flex-col p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                    {cluster.bankImpact && <ImpactLabel impact={cluster.bankImpact} />}
                    <span>기사 {cluster.articleCount}건 · {cluster.sourceCount}개 매체</span>
                  </div>
                  <h3 className="mt-2 text-lg font-[720] leading-snug sm:text-xl">
                    {cluster.eventId || cluster.representativeArticleId ? (
                      <Link href={cluster.eventId ? `/events/${cluster.eventId}` : `/news/${cluster.representativeArticleId}`}
                        className="hover:text-[#0066cc] dark:hover:text-[#2997ff]">{cluster.title}</Link>
                    ) : cluster.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {cluster.summary}
                  </p>
                  <div className="mt-3 border-t border-slate-200 pt-3 text-sm leading-6 text-slate-700 dark:border-white/10 dark:text-slate-200">
                    <p className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-400">카카오뱅크 영향 근거</p>
                    <p>{cluster.impactReason}</p>
                  </div>
                  {(cluster.eventId || cluster.representativeArticleId) && (
                    <Link
                      href={cluster.eventId ? `/events/${cluster.eventId}` : `/news/${cluster.representativeArticleId}`}
                      className="ui-text-link self-start"
                    >
                      {cluster.eventId ? '사건 보기' : '대표 기사 보기'}
                    </Link>
                  )}
                  {relatedArticles.length > 0 && (
                    <details className="border-t border-slate-200 dark:border-white/10">
                      <summary className="cursor-pointer py-3 text-sm font-semibold text-slate-600 hover:text-[#0066cc] dark:text-slate-300 dark:hover:text-[#2997ff]">
                        {cluster.eventId ? `원문 기사 ${relatedArticles.length}건 보기` : `관련 기사 ${relatedArticles.length}건 함께 보기`}
                      </summary>
                      <ul className="mt-3 space-y-2">
                        {relatedArticles.map((article) => (
                          <li key={`${article.id ?? 'original'}:${article.link}`}>
                            <Link
                              href={cluster.eventId && /^https?:\/\//i.test(article.link) ? article.link : article.id ? `/news/${article.id}` : article.link}
                              className="block rounded-xl bg-slate-50 px-3 py-2 text-sm leading-5 text-slate-700 hover:text-[#0066cc] dark:bg-black/20 dark:text-slate-200 dark:hover:text-[#2997ff]"
                            >
                              {article.title}
                              <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                                {article.sourceName}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="news-panel mt-5 p-5">
          <h2 className="section-title">정리된 이슈가 없습니다</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {date}의 {relevance === 'DIRECT' ? '카카오뱅크 소식' : '금융권 이슈'}는 아직 정리되지 않았습니다.
          </p>
          <Link href={`/explore?view=articles&date=${date}`} className="ui-text-link">이 날짜의 개별 기사 보기 →</Link>
        </div>
      )}
    </>
  );
}

const impactLabels = {
  POSITIVE: ['긍정 영향', 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200'],
  NEGATIVE: ['부정 영향', 'bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200'],
  NEUTRAL: ['중립', 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200'],
  MIXED: ['혼합 영향', 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200'],
} as const;

function ImpactLabel({ impact }: { impact: keyof typeof impactLabels }) {
  const [label, styles] = impactLabels[impact];
  return <span className={`rounded-md px-2 py-1 font-semibold ${styles}`}>{label}</span>;
}

function shiftDate(date: string, days: number) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function RelevanceLink({
  active,
  href,
  label,
}: {
  active: boolean;
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`ui-action ${active ? 'ui-action-primary' : ''}`}
    >
      {label}
    </Link>
  );
}

function isIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
