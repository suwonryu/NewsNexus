import type { Metadata } from 'next';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { DEFAULT_OG_IMAGE, SITE_NAME } from '../../src/lib/siteMetadata';
import { getSiteUrl } from '../../src/lib/siteUrl';
import {
  getAllReadyBriefings,
  type BriefingArchiveItem,
} from '../../src/services/briefingArchive';

const baseMetadata: Metadata = {
  title: '지난 카카오뱅크 뉴스 브리핑',
  description: '놓친 카카오뱅크 이슈와 주요 뉴스의 흐름을 날짜별로 다시 살펴보세요.',
  alternates: {
    canonical: '/archive',
  },
  openGraph: {
    title: '지난 카카오뱅크 뉴스 브리핑',
    description: '놓친 카카오뱅크 이슈와 주요 뉴스의 흐름을 날짜별로 다시 살펴보세요.',
    url: '/archive',
    siteName: SITE_NAME,
    locale: 'ko_KR',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

const ARCHIVE_PAGE_SIZE = 24;
const getPageArchive = cache(() => getAllReadyBriefings());

interface ArchivePageProps {
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ searchParams }: ArchivePageProps): Promise<Metadata> {
  const { page: rawPage } = await searchParams;
  const page = Number(rawPage ?? 1);
  // The canonical first page is valid even when the archive is empty.
  const items = page === 1 ? [] : await getPageArchive();
  const valid = Number.isSafeInteger(page) && page > 0
    && page <= Math.max(1, Math.ceil(items.length / ARCHIVE_PAGE_SIZE));
  const canonical = valid && page > 1 ? `/archive?page=${page}` : '/archive';
  return {
    ...baseMetadata,
    title: valid && page > 1 ? `지난 카카오뱅크 뉴스 브리핑 · ${page}페이지` : baseMetadata.title,
    alternates: { canonical },
    openGraph: { ...baseMetadata.openGraph, url: canonical },
    ...(!valid ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ArchivePage({ searchParams }: ArchivePageProps) {
  const { page: rawPage } = await searchParams;
  const page = Number(rawPage ?? 1);
  if (!Number.isSafeInteger(page) || page < 1) notFound();
  if (rawPage !== undefined && (page === 1 || rawPage !== String(page))) {
    permanentRedirect(page === 1 ? '/archive' : `/archive?page=${page}`);
  }
  // Validate later pages before streaming so out-of-range URLs retain their 404 status.
  const items = page > 1 ? await getPageArchive() : undefined;
  if (items && page > Math.max(1, Math.ceil(items.length / ARCHIVE_PAGE_SIZE))) notFound();

  return (
    <main className="news-page">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">지난 브리핑</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">카카오뱅크 뉴스 브리핑을 날짜별로 찾아보세요.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="ui-action" href="/briefings/daily">일일 종합 뉴스</Link>
          <Link className="ui-action" href="/briefings/weekly">주간 종합 뉴스</Link>
        </div>
      </header>
      <Suspense fallback={<ArchiveListLoading />}>
        <ArchiveContents page={page} initialItems={items} />
      </Suspense>
    </main>
  );
}

function ArchiveListLoading() {
  return (
    <div role="status" className="news-panel p-5 text-sm text-slate-600 dark:text-slate-300">
      브리핑 목록 불러오는 중…
    </div>
  );
}

async function ArchiveContents({ page, initialItems }: { page: number; initialItems?: BriefingArchiveItem[] }) {
  const items = initialItems ?? await getPageArchive();
  const pageCount = Math.max(1, Math.ceil(items.length / ARCHIVE_PAGE_SIZE));
  const currentPage = page;
  const pageItems = items.slice(
    (currentPage - 1) * ARCHIVE_PAGE_SIZE,
    currentPage * ARCHIVE_PAGE_SIZE,
  );
  const headlineCounts = countHeadlines(pageItems);
  const groups = groupByMonth(pageItems);
  const siteUrl = getSiteUrl();
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `지난 카카오뱅크 뉴스 브리핑 ${currentPage}페이지`,
    numberOfItems: pageItems.length,
    itemListElement: pageItems.map((item, index) => ({
      '@type': 'ListItem',
      position: (currentPage - 1) * ARCHIVE_PAGE_SIZE + index + 1,
      name: item.headline,
      url: `${siteUrl}/briefing/${item.date}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {groups.length > 0 ? (
        <div className="grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7">
          <ArchiveMonthNavigation items={items} currentMonth={groups[0].month} />
          <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600 dark:text-slate-400">브리핑 총 {items.length}건</p>
              <ArchivePagination currentPage={currentPage} pageCount={pageCount} />
            </div>
            {groups.map((group) => (
              <section key={group.month} aria-labelledby={`month-${group.month}`}>
                <h2
                  id={`month-${group.month}`}
                  className="section-title"
                >
                  {formatMonth(group.month)}
                </h2>
                <ul className="news-panel mt-3 divide-y divide-slate-200 overflow-hidden dark:divide-white/10">
                  {group.items.map((item) => (
                    <li key={item.date}>
                      <Link
                        href={`/briefing/${item.date}`}
                        className="group grid gap-2 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/5 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-4 sm:items-start sm:px-5"
                      >
                        <time
                          dateTime={item.date}
                          className="text-sm font-semibold text-[#0066cc] dark:text-[#2997ff]"
                        >
                          {formatDate(item.date)}
                        </time>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-[650] leading-6 text-slate-950 group-hover:text-[#0066cc] dark:text-white dark:group-hover:text-[#2997ff]">
                              {item.headline}
                            </h3>
                            {(headlineCounts.get(item.headline) ?? 0) > 1 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
                                이어진 이슈 {headlineCounts.get(item.headline)}일
                              </span>
                            )}
                          </div>
                          {item.summary && (
                            <p className="mt-1 line-clamp-2 max-w-[80ch] text-sm leading-6 text-slate-600 dark:text-slate-300">
                              {item.summary}
                            </p>
                          )}
                          {item.topicTags.length > 0 && (
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {item.topicTags.join(' · ')}
                            </p>
                          )}
                        </div>
                        <span aria-hidden="true" className="hidden text-slate-400 sm:block">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <ArchivePagination currentPage={currentPage} pageCount={pageCount} />
          </div>
        </div>
      ) : (
        <div className="news-panel p-5">
          <h2 className="section-title">공개된 브리핑이 없습니다</h2>
          <Link href="/explore" className="ui-text-link mt-2">최신 이슈 둘러보기 →</Link>
        </div>
      )}
    </>
  );
}

function ArchiveMonthNavigation({ items, currentMonth }: { items: BriefingArchiveItem[]; currentMonth: string }) {
  const months = new Map<string, { page: number; count: number }>();
  items.forEach((item, index) => {
    const month = item.date.slice(0, 7);
    const entry = months.get(month);
    if (entry) entry.count += 1;
    else months.set(month, { page: Math.floor(index / ARCHIVE_PAGE_SIZE) + 1, count: 1 });
  });
  const years = [...new Set([...months.keys()].map(month => month.slice(0, 4)))];

  const monthLinks = (
    <div className="mt-2 divide-y divide-slate-200 dark:divide-white/10">
      {years.map(year => (
        <details key={year} open={currentMonth.startsWith(year)}>
          <summary className="cursor-pointer py-2 text-sm font-semibold">{year}년</summary>
          <ul className="mb-2 grid grid-cols-3 gap-1 sm:grid-cols-6 lg:grid-cols-2">
            {[...months].filter(([month]) => month.startsWith(year)).map(([month, entry]) => (
              <li key={month}>
                <Link
                  href={`${entry.page === 1 ? '/archive' : `/archive?page=${entry.page}`}#month-${month}`}
                  aria-label={`${formatMonth(month)} 브리핑 ${entry.count}건`}
                  aria-current={month === currentMonth ? 'date' : undefined}
                  className={`flex min-h-10 items-center justify-center gap-1 rounded-md px-1 text-xs font-semibold ${month === currentMonth
                    ? 'bg-blue-50 text-[#0066cc] dark:bg-blue-500/15 dark:text-[#2997ff]'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10'}`}
                >
                  {Number(month.slice(5))}월 <span className="text-[11px] font-normal tabular-nums">{entry.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );

  return (
    <>
      <details className="news-panel p-3 lg:hidden">
        <summary className="cursor-pointer py-2 font-semibold">월별로 찾기 · {formatMonth(currentMonth)}</summary>
        {monthLinks}
      </details>
      <nav className="news-panel hidden p-4 lg:block" aria-label="브리핑 월별 이동">
        <h2 className="text-base font-bold">월별로 찾기</h2>
        {monthLinks}
      </nav>
    </>
  );
}

function countHeadlines(items: BriefingArchiveItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.headline, (counts.get(item.headline) ?? 0) + 1);
  }
  return counts;
}

function ArchivePagination({
  currentPage,
  pageCount,
}: {
  currentPage: number;
  pageCount: number;
}) {
  if (pageCount <= 1) {
    return null;
  }
  return (
    <nav aria-label="지난 브리핑 페이지" className="flex flex-wrap items-center justify-between gap-2">
      {currentPage > 1 ? (
        <Link
          href={currentPage === 2 ? '/archive' : `/archive?page=${currentPage - 1}`}
          className="ui-action"
        >
          ← 더 최근
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-slate-500 dark:text-slate-400">
        {currentPage} / {pageCount}
      </span>
      {currentPage < pageCount ? (
        <Link
          href={`/archive?page=${currentPage + 1}`}
          className="ui-action"
        >
          더 이전 →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function groupByMonth(items: BriefingArchiveItem[]) {
  const groups = new Map<string, BriefingArchiveItem[]>();
  for (const item of items) {
    const month = item.date.slice(0, 7);
    groups.set(month, [...(groups.get(month) ?? []), item]);
  }
  return [...groups.entries()].map(([month, groupItems]) => ({
    month,
    items: groupItems,
  }));
}

function formatMonth(value: string): string {
  const [year, month] = value.split('-');
  return `${year}년 ${Number(month)}월`;
}

function formatDate(value: string): string {
  const [, month, day] = value.split('-');
  return `${Number(month)}월 ${Number(day)}일`;
}
