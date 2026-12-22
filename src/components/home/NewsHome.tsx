import { EventFeed } from '../events/EventFeed';
import type { EventCard } from '../../services/events';
import { LatestEditions } from '../EditionViews';
import type { Edition } from '../../services/editions';
import Link from 'next/link';
import type { ArticleListItem } from '../../types/article';
import type { BankImpact, HomeData, HomeIssueCluster } from '../../services/home';
import { getTopicDisplayName } from '../../services/contentPresentation';

interface NewsHomeProps {
  home: HomeData;
  events?: EventCard[] | null;
  editions?: Edition[];
  recentArticles: ArticleListItem[];
  publishedTopicSlugs: string[];
}

const IMPACT_LABELS: Record<BankImpact, string> = {
  POSITIVE: '긍정 영향',
  NEGATIVE: '부정 영향',
  NEUTRAL: '중립',
  MIXED: '혼합 영향',
};

const IMPACT_STYLES: Record<BankImpact, string> = {
  POSITIVE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  NEGATIVE: 'bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200',
  NEUTRAL: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-200',
  MIXED: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
};

const SENTENCE_SEGMENTER = new Intl.Segmenter('ko', { granularity: 'sentence' });
const PRIMARY_ACTION = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[#0066cc] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#005bb8] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#0066cc] focus-visible:ring-offset-2 dark:bg-[#2997ff] dark:text-black dark:hover:bg-[#62b0ff] dark:focus-visible:ring-offset-[#18181a]';
const SECONDARY_ACTION = 'inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-[#0066cc] hover:underline focus-visible:ring-2 focus-visible:ring-[#0066cc] dark:text-[#2997ff]';

export function NewsHome({ home, events, editions = [], recentArticles, publishedTopicSlugs }: NewsHomeProps) {
  const briefing = home.latestReadyBriefing;
  const isPreparing = home.todayStatus === 'PREPARING' || briefing?.date !== home.today;
  const summary = briefing
    ? Array.from(SENTENCE_SEGMENTER.segment(briefing.displaySummary), ({ segment }) => segment)
        .slice(0, 2)
        .join('')
        .trim()
    : null;

  return (
    <main className="min-h-screen px-4 pb-20 pt-5 sm:px-6 lg:px-8">
      <div className="site-container">
        {events !== undefined && <EventFeed cards={events?.slice(0, 4) ?? null} home />}
        <LatestEditions editions={editions} />
        <div className="mt-8 flex items-center justify-between gap-2 sm:mt-12">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">카카오뱅크 브리핑</h2>
          <Link href="/archive" className={SECONDARY_ACTION}>지난 브리핑 →</Link>
        </div>
        <section className="mt-2 overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#18181a] sm:mt-3">
          <div className="grid gap-0 lg:grid-cols-[1.5fr_0.5fr]">
            <div className="p-5 sm:p-7">
              {briefing && (
                <p className="text-sm font-semibold text-[#0066cc] dark:text-[#2997ff]">
                  <time dateTime={briefing.date}>{formatDate(briefing.date)}</time> 브리핑
                </p>
              )}
              <h3 className="mt-2 max-w-4xl text-balance break-words break-keep text-2xl font-[750] leading-tight tracking-[-0.035em] text-slate-950 dark:text-white sm:mt-3 sm:text-3xl">
                {briefing?.displayHeadline ?? '오늘의 브리핑 준비 중'}
              </h3>
              {summary && (
                <p className="mt-3 line-clamp-4 max-w-3xl whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300 sm:mt-4 sm:line-clamp-none sm:text-lg sm:leading-8">
                  {summary}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 sm:mt-6">
                {isPreparing && (
                  <Link href={`/explore?date=${home.today}`} className={PRIMARY_ACTION}>
                    오늘 이슈 먼저 보기
                  </Link>
                )}
                {briefing && (
                  <Link
                    href={`/briefing/${briefing.date}`}
                    className={isPreparing ? SECONDARY_ACTION : PRIMARY_ACTION}
                  >
                    브리핑 전체 보기
                  </Link>
                )}
              </div>

              {briefing && briefing.topicTags.length > 0 && (
                <ul className="mt-5 hidden flex-wrap gap-2 sm:flex" aria-label="핵심 주제">
                  {briefing.topicTags.map((tag) => (
                    <li
                      key={tag}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                    >
                      {getTopicDisplayName(tag)}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <aside aria-label="오늘 수집 현황" className="border-t border-slate-200 bg-slate-50 px-5 py-4 dark:border-white/10 dark:bg-white/[0.035] sm:px-9 lg:border-l lg:border-t-0 lg:p-8">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                <time dateTime={home.today}>{formatDate(home.today)}</time> · 기사 {home.collection.articleCount}건
              </p>
              {isPreparing && briefing && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">오늘의 브리핑 준비 중</p>
              )}
              {home.collection.lastCollectedAt && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  최근 수집 · {formatDateTime(home.collection.lastCollectedAt)}
                </p>
              )}
            </aside>
          </div>
        </section>



        <section className="mt-8 sm:mt-12" aria-labelledby="issues-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="issues-heading" className="text-2xl font-[730] tracking-[-0.035em] text-slate-950 dark:text-white sm:text-3xl">
              핵심 이슈
            </h2>
            {briefing && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                <time dateTime={briefing.date}>{formatDate(briefing.date)}</time> 기준
              </p>
            )}
          </div>

          {home.topClusters.length > 0 ? (
            <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
              {home.topClusters.slice(0, 3).map((cluster) => (
                <IssueCard
                  key={cluster.id}
                  cluster={cluster}
                  topicPublished={
                    cluster.topicSlug !== null && publishedTopicSlugs.includes(cluster.topicSlug)
                  }
                />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-white/60 p-8 text-slate-600 dark:border-white/15 dark:bg-white/[0.025] dark:text-slate-300">
              오늘의 핵심 이슈는 곧 이곳에서 만나볼 수 있어요. 먼저 최신 기사를 둘러보세요.
            </div>
          )}
        </section>

        {home.watchNext.length > 0 && (
          <section
            className="mt-12 rounded-[26px] bg-slate-950 px-6 py-7 text-white shadow-[0_20px_50px_rgba(15,23,42,0.2)] dark:bg-white dark:text-slate-950 sm:px-8"
            aria-labelledby="watch-next-heading"
          >
            <h2 id="watch-next-heading" className="text-2xl font-[720] tracking-[-0.03em]">
              다음에 확인할 것
            </h2>
            <ul className="mt-5 grid gap-3 md:grid-cols-3">
              {home.watchNext.slice(0, 3).map((item, index) => (
                <li
                  key={item}
                  className="flex gap-3 rounded-2xl bg-white/10 p-4 text-sm leading-6 dark:bg-slate-100"
                >
                  <span className="font-semibold text-[#62b0ff] dark:text-[#0066cc]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8 sm:mt-12" aria-labelledby="articles-heading">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <h2 id="articles-heading" className="text-2xl font-[730] tracking-[-0.035em] text-slate-950 dark:text-white sm:text-3xl">
              오늘 들어온 기사
            </h2>
            <Link href="/explore?view=articles" className={SECONDARY_ACTION}>
              전체 기사 보기
            </Link>
          </div>
          <ul className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-[24px] border border-slate-200 bg-white/85 shadow-[0_16px_48px_rgba(15,23,42,0.06)] dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.035]">
            {recentArticles.slice(0, 8).map((article) => (
              <li key={`${article.id ?? 'original'}-${article.link}`}>
                <Link
                  href={article.id ? `/news/${article.id}` : article.link}
                  className="group flex items-start justify-between gap-5 px-5 py-4 transition hover:bg-slate-50 dark:hover:bg-white/5 sm:px-6"
                >
                  <div className="min-w-0">
                    <h3 className="text-balance break-words break-keep font-[620] leading-6 text-slate-900 group-hover:text-[#0066cc] dark:text-white dark:group-hover:text-[#2997ff]">
                      {article.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {article.sourceName} · {article.id ? '핵심 내용 보기' : '기사 원문'}
                    </p>
                  </div>
                  <span aria-hidden="true" className="mt-0.5 text-slate-400">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function IssueCard({
  cluster,
  topicPublished,
}: {
  cluster: HomeIssueCluster;
  topicPublished: boolean;
}) {
  const impact = cluster.bankImpact ?? 'NEUTRAL';
  const href = cluster.representativeArticleId
    ? `/news/${cluster.representativeArticleId}`
    : '/explore';

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04]">
      <h3 className="text-balance break-words break-keep text-lg font-[700] leading-7 tracking-[-0.025em] text-slate-950 dark:text-white">
        {cluster.title}
      </h3>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${IMPACT_STYLES[impact]}`}>
          카카오뱅크 {IMPACT_LABELS[impact]}
        </span>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          기사 {cluster.articleCount}건 · {cluster.sourceCount}개 매체
        </p>
      </div>
      <p className="mt-3 line-clamp-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
        {cluster.summary}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href={cluster.eventId ? `/events/${cluster.eventId}` : href} className={SECONDARY_ACTION}>
          {cluster.eventId ? '사건 보기' : '대표 기사'}
        </Link>
        {topicPublished && cluster.topicSlug && (
          <Link href={`/topics/${cluster.topicSlug}`} className={SECONDARY_ACTION}>
            주제 흐름
          </Link>
        )}
      </div>
      <details className="border-t border-slate-200 text-sm dark:border-white/10">
        <summary className="cursor-pointer rounded-sm py-3 font-semibold leading-5 text-slate-700 hover:underline focus-visible:ring-2 focus-visible:ring-[#0066cc] dark:text-slate-200">
          카카오뱅크 영향 근거
        </summary>
        <p className="pb-3 leading-6 text-slate-700 dark:text-slate-200">
          {cluster.impactReason}
          {cluster.impactConfidence > 0 && (
            <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">
              분석 신뢰도 {Math.round(cluster.impactConfidence * 100)}%
            </span>
          )}
        </p>
      </details>
      {cluster.articles.length > (cluster.eventId ? 0 : 1) && (
        <details className="border-t border-slate-200 text-sm dark:border-white/10">
          <summary className="cursor-pointer rounded-sm py-3 font-semibold leading-5 text-slate-700 hover:underline focus-visible:ring-2 focus-visible:ring-[#0066cc] dark:text-slate-200">
            {cluster.eventId ? `원문 기사 ${cluster.articles.length}건 보기` : `관련 기사 ${cluster.articles.length - 1}건 함께 보기`}
          </summary>
          <ul className="mt-3 space-y-2">
            {cluster.articles.slice(cluster.eventId ? 0 : 1).map((article) => (
              <li key={`${article.id ?? 'original'}-${article.link}`}>
                <Link
                  href={cluster.eventId && /^https?:\/\//i.test(article.link) ? article.link : article.id ? `/news/${article.id}` : article.link}
                  className="block rounded-xl bg-slate-50 px-3 py-2.5 leading-5 text-slate-700 hover:text-[#0066cc] dark:bg-black/20 dark:text-slate-200 dark:hover:text-[#2997ff]"
                >
                  {article.title}
                  <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">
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
}

function formatDate(value: string): string {
  const matched = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return matched ? `${matched[1]}년 ${Number(matched[2])}월 ${Number(matched[3])}일` : value;
}

function formatDateTime(value: string): string {
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return value;
  }
}
