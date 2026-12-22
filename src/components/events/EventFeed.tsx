import Link from 'next/link';
import type { EventCard } from '../../services/events';

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const accent = 'font-semibold text-[#0066cc] dark:text-blue-300';
const rule = 'border-slate-200 dark:border-white/15';

function EventEntry({ card, lead = false, compact = false }: {
  card: EventCard; lead?: boolean; compact?: boolean;
}) {
  return (
    <article className="min-w-0">
      <a href={'/events/' + card.id} className="group block rounded-sm py-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 sm:py-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
          <time dateTime={new Date(card.updatedAt).toISOString()}>{clock.format(card.updatedAt)} 갱신</time>
          <span>기사 {card.articleCount}건 · 출처 {card.sourceCount}곳</span>
          {card.confidence !== 'HIGH' && (
            <span className="font-semibold text-amber-800 dark:text-amber-300">
              {card.confidence === 'LOW' ? '보도 내용 상충' : '보도 기준'}
            </span>
          )}
        </div>
        <h2 className={'mt-2 break-keep font-bold tracking-[-0.035em] text-slate-950 [overflow-wrap:anywhere] group-hover:text-[#0066cc] dark:text-white dark:group-hover:text-blue-300 ' +
          (lead ? 'text-balance text-[1.75rem] leading-[1.24] sm:mt-4 sm:text-[2.5rem] lg:text-[2.8rem]' :
            compact ? 'text-lg leading-snug sm:text-xl' : 'text-xl leading-snug sm:text-2xl')}>
          {card.title}
        </h2>
        {!compact && card.summary !== card.title && (
          <p className={'mt-3 max-w-3xl break-keep leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300 ' +
            (lead ? 'sm:mt-5 sm:text-lg sm:leading-8' : '')}>{card.summary}</p>
        )}
        {lead && <span className={'mt-6 inline-flex items-center gap-2 text-sm group-hover:underline ' + accent}>
          사건 요약과 근거 기사 보기 <span aria-hidden="true">→</span>
        </span>}
      </a>
    </article>
  );
}

export function EventFeed({ cards, home = false }: { cards: EventCard[] | null; home?: boolean }) {
  const [first, ...rest] = cards ?? [];
  return (
    <section aria-labelledby="events-heading">
      <div className="flex items-center justify-between gap-3 border-b-2 border-slate-900 pb-2 dark:border-white">
        <h1 id="events-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          {home ? '최신 사건' : '사건 모아보기'}
        </h1>
        {home && <Link prefetch={false} href="/events" className={'inline-flex min-h-11 items-center text-sm hover:underline ' + accent}>사건 전체 보기 →</Link>}
      </div>
      {!first ? (
        <p className="py-8 text-slate-600 dark:text-slate-300">
          {cards ? '아직 공개된 사건이 없습니다.' : '사건 목록을 불러오지 못했습니다.'}{' '}
          <a className={accent} href={cards ? '/explore' : '/events'}>{cards ? '최신 기사 탐색' : '다시 시도'}</a>
        </p>
      ) : home ? (
        <div className={rest.length ? 'lg:grid lg:grid-cols-[1.55fr_1fr] lg:gap-10 lg:py-2' : 'max-w-4xl'}>
          <EventEntry card={first} lead />
          {!!rest.length && <div className={'divide-y divide-slate-200 border-t dark:divide-white/15 lg:border-l lg:border-t-0 lg:pl-9 ' + rule}>
            {rest.map(card => <EventEntry key={card.id} card={card} compact />)}
          </div>}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-white/15">
          {cards?.map(card => <EventEntry key={card.id} card={card} />)}
        </div>
      )}
    </section>
  );
}
