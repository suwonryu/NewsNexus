import { eventPage, eventPagePath as href, eventPageSize as size, maxEventPage } from '../../src/lib/newsRoutes';
import { collectionGraph, newsMetadata } from '../../src/lib/newsSeo';
import { notFound } from 'next/navigation';
import { EventFeed } from '../../src/components/events/EventFeed';
import { readFeed } from '../../src/services/newsPages';

export const dynamic = 'force-dynamic';
type Props = { searchParams: Promise<{ page?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props) {
  const page = eventPage((await searchParams).page);
  if (!page) return { robots: { index: false } };
  return newsMetadata(href(page), '사건 모아보기 · '+page+'페이지',
    '최근 갱신된 사건과 핵심 요약, 근거 기사 및 후속 보도를 살펴보세요.', false);
}

export default async function Events({ searchParams }: Props) {
  const current = eventPage((await searchParams).page);
  if (!current) notFound();
  const cards = await readFeed(current);
  if (current > 1 && cards?.length === 0) notFound();

  return (
    <main className="news-page news-page--read">
      {!!cards?.length && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: collectionGraph(
        href(current), '사건 모아보기 · '+current+'페이지', '/events',
        cards.slice(0, size).map(card => ({ path: '/events/'+card.id, title: card.title })),
      ) }} />}
      <EventFeed cards={cards?.slice(0, size) ?? null} />
      <nav aria-label="사건 목록 페이지" className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-4 dark:border-white/15">
        {current > 1 ? <a className="ui-action" href={href(current - 1)}>← 더 최근 사건</a> : <span />}
        <span className="text-sm text-slate-600 dark:text-slate-400">{current}페이지</span>
        {cards && cards.length > size && current < maxEventPage && <a className="ui-action ml-auto" href={href(current + 1)}>이전 사건 →</a>}
      </nav>
    </main>
  );
}
