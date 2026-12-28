import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache, Suspense, type ReactNode } from 'react';
import { BriefingArticleCard } from '../../../src/components/BriefingArticleCard';
import DailyBriefingCard from '../../../src/components/DailyBriefingCard';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
} from '../../../src/lib/siteMetadata';
import { getSiteUrl } from '../../../src/lib/siteUrl';
import type { DailyBriefingResponse } from '../../../src/services/dailyBriefing';
import { getDailyBriefing } from '../../../src/services/articleServerApi';
import { getAllReadyBriefings } from '../../../src/services/briefingArchive';
import { normalizeEditorialText } from '../../../src/services/contentPresentation';
import { getPublishedTopics } from '../../../src/services/topics';
import { showNewsLinks } from '../../../src/services/newsDiscovery';
import { getHomeData, getIssues, type HomeIssueCluster } from '../../../src/services/home';
import type { IsoDate } from '../../../src/types/article';

const getPageBriefing = cache((date: string) =>
  getDailyBriefing(date, { enqueue: false, throwOnError: true }),
);

interface BriefingPageProps {
  params: Promise<{ date: string }>;
}

export async function generateMetadata({ params }: BriefingPageProps): Promise<Metadata> {
  const { date } = await params;
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/briefing/${date}`;

  if (!isValidIsoDate(date)) {
    return {
      title: '브리핑을 찾을 수 없습니다',
      description: '요청한 날짜의 브리핑 페이지를 찾을 수 없습니다.',
      alternates: { canonical },
      openGraph: buildBriefingOpenGraph({
        title: '브리핑을 찾을 수 없습니다',
        description: '요청한 날짜의 브리핑 페이지를 찾을 수 없습니다.',
        canonical,
      }),
      twitter: buildTwitterMetadata(
        '브리핑을 찾을 수 없습니다',
        '요청한 날짜의 브리핑 페이지를 찾을 수 없습니다.',
      ),
      robots: { index: false, follow: false },
    };
  }

  const briefing = await getPageBriefing(date);

  if (briefing.status === 'PREPARING') {
    return {
      title: `${date} 브리핑 준비 중`,
      description: `${formatKoreanDate(date)}의 주요 소식을 정리하고 있습니다. 가장 최근 브리핑을 먼저 만나보세요.`,
      alternates: { canonical },
      openGraph: buildBriefingOpenGraph({
        title: `${date} 브리핑 준비 중`,
        description: `${formatKoreanDate(date)}의 주요 소식을 정리하고 있습니다. 가장 최근 브리핑을 먼저 만나보세요.`,
        canonical,
      }),
      twitter: buildTwitterMetadata(
        `${date} 브리핑 준비 중`,
        `${formatKoreanDate(date)}의 주요 소식을 정리하고 있습니다. 가장 최근 브리핑을 먼저 만나보세요.`,
      ),
      robots: { index: false, follow: true },
    };
  }

  if (briefing.status === 'NOT_FOUND') {
    return {
      title: `${date} 브리핑을 찾을 수 없습니다`,
      description: `${formatKoreanDate(date)}에는 준비된 브리핑이 없습니다. 다른 날짜의 브리핑을 둘러보세요.`,
      alternates: { canonical },
      openGraph: buildBriefingOpenGraph({
        title: `${date} 브리핑을 찾을 수 없습니다`,
        description: `${formatKoreanDate(date)}에는 준비된 브리핑이 없습니다. 다른 날짜의 브리핑을 둘러보세요.`,
        canonical,
      }),
      twitter: buildTwitterMetadata(
        `${date} 브리핑을 찾을 수 없습니다`,
        `${formatKoreanDate(date)}에는 준비된 브리핑이 없습니다. 다른 날짜의 브리핑을 둘러보세요.`,
      ),
      robots: { index: false, follow: false },
    };
  }

  const description = getMetaDescription(briefing.summary);
  const topicTitle = briefing.keywords.slice(0, 3).join('·') || '주요 이슈';
  const briefingTitle = `카카오뱅크 뉴스 브리핑 | ${topicTitle} | ${date}`;
  const hasPublishedContent = Boolean(briefing.summary?.trim());

  return {
    title: briefingTitle,
    description,
    alternates: { canonical },
    robots: { index: hasPublishedContent, follow: true },
    openGraph: {
      ...buildBriefingOpenGraph({
        title: briefingTitle,
        description,
        canonical,
      }),
    },
    twitter: buildTwitterMetadata(briefingTitle, description),
  };
}

export default async function BriefingPage({ params }: BriefingPageProps) {
  const { date } = await params;

  if (!isValidIsoDate(date)) {
    notFound();
  }

  const briefing = await getPageBriefing(date);

  if (briefing.status === 'PREPARING') {
    return (
      <Suspense fallback={<BriefingSupplementLoading label="브리핑 상태" />}>
        <PreparingBriefingState date={date} />
      </Suspense>
    );
  }

  if (briefing.status === 'NOT_FOUND') {
    return <NotFoundBriefingState date={date} />;
  }

  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/briefing/${date}`;
  const structuredData = buildBriefingStructuredData({ briefing, canonical, siteUrl });

  const signals = getSignalItems(briefing);
  const analysis = briefing.editorialAnalysis;
  const hasEditorialAnalysis = analysis && (
    analysis.keyChanges.length > 0 || analysis.changeFromPreviousDay ||
    analysis.kakaoBankImpact || analysis.sourcePerspective || analysis.watchPoint
  );

  const contentsLinks = (
    <>
      <a href="#briefing-summary">핵심 흐름</a>
      {hasEditorialAnalysis && <a href="#briefing-analysis">오늘의 관점</a>}
      <a href="#briefing-impact">카카오뱅크 영향</a>
      {signals.length > 0 && <a href="#briefing-watch">놓치지 말 것</a>}
      <a href="#briefing-articles">함께 읽을 기사</a>
      <a href="#briefing-sources">참고 언론사</a>
    </>
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <main className="news-page news-page--read">
        <BriefingHeader date={date} title={getBriefingDisplayHeadline(briefing)}
          actions={<Link href={`/explore?date=${date}`} className="ui-action">이 날짜의 이슈 보기</Link>} />
        <Suspense fallback={<BriefingSupplementLoading label="날짜 이동" />}>
          <BriefingDateNavigation date={date} />
        </Suspense>
        <div className="grid items-start gap-4 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-7">
          <div className="lg:sticky lg:top-[calc(var(--site-header-height)+1rem)]">
            <details className="news-panel p-3 lg:hidden">
              <summary className="cursor-pointer py-1 font-semibold">브리핑 목차</summary>
              <nav aria-label="브리핑 목차" className="section-nav mt-2">
                {contentsLinks}
              </nav>
            </details>
            <nav aria-label="브리핑 목차" className="section-nav section-nav--rail news-panel hidden p-2 lg:flex">
              {contentsLinks}
            </nav>
          </div>
          <div className="min-w-0 space-y-5">
            <DailyBriefingCard briefing={briefing} />
            <EditorialAnalysisSection briefing={briefing} />
            <Suspense fallback={<BriefingSupplementLoading label="관련 이슈" />}>
              <BriefingIssues date={date} />
            </Suspense>
            {signals.length > 0 && (
              <section id="briefing-watch" className="border-y border-slate-200 py-5 dark:border-white/15">
                <h2 className="section-title">놓치지 말 것</h2>
                <dl className="mt-3 divide-y divide-slate-200 dark:divide-white/10">
                  {signals.map(signal => (
                    <div key={signal.keyword} className="py-3">
                      <dt className="font-semibold text-[#0066cc] dark:text-[#2997ff]">{signal.keyword}</dt>
                      {signal.description && <dd className="mt-1 max-w-[75ch] whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-200">{signal.description}</dd>}
                    </div>
                  ))}
                </dl>
              </section>
            )}
            <section id="briefing-articles">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="section-title">함께 읽을 기사</h2>
                <span className="text-sm text-slate-600 dark:text-slate-400">{briefing.featuredArticles.length}건</span>
              </div>
              {briefing.featuredArticles.length ? (
                <ul className="news-panel divide-y divide-slate-200 overflow-hidden dark:divide-white/10">
                  {briefing.featuredArticles.map(article => (
                    <li key={`${article.id ?? 'null'}:${article.link}`}><BriefingArticleCard article={article} /></li>
                  ))}
                </ul>
              ) : <p className="news-panel p-4 text-sm text-slate-600 dark:text-slate-300">공개된 대표 기사가 없습니다.</p>}
            </section>
            <section id="briefing-sources" className="border-t border-slate-200 pt-5 dark:border-white/15">
              <h2 className="section-title">참고한 언론사</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {briefing.sourceNames.map(sourceName => (
                  <li key={sourceName} className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">{sourceName}</li>
                ))}
              </ul>
            </section>
            <Suspense fallback={<BriefingSupplementLoading label="관련 주제" />}>
              <RelatedTopics date={briefing.date} />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}

function BriefingSupplementLoading({ label }: { label: string }) {
  return (
    <div role="status" className="news-panel my-3 px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
      {label} 불러오는 중…
    </div>
  );
}

async function BriefingIssues({ date }: { date: string }) {
  const issues = await getIssues(date, 'DIRECT', await showNewsLinks());
  return <BriefingIssueSection date={date} clusters={issues.items} />;
}

function BriefingIssueSection({ date, clusters }: { date: string; clusters: HomeIssueCluster[] }) {
  return (
    <section id="briefing-impact" className="border-y border-slate-200 py-5 dark:border-white/15">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">카카오뱅크에 미치는 영향</h2>
        <Link href={`/explore?date=${date}`} className="ui-text-link">이슈 전체 →</Link>
      </div>
      {clusters.length === 0 && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">이 날짜에 공개된 상세 영향 분석이 없습니다.</p>}
      <div className="mt-2 divide-y divide-slate-200 dark:divide-white/15">
        {clusters.slice(0, 3).map((cluster) => (
          <article
            key={cluster.id}
            className="py-4"
          >
            <h3 className="text-lg font-[700] leading-7">{cluster.title}</h3>
            <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">기사 {cluster.articleCount}건 · {cluster.sourceCount}개 매체</p>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {cluster.impactReason}
            </p>
            {(cluster.eventId || cluster.representativeArticleId) && (
              <Link href={cluster.eventId ? `/events/${cluster.eventId}` : `/news/${cluster.representativeArticleId}`} className="ui-text-link">
                {cluster.eventId ? '사건과 근거 보기' : '관련 기사 보기'} →
              </Link>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

async function RelatedTopics({ date }: { date: string }) {
  const topics = (await getPublishedTopics()).filter((topic) =>
    topic.briefings.some((briefing) => briefing.date === date),
  );
  if (topics.length === 0) {
    return null;
  }
  return (
    <nav aria-label="관련 주제" className="mt-4 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
        관련 주제
      </span>
      {topics.map((topic) => (
        <Link
          key={topic.slug}
          href={`/topics/${topic.slug}`}
          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-[#0071e3] hover:text-[#0066cc] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-[#2997ff] dark:hover:text-[#2997ff]"
        >
          {topic.title}
        </Link>
      ))}
    </nav>
  );
}

function buildBriefingStructuredData({
  briefing,
  canonical,
  siteUrl,
}: {
  briefing: DailyBriefingResponse;
  canonical: string;
  siteUrl: string;
}) {
  const featuredItemList = {
    '@type': 'ItemList',
    name: `${briefing.date} 대표 기사`,
    itemListElement: briefing.featuredArticles.map((article, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Article',
        headline: article.title,
        url: article.link,
        publisher: {
          '@type': 'Organization',
          name: article.sourceName,
        },
      },
    })),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: `${formatKoreanDate(briefing.date)} | ${getBriefingDisplayHeadline(briefing)}`,
        description: getMetaDescription(briefing.summary),
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonical,
        },
        datePublished: briefing.generatedAt ?? `${briefing.date}T23:59:59+09:00`,
        dateModified: briefing.generatedAt ?? `${briefing.date}T23:59:59+09:00`,
        image: `${siteUrl}${DEFAULT_OG_IMAGE_PATH}`,
        inLanguage: 'ko-KR',
        author: {
          '@type': 'Organization',
          name: SITE_NAME,
        },
        publisher: {
          '@type': 'Organization',
          name: SITE_NAME,
        },
        about: briefing.keywords.map((keyword) => ({
          '@type': 'Thing',
          name: keyword,
        })),
        mainEntity: featuredItemList,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: '홈',
            item: siteUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: '지난 브리핑',
            item: `${siteUrl}/archive`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: briefing.date,
            item: canonical,
          },
        ],
      },
      featuredItemList,
    ],
  };
}

function EditorialAnalysisSection({ briefing }: { briefing: DailyBriefingResponse }) {
  const analysis = briefing.editorialAnalysis;

  if (!analysis) {
    return null;
  }

  const details = [
    { label: '어제와 달라진 점', value: analysis.changeFromPreviousDay },
    { label: '카카오뱅크에는', value: analysis.kakaoBankImpact },
    { label: '뉴스가 바라본 시선', value: analysis.sourcePerspective },
    { label: '앞으로 볼 것', value: analysis.watchPoint },
  ].filter((item): item is { label: string; value: string } => Boolean(item.value));

  if (analysis.keyChanges.length === 0 && details.length === 0) {
    return null;
  }

  return (
    <section id="briefing-analysis" className="border-y border-slate-200 py-5 dark:border-white/15">
      <h2 className="section-title">오늘의 관점</h2>

      {analysis.keyChanges.length > 0 && (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-7 text-slate-700 dark:text-slate-200">
          {analysis.keyChanges.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}

      {details.length > 0 && (
        <dl className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.label}>
              <dt className="text-sm font-bold">{detail.label}</dt>
              <dd className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-200">{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

async function BriefingDateNavigation({ date }: { date: string }) {
  const archive = await getAllReadyBriefings();
  const currentIndex = archive.findIndex((item) => item.date === date);
  const previousDate = currentIndex >= 0 ? archive[currentIndex + 1]?.date : undefined;
  const nextDate = currentIndex > 0 ? archive[currentIndex - 1]?.date : undefined;

  return (
    <nav
      aria-label="브리핑 날짜 이동"
      className="mb-4 flex flex-wrap items-center justify-between gap-2 border-y border-slate-200 py-2 dark:border-white/15"
    >
      {previousDate ? (
        <Link
          href={`/briefing/${previousDate}`}
          className="ui-text-link"
        >
          <span aria-hidden="true">&larr;</span>
          <span>이전 브리핑</span>
        </Link>
      ) : (
        <span />
      )}
      <time className="text-sm text-slate-600 dark:text-slate-400" dateTime={date}>{date}</time>
      {nextDate ? (
        <Link
          href={`/briefing/${nextDate}`}
          className="ui-text-link"
        >
          <span>다음 브리핑</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function buildBriefingOpenGraph({
  title,
  description,
  canonical,
}: {
  title: string;
  description: string;
  canonical: string;
}): NonNullable<Metadata['openGraph']> {
  return {
    title,
    description,
    url: canonical,
    type: 'article',
    siteName: SITE_NAME,
    locale: 'ko_KR',
    images: [DEFAULT_OG_IMAGE],
  };
}

function buildTwitterMetadata(
  title: string,
  description: string,
): NonNullable<Metadata['twitter']> {
  return {
    card: 'summary_large_image',
    title,
    description,
    images: [DEFAULT_OG_IMAGE_PATH],
  };
}

async function PreparingBriefingState({ date }: { date: string }) {
  const home = await getHomeData(false);
  const latest = home.latestReadyBriefing?.date;
  return (
    <main className="news-page news-page--read">
      <BriefingHeader date={date} title="브리핑을 준비하고 있습니다" />
      <section className="news-panel p-5 sm:p-6">
        <p className="text-base leading-7 text-slate-700 dark:text-slate-200">뉴스를 정리하는 중입니다. 먼저 이 날짜에 수집된 기사와 이슈를 살펴볼 수 있습니다.</p>
        {home.today === date && <p className="mt-3 font-semibold">수집한 기사 {home.collection.articleCount}건</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/explore?date=${date}`} className="ui-action ui-action-primary">이 날짜의 이슈</Link>
          <Link href={`/explore?view=articles&date=${date}`} className="ui-action">개별 기사</Link>
          {latest && latest !== date && <Link href={`/briefing/${latest}`} className="ui-action">{latest} 브리핑 읽기</Link>}
          <Link href="/archive" className="ui-action">지난 브리핑</Link>
        </div>
      </section>
    </main>
  );
}

function NotFoundBriefingState({ date }: { date: string }) {
  return (
    <main className="news-page news-page--read">
      <BriefingHeader date={date} title="이 날짜의 브리핑이 없습니다" />
      <section className="news-panel p-5 sm:p-6">
        <p className="text-base leading-7 text-slate-700 dark:text-slate-200">해당 날짜의 공개된 브리핑을 찾지 못했습니다. 이 날짜의 기사 또는 다른 브리핑을 확인해 주세요.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/archive" className="ui-action ui-action-primary">다른 브리핑 찾기</Link>
          <Link href={`/explore?view=articles&date=${date}`} className="ui-action">이 날짜의 기사</Link>
        </div>
      </section>
    </main>
  );
}

function BriefingHeader({ date, title, actions }: { date: string; title: string; actions?: ReactNode }) {
  return (
    <header className="mb-4">
      <nav aria-label="현재 위치" className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
        <Link href="/archive" className="ui-text-link">← 지난 브리핑</Link>
        <time dateTime={date}>{formatKoreanDate(date)}</time>
      </nav>
      <h1 className="page-title max-w-4xl text-balance">{title}</h1>
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

function isIsoDate(value: string): value is IsoDate {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidIsoDate(value: string): value is IsoDate {
  if (!isIsoDate(value)) {
    return false;
  }

  const [yearText, monthText, dayText] = value.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function formatKoreanDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${year}년 ${month}월 ${day}일`;
}

function getSignalItems(briefing: DailyBriefingResponse) {
  if (briefing.keywordDetails && briefing.keywordDetails.length > 0) {
    return briefing.keywordDetails.slice(0, 3);
  }

  return briefing.keywords.slice(0, 3).map((keyword) => ({
    keyword,
    description: '',
  }));
}

function getMetaDescription(summary: string | null): string {
  if (!summary) {
    return '카카오뱅크 뉴스 브리핑';
  }

  const normalized = normalizeEditorialText(summary, 3);

  if (!normalized) {
    return '카카오뱅크 뉴스 브리핑';
  }

  return normalized.slice(0, 160);
}

function getBriefingDisplayHeadline(briefing: DailyBriefingResponse): string {
  const leadingChange = briefing.editorialAnalysis?.keyChanges?.[0];
  if (leadingChange) {
    return normalizeEditorialText(leadingChange, 1).replace(/[.!?]$/, '');
  }
  const topics = briefing.keywords.slice(0, 3).join('·');
  return topics ? `${topics} 흐름과 카카오뱅크 영향` : '주요 이슈와 카카오뱅크 영향';
}
