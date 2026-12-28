import Link from 'next/link';
import type { EventCard } from '../../services/events';

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function EventEntry({ card, home = false, lead = false }: {
  card: EventCard; home?: boolean; lead?: boolean;
}) {
  const Heading = home ? 'h3' : 'h2';
  return (
    <article className="min-w-0">
      {/* Native navigation commits the detail URL even during hydration. */}
      <a href={'/events/' + card.id}
        className={`group block rounded-sm py-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 ${home ? '' : 'sm:grid sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5 sm:py-5'}`}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:text-sm">
          <time dateTime={new Date(card.updatedAt).toISOString()} className="tabular-nums">{clock.format(card.updatedAt)} 갱신</time>
          <span>기사 {card.articleCount}건 · 출처 {card.sourceCount}곳</span>
          {card.confidence !== 'HIGH' && (
            <span className="text-amber-800 dark:text-amber-300">
              {card.confidence === 'LOW' ? '보도 내용 상충' : '보도 기준'}
            </span>
          )}
        </div>
        <div className="min-w-0">
          <Heading className={`mt-1.5 font-[730] leading-snug tracking-[-0.025em] text-slate-950 group-hover:text-[#0066cc] dark:text-white dark:group-hover:text-[#2997ff] ${lead ? 'text-xl sm:text-[1.75rem] sm:leading-tight' : 'text-base sm:text-lg'} ${home ? '' : 'sm:mt-0'}`}>
            {card.title}
          </Heading>
          {(!home || lead) && card.summary !== card.title && (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{card.summary}</p>
          )}
          {(!home || lead) && (
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#0066cc] group-hover:underline dark:text-[#2997ff]">
              사건과 근거 기사 보기 <span aria-hidden>→</span>
            </span>
          )}
        </div>
      </a>
    </article>
  );
}

export function EventFeed({ cards, home = false }: { cards: EventCard[] | null; home?: boolean }) {
  const Heading = home ? 'h2' : 'h1';
  return (
    <section className={home ? 'news-panel p-4 sm:p-5' : ''} aria-labelledby="events-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-2 dark:border-white/20">
        <Heading id="events-heading" className={home ? 'section-title' : 'page-title'}>
          {home ? '최신 사건' : '사건 모아보기'}
        </Heading>
        {home ? <Link prefetch={false} href="/events" className="ui-text-link">전체 사건 →</Link> :
          cards && <span className="text-sm text-slate-600 dark:text-slate-400">{cards.length}건 표시</span>}
      </div>
      {!cards?.length ? (
        <div className="py-5 text-sm leading-6 text-slate-600 dark:text-slate-300">
          <p>{cards ? '아직 공개된 사건이 없습니다.' : '사건 목록을 불러오지 못했습니다.'}</p>
          <Link className="ui-text-link" href={cards ? '/explore' : '/events'}>{cards ? '최신 기사 탐색' : '다시 시도'} →</Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-white/15">
          {cards.map((card, index) => (
            <div key={card.id} className={home && index > 1 ? 'hidden sm:block' : undefined}>
              <EventEntry card={card} home={home} lead={home && index === 0} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
