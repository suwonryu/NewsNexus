import { notFound } from 'next/navigation';
import { EventFeed } from '../../src/components/events/EventFeed';
import { getEventFeed } from '../../src/services/events';

export const metadata = { title: '사건 모아보기', robots: { index: false, follow: true } };
const size = 12;
const href = (page: number) => page === 1 ? '/events' : '/events?page=' + page;

export default async function Events({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { page = '1' } = await searchParams;
  if (typeof page !== 'string' || !/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10001) notFound();
  const current = Number(page);
  const cards = await getEventFeed(current, size);
  if (current > 1 && cards?.length === 0) notFound();

  return (
    <main className="news-page news-page--read">
      <EventFeed cards={cards?.slice(0, size) ?? null} />
      <nav aria-label="사건 목록 페이지" className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4 dark:border-white/15">
        {current > 1 ? <a className="ui-action" href={href(current - 1)}>← 더 최근 사건</a> : <span />}
        <span className="text-sm text-slate-600 dark:text-slate-400">{current}페이지</span>
        {cards && cards.length > size && current < 10001 && <a className="ui-action ml-auto" href={href(current + 1)}>이전 사건 →</a>}
      </nav>
    </main>
  );
}
