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
  return (
    <main className="min-h-screen px-4 pb-20 pt-5 sm:px-6 lg:px-8">
      <div className="site-container">
        <section className="mt-8 rounded-[26px] border border-slate-200 bg-white/85 p-5 shadow-[0_16px_48px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-white/[0.035]">
          <div className="mb-5">
            <p className="text-sm font-semibold text-[#0071e3] dark:text-[#2997ff]">탐색</p>
            <h1 className="mt-2 text-3xl font-[740] tracking-[-0.04em] text-slate-950 dark:text-white">
              이슈별 보기
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              날짜와 관심 범위를 고르면 그날의 주요 소식을 한눈에 살펴볼 수 있어요.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <form method="get" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="relevance" value={relevance} />
              <label className="grid gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                날짜
                <input
                  type="date"
                  name="date"
                  defaultValue={date}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 dark:border-white/15 dark:bg-black/20 dark:text-white"
                />
              </label>
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white dark:bg-white dark:text-black"
              >
                날짜 적용
              </button>
            </form>
            <nav className="flex gap-2" aria-label="탐색 보기">
              <span className="rounded-full bg-[#0071e3] px-4 py-2 text-sm font-semibold text-white dark:bg-[#2997ff] dark:text-black">
                이슈별
              </span>
              <Link
                href={`/explore?view=articles&date=${date}`}
                className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
              >
                기사별
              </Link>
            </nav>
          </div>

          <fieldset className="mt-5 border-t border-slate-200 pt-5 dark:border-white/10">
            <legend className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              관심 범위
            </legend>
            <div className="mt-2 flex gap-2">
              <RelevanceLink
                active={relevance === 'DIRECT'}
                href={`/explore?date=${date}&relevance=DIRECT`}
                label="카카오뱅크 소식"
              />
              <RelevanceLink
                active={relevance === 'INDUSTRY'}
                href={`/explore?date=${date}&relevance=INDUSTRY`}
                label="금융권 흐름"
              />
            </div>
          </fieldset>
        </section>

        <Suspense fallback={<ExploreResultsLoading />}>
          <IssueResults date={date} relevance={relevance} clusters={clusters} />
        </Suspense>
      </div>
    </main>
  );
}

async function loadExploreClusters(date: string, relevance: 'DIRECT' | 'INDUSTRY') {
  const discover = await showNewsLinks();
  const issues = await getIssues(date, relevance, discover);
  if (issues.items.length > 0 || date !== getKoreaIsoDate() || relevance !== 'DIRECT') {
    return issues.items;
  }
  return (await getHomeData(discover)).topClusters;
}

function ExploreResultsLoading() {
  return (
    <div role="status" className="mt-8 animate-pulse rounded-3xl bg-slate-100 p-8 text-sm text-slate-500 dark:bg-white/5 dark:text-slate-400">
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
        <section className="mt-8" aria-labelledby="cluster-list-heading">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="cluster-list-heading"
              className="text-2xl font-[730] tracking-[-0.035em] text-slate-950 dark:text-white"
            >
              {date} 이슈
            </h2>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              주요 이슈 {clusters.length}개
            </span>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {clusters.map((cluster) => (
              <article
                key={cluster.id}
                className="flex flex-col rounded-[22px] border border-slate-200 bg-white/90 p-5 shadow-[0_14px_42px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-white/[0.04]"
              >
                <p className="text-xs font-semibold text-[#0066cc] dark:text-[#2997ff]">
                  기사 {cluster.articleCount}건 · {cluster.sourceCount}개 매체
                </p>
                <h3 className="mt-2 text-xl font-[690] leading-7 text-slate-950 dark:text-white">
                  {cluster.title}
                </h3>
                <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {cluster.summary}
                </p>
                <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700 dark:bg-black/20 dark:text-slate-200">
                  <span className="font-semibold">왜 중요한가: </span>
                  {cluster.impactReason}
                </div>
                {cluster.representativeArticleId && (
                  <Link
                    href={cluster.eventId ? `/events/${cluster.eventId}` : `/news/${cluster.representativeArticleId}`}
                    className="mt-5 self-start text-sm font-semibold text-[#0066cc] hover:underline dark:text-[#2997ff]"
                  >
                    {cluster.eventId ? '사건 보기' : '대표 기사 보기'}
                  </Link>
                )}
                {cluster.articles.length > (cluster.eventId ? 0 : 1) && (
                  <details className="mt-4 border-t border-slate-200 pt-4 dark:border-white/10">
                    <summary className="cursor-pointer text-sm font-semibold text-slate-600 hover:text-[#0066cc] dark:text-slate-300 dark:hover:text-[#2997ff]">
                      {cluster.eventId ? `원문 기사 ${cluster.articles.length}건 보기` : `관련 기사 ${cluster.articles.length - 1}건 함께 보기`}
                    </summary>
                    <ul className="mt-3 space-y-2">
                      {cluster.articles.slice(cluster.eventId ? 0 : 1).map((article) => (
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
            ))}
          </div>
        </section>
      ) : (
        <div className="mt-8 rounded-[24px] border border-dashed border-slate-300 bg-white/60 p-8 text-slate-600 dark:border-white/15 dark:bg-white/[0.025] dark:text-slate-300">
          이날 눈여겨볼 {relevance === 'DIRECT' ? '카카오뱅크 소식' : '금융권 이슈'}은 아직
          없어요. 기사별 보기에서 개별 뉴스를 살펴보세요.
        </div>
      )}
    </>
  );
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
      className={`rounded-full px-4 py-2 text-sm font-semibold ${
        active
          ? 'bg-blue-50 text-[#0066cc] ring-1 ring-blue-200 dark:bg-blue-500/15 dark:text-[#2997ff] dark:ring-blue-400/20'
          : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300'
      }`}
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
