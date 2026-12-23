import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEFAULT_OG_IMAGE, SITE_NAME } from '../../../src/lib/siteMetadata';
import { getSiteUrl } from '../../../src/lib/siteUrl';
import { getTopic } from '../../../src/services/topics';

interface TopicPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const TOPIC_PAGE_SIZE = 20;

export async function generateMetadata({
  params,
  searchParams,
}: TopicPageProps): Promise<Metadata> {
  const { slug } = await params;
  const query = await searchParams;
  const page = parsePage(query.page);
  const topic = await getTopic(slug);
  if (!topic) {
    return {
      title: '주제를 찾을 수 없습니다',
      robots: { index: false, follow: true },
    };
  }
  const canonical =
    page > 1 ? `/topics/${topic.slug}?page=${page}` : `/topics/${topic.slug}`;
  const title = `카카오뱅크 ${topic.title} 뉴스 흐름${page > 1 ? ` ${page}페이지` : ''}`;
  return {
    title,
    description: topic.description.slice(0, 160),
    alternates: {
      canonical,
    },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description: topic.description.slice(0, 160),
      url: canonical,
      siteName: SITE_NAME,
      locale: 'ko_KR',
      type: 'website',
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function TopicPage({ params, searchParams }: TopicPageProps) {
  const { slug } = await params;
  const query = await searchParams;
  const requestedPage = parsePage(query.page);
  const topic = await getTopic(slug);
  if (!topic) {
    notFound();
  }
  const siteUrl = getSiteUrl();
  const pageCount = Math.max(1, Math.ceil(topic.briefings.length / TOPIC_PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const briefings = topic.briefings.slice(
    (page - 1) * TOPIC_PAGE_SIZE,
    page * TOPIC_PAGE_SIZE,
  );
  const canonical = `${siteUrl}/topics/${topic.slug}${page > 1 ? `?page=${page}` : ''}`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: `카카오뱅크 ${topic.title} 뉴스 흐름`,
        description: topic.description,
        url: canonical,
        inLanguage: 'ko-KR',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: briefings.length,
          itemListElement: briefings.map((briefing, index) => ({
            '@type': 'ListItem',
            position: (page - 1) * TOPIC_PAGE_SIZE + index + 1,
            name: briefing.issueTitle,
            url: `${siteUrl}/briefing/${briefing.date}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: topic.title, item: canonical },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <main className="news-page news-page--read">
        <header className="border-b border-slate-200 pb-5 dark:border-white/15">
          <Link href="/explore" className="ui-text-link">← 이슈 탐색</Link>
          <h1 className="page-title mt-1">{topic.title}</h1>
          <p className="mt-3 max-w-[75ch] text-base leading-7 text-slate-700 dark:text-slate-200">{topic.description}</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">관련 브리핑 {topic.briefings.length}건</p>
        </header>
        {topic.trendSummary && (
          <section className="news-panel mt-5 p-4 sm:p-5" aria-labelledby="topic-trend">
            <h2 id="topic-trend" className="section-title">최근 흐름</h2>
            <p className="mt-3 max-w-[75ch] text-[15px] leading-7 text-slate-700 dark:text-slate-200">{topic.trendSummary}</p>
          </section>
        )}
        <section className="mt-6" aria-labelledby="topic-briefings">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="topic-briefings" className="section-title">관련 브리핑</h2>
            {pageCount > 1 && <span className="text-sm text-slate-600 dark:text-slate-400">{page} / {pageCount}페이지</span>}
          </div>
          {briefings.length ? (
            <ul className="news-panel divide-y divide-slate-200 overflow-hidden dark:divide-white/10">
              {briefings.map(briefing => (
                <li key={briefing.date}>
                  <Link href={`/briefing/${briefing.date}`}
                    className="group grid gap-2 px-4 py-4 hover:bg-slate-50 dark:hover:bg-white/5 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:gap-4 sm:px-5">
                    <time dateTime={briefing.date} className="text-sm font-semibold tabular-nums text-[#0066cc] dark:text-[#2997ff]">{briefing.date}</time>
                    <div className="min-w-0">
                      <h3 className="font-[700] leading-6 group-hover:text-[#0066cc] dark:group-hover:text-[#2997ff] sm:text-lg">{briefing.issueTitle}</h3>
                      <p className="mt-1 line-clamp-2 max-w-[75ch] text-sm leading-6 text-slate-600 dark:text-slate-300">{briefing.issueSummary}</p>
                    </div>
                    <span aria-hidden className="hidden text-slate-500 sm:block">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="news-panel p-4 text-sm text-slate-600 dark:text-slate-300">공개된 관련 브리핑이 없습니다.</p>}
          {pageCount > 1 && (
            <nav aria-label="관련 브리핑 페이지" className="mt-4 flex items-center justify-between gap-2">
              {page > 1 ? <Link href={page === 2 ? `/topics/${topic.slug}` : `/topics/${topic.slug}?page=${page - 1}`} className="ui-action">← 더 최근</Link> : <span />}
              <span className="text-sm text-slate-600 dark:text-slate-400">{page} / {pageCount}</span>
              {page < pageCount ? <Link href={`/topics/${topic.slug}?page=${page + 1}`} className="ui-action">더 이전 →</Link> : <span />}
            </nav>
          )}
        </section>
      </main>
    </>
  );
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}
