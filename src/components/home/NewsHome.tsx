import { EventFeed } from '../events/EventFeed';
import type { EventCard } from '../../services/events';
import { LatestEditions } from '../EditionViews';
import type { Edition } from '../../services/editions';
import Link from 'next/link';
import type { ArticleListItem } from '../../types/article';
import type { BankImpact, HomeData, HomeIssueCluster } from '../../services/home';
import { getTopicDisplayName } from '../../services/contentPresentation';
import { getKoreaIsoDate } from '../../lib/koreaDate';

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

export function NewsHome({ home, events, editions = [], recentArticles, publishedTopicSlugs }: NewsHomeProps) {
  const today = getKoreaIsoDate();
  const briefing = home.latestReadyBriefing;
  const isCurrentCollection = home.today === today;
  const isPreparing = !isCurrentCollection || home.todayStatus === 'PREPARING' || briefing?.date !== today;
  const summary = briefing
    ? Array.from(SENTENCE_SEGMENTER.segment(briefing.displaySummary), ({ segment }) => segment)
        .slice(0, 2).join('').trim()
    : null;

  return (
    <main className="news-page">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
        <div>
          <h1 className="page-title">오늘의 뉴스</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            <time dateTime={today}>{formatDate(today)}</time>
            {isCurrentCollection && <> · 수집 기사 {home.collection.articleCount}건</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/explore?date=${today}`} className="ui-action ui-action-primary">오늘 이슈</Link>
          <Link href={`/explore?view=articles&date=${today}`} className="ui-action">오늘 기사</Link>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-7">
        <div className="min-w-0">
          {events !== undefined ? <EventFeed cards={events?.slice(0, 4) ?? null} home /> : (
            <section className="news-panel p-5">
              <h2 className="section-title">카카오뱅크 소식</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">오늘 수집된 기사와 관련 이슈를 확인하세요.</p>
              <Link href={`/explore?date=${today}`} className="ui-text-link">오늘 이슈 보기 →</Link>
            </section>
          )}
        </div>
        <section className="news-panel min-w-0 p-4 sm:p-5" aria-labelledby="bank-briefing-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="bank-briefing-heading" className="section-title">카카오뱅크 브리핑</h2>
            <Link href="/archive" className="ui-text-link">지난 브리핑 →</Link>
          </div>
          {briefing ? (
            <>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-slate-600 dark:text-slate-400">
                <time dateTime={briefing.date}>{formatDate(briefing.date)}</time>
                {isPreparing && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium dark:bg-white/10">최근 완료</span>}
              </div>
              <Link href={`/briefing/${briefing.date}`} className="group mt-2 block">
                <h3 className="text-balance text-xl font-[720] leading-snug tracking-tight text-slate-950 group-hover:text-[#0066cc] dark:text-white dark:group-hover:text-[#2997ff] sm:text-2xl">
                  {briefing.displayHeadline}
                </h3>
              </Link>
              {summary && <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{summary}</p>}
              {briefing.topicTags.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5 text-xs text-slate-600 dark:text-slate-300" aria-label="핵심 주제">
                  {briefing.topicTags.map(tag => (
                    <li key={tag} className="rounded bg-slate-100 px-2 py-1 dark:bg-white/10">{getTopicDisplayName(tag)}</li>
                  ))}
                </ul>
              )}
              <Link href={`/briefing/${briefing.date}`} className="ui-text-link mt-2">브리핑 전체 읽기 →</Link>
            </>
          ) : (
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">오늘의 브리핑을 준비하고 있습니다.</p>
          )}
          <div className="mt-3 border-t border-slate-200 pt-3 text-sm leading-6 text-slate-600 dark:border-white/10 dark:text-slate-400">
            {isCurrentCollection ? (
              <p>{isPreparing ? '오늘 브리핑 준비 중' : '오늘 브리핑 완료'} · 기사 {home.collection.articleCount}건 수집</p>
            ) : (
              <p>수집 현황 기준일 <time dateTime={home.today}>{formatDate(home.today)}</time> · {home.collection.articleCount}건</p>
            )}
            {home.collection.lastCollectedAt && <p className="text-xs">최근 수집 {formatDateTime(home.collection.lastCollectedAt)}</p>}
          </div>
        </section>

        <section className="min-w-0" aria-labelledby="issues-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="issues-heading" className="section-title">핵심 이슈</h2>
              {briefing && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400"><time dateTime={briefing.date}>{formatDate(briefing.date)}</time> 브리핑 기준</p>}
            </div>
            <Link href={`/explore?date=${briefing?.date ?? today}`} className="ui-text-link">이슈 탐색 →</Link>
          </div>
          {home.topClusters.length > 0 ? (
            <div className="grid items-start gap-3">
              {home.topClusters.slice(0, 3).map(cluster => (
                <IssueCard key={cluster.id} cluster={cluster} date={briefing?.date ?? home.today}
                  topicPublished={cluster.topicSlug !== null && publishedTopicSlugs.includes(cluster.topicSlug)} />
              ))}
            </div>
          ) : (
            <div className="news-panel p-5">
              <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">아직 정리된 핵심 이슈가 없습니다.</p>
              <Link href={`/explore?view=articles&date=${today}`} className="ui-text-link">개별 기사 보기 →</Link>
            </div>
          )}
        </section>
        <aside className="min-w-0 space-y-6" aria-label="종합 뉴스와 최근 기사">
          {editions.length > 0 && <LatestEditions editions={editions} />}
          <section className="min-w-0" aria-labelledby="articles-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 id="articles-heading" className="section-title">{isCurrentCollection ? '오늘 들어온 기사' : '최근 수집 기사'}</h2>
                {!isCurrentCollection && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{formatDate(home.today)} 기준</p>}
              </div>
              <Link href={`/explore?view=articles&date=${today}`} className="ui-text-link">오늘 기사 전체 보기 →</Link>
            </div>
            {recentArticles.length ? (
              <ul className="news-panel divide-y divide-slate-200 overflow-hidden dark:divide-white/10">
                {recentArticles.slice(0, 8).map(article => (
                  <li key={`${article.id ?? 'original'}-${article.link}`}>
                    <Link href={article.id ? `/news/${article.id}` : article.link}
                      className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 sm:px-5">
                      <div className="min-w-0">
                        <h3 className="font-[650] leading-6 group-hover:text-[#0066cc] dark:group-hover:text-[#2997ff]">{article.title}</h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{article.sourceName} · {article.id ? '핵심 내용' : '원문'}</p>
                      </div>
                      <span aria-hidden className="shrink-0 text-slate-500">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="news-panel p-5 text-sm text-slate-600 dark:text-slate-300">표시할 수집 기사가 없습니다.</p>}
          </section>
        </aside>
      </div>

      {home.watchNext.length > 0 && (
        <section className="mt-8 border-y border-slate-200 py-5 dark:border-white/15" aria-labelledby="watch-next-heading">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 id="watch-next-heading" className="section-title">다음에 확인할 것</h2>
            {briefing && <span className="text-sm text-slate-600 dark:text-slate-400">{formatDate(briefing.date)} 기준</span>}
          </div>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {home.watchNext.slice(0, 3).map(item => (
              <li key={item} className="flex gap-2 text-sm leading-6 text-slate-700 dark:text-slate-200">
                <span className="text-[#0066cc] dark:text-[#2997ff]" aria-hidden>•</span><span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}


    </main>
  );
}

function IssueCard({
  cluster,
  topicPublished,
  date,
}: {
  cluster: HomeIssueCluster;
  topicPublished: boolean;
  date: string;
}) {
  const impact = cluster.bankImpact;
  const href = cluster.representativeArticleId
    ? `/news/${cluster.representativeArticleId}`
    : `/explore?date=${date}`;

  const relatedArticles = cluster.eventId
    ? cluster.articles
    : cluster.articles.filter(article => article.id === null || article.id !== cluster.representativeArticleId);

  return (
    <article className="news-panel min-w-0 p-4 sm:p-5">
      <h3 className="text-lg font-[700] leading-7 tracking-[-0.025em] text-slate-950 dark:text-white">
        <Link href={cluster.eventId ? `/events/${cluster.eventId}` : href} className="hover:text-[#0066cc] dark:hover:text-[#2997ff]">{cluster.title}</Link>
      </h3>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {impact && <span className={`rounded-md px-2 py-1 text-xs font-semibold ${IMPACT_STYLES[impact]}`}>
          {IMPACT_LABELS[impact]}
        </span>}
        <p className="text-xs text-slate-600 dark:text-slate-400">
          기사 {cluster.articleCount}건 · {cluster.sourceCount}개 매체
        </p>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
        {cluster.summary}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link href={cluster.eventId ? `/events/${cluster.eventId}` : href} className="ui-text-link">
          {cluster.eventId ? '사건 보기' : cluster.representativeArticleId ? '대표 기사' : '이슈 탐색'}
        </Link>
        {topicPublished && cluster.topicSlug && (
          <Link href={`/topics/${cluster.topicSlug}`} className="ui-text-link">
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
      {relatedArticles.length > 0 && (
        <details className="border-t border-slate-200 text-sm dark:border-white/10">
          <summary className="cursor-pointer rounded-sm py-3 font-semibold leading-5 text-slate-700 hover:underline focus-visible:ring-2 focus-visible:ring-[#0066cc] dark:text-slate-200">
            {cluster.eventId ? `원문 기사 ${relatedArticles.length}건 보기` : `관련 기사 ${relatedArticles.length}건 함께 보기`}
          </summary>
          <ul className="mt-3 space-y-2">
            {relatedArticles.map((article) => (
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
