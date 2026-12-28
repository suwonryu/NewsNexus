import Link from 'next/link';
import { categories, changeLabels, periodLabels, periods, type Edition, type Period } from '../services/editions';

const statuses = { CONFIRMED: '확인', REPORTED: '보도', DISPUTED: '보도 상충' };

function dates(e: Edition) {
  const format = (s: string) => s.replaceAll('-', '.');
  return format(e.startDate) + (e.period === 'weekly' ? ' – ' + format(e.endDate) : '');
}

export function EditionNav({ period }: { period?: Period }) {
  return (
    <nav aria-label="종합 브리핑" className="flex flex-wrap gap-1.5">
      {periods.map(p => (
        <Link key={p} prefetch={false} href={'/briefings/' + p} aria-current={p === period ? 'page' : undefined}
          className={`ui-action ${p === period ? 'ui-action-primary' : ''}`}>
          {periodLabels[p]} 브리핑
        </Link>
      ))}
    </nav>
  );
}

export function EditionTeaser({ edition: e, compact = false }: { edition: Edition; compact?: boolean }) {
  const lead = e.items[0];
  return (
    <Link href={'/briefings/' + e.period + '/' + e.startDate} prefetch={false}
      className={`group block min-w-0 py-3 sm:py-4 ${compact ? '' : 'sm:grid sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-5'}`}>
      <div className="text-xs font-medium leading-6 text-slate-600 dark:text-slate-400 sm:text-sm">
        <p className="font-semibold text-[#0066cc] dark:text-[#2997ff]">{periodLabels[e.period]} · {dates(e)}</p>
        <p>주요 사건 {e.items.length}건{e.revision > 1 && ' · 수정 ' + e.revision + '판'}</p>
      </div>
      <div className="min-w-0">
        <h3 className="mt-1 text-base font-[700] leading-snug group-hover:text-[#0066cc] dark:group-hover:text-[#2997ff] sm:text-lg">
          {lead.status === 'DISPUTED' && '보도 상충 · '}{lead.title}
        </h3>
        <p className={`mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300 ${compact ? 'line-clamp-2' : 'max-w-3xl'}`}>{lead.summary}</p>
        <span className="mt-2 inline-block text-sm font-semibold text-[#0066cc] dark:text-[#2997ff]">브리핑 읽기 →</span>
      </div>
    </Link>
  );
}

export function LatestEditions({ editions }: { editions: Edition[] }) {
  if (!editions.length) return null;
  return (
    <section className="news-panel p-4 sm:p-5" aria-labelledby="editions-heading">
      <h2 id="editions-heading" className="section-title">종합 뉴스 브리핑</h2>
      <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/15 dark:border-white/15">
        {editions.map(e => <EditionTeaser key={e.period} edition={e} compact />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <Link href="/briefings/daily" className="ui-text-link">일일 전체 →</Link>
        <Link href="/briefings/weekly" className="ui-text-link">주간 전체 →</Link>
      </div>
    </section>
  );
}

export function EditionDetail({ edition: e }: { edition: Edition }) {
  const overview = (
    <ol className="space-y-1">
      {e.items.map((item, index) => (
        <li key={item.id}>
          <a href={'#edition-item-' + index} className="group flex gap-2 rounded-md px-2 py-2 text-sm leading-5 hover:bg-slate-100 dark:hover:bg-white/10">
            <span className="w-5 shrink-0 text-[#0066cc] dark:text-[#2997ff] tabular-nums">{index + 1}</span>
            <span className="min-w-0 group-hover:underline">{item.title}</span>
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <article className="mt-5">
      <header className="border-b border-slate-300 pb-5 dark:border-white/15">
        <p className="text-sm font-semibold text-[#0066cc] dark:text-[#2997ff]">{dates(e)} · 한국 시간{e.revision > 1 && ' · 수정 ' + e.revision + '판'}</p>
        <h1 className="page-title mt-2">{periodLabels[e.period]} 종합 브리핑</h1>
        <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <div className="flex gap-1.5"><dt className="text-slate-600 dark:text-slate-400">주요 사건</dt><dd className="font-bold tabular-nums">{e.items.length}건</dd></div>
          <div className="flex gap-1.5"><dt className="text-slate-600 dark:text-slate-400">신규</dt><dd className="font-bold tabular-nums">{e.changes.NEW ?? 0}</dd></div>
          <div className="flex gap-1.5"><dt className="text-slate-600 dark:text-slate-400">진전</dt><dd className="font-bold tabular-nums">{e.changes.UPDATE ?? 0}</dd></div>
          <div className="flex gap-1.5"><dt className="text-slate-600 dark:text-slate-400">정정</dt><dd className="font-bold tabular-nums">{e.changes.CORRECTION ?? 0}</dd></div>
        </dl>
      </header>
      <div className="mt-4 grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-8">
        <nav aria-label="브리핑 목차" className="min-w-0 lg:sticky lg:top-[calc(var(--site-header-height)+1rem)]">
          <details className="news-panel p-3 lg:hidden">
            <summary className="cursor-pointer py-1 font-semibold">주요 사건 목차 · {e.items.length}건</summary>
            <div className="mt-2">{overview}</div>
          </details>
          <div className="news-panel hidden p-3 lg:block">
            <h2 className="px-2 pb-2 text-sm font-bold">주요 사건 목차</h2>
            {overview}
          </div>
        </nav>
        <div className="min-w-0">
          <ol className="news-panel divide-y divide-slate-200 dark:divide-white/15">
            {e.items.map((item, index) => (
              <li key={item.id} id={'edition-item-' + index} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 p-4 sm:grid-cols-[2rem_minmax(0,1fr)] sm:gap-4 sm:p-5">
                <span aria-hidden="true" className="font-bold tabular-nums text-[#0066cc] dark:text-[#2997ff]">{index + 1}</span>
                <div className="min-w-0">
                  <p className={`text-xs font-semibold ${item.status === 'DISPUTED' ? 'text-amber-800 dark:text-amber-300' : 'text-slate-600 dark:text-slate-400'}`}>
                    {item.category} · {changeLabels[item.change]} · {statuses[item.status]}
                  </p>
                  <h2 className="mt-2 text-lg font-[720] leading-snug tracking-tight sm:text-2xl">{item.title}</h2>
                  <p className="mt-3 max-w-[75ch] text-[15px] leading-7 text-slate-700 dark:text-slate-200 sm:text-base">{item.summary}</p>
                  <Link className="ui-text-link mt-1" prefetch={false} href={'/events/' + item.id} aria-label={item.title + ' 최신 사건과 근거 기사 보기'}>최신 사건과 근거 기사 보기 →</Link>
                </div>
              </li>
            ))}
          </ol>
          <footer className="mt-5 border-t border-slate-200 pt-4 text-sm leading-6 text-slate-600 dark:border-white/15 dark:text-slate-400">
            <h2 className="font-bold text-slate-950 dark:text-white">분야별 주요 사건</h2>
            <p className="mt-1">{categories.filter(c => e.categories[c]).map(c => c + ' ' + e.categories[c] + '건').join(' · ')}</p>
            <p className="mt-3">기사 근거를 확인한 사건 요약에서 {e.aiSelected ? 'AI가 고른 문장' : '첫 핵심 문장'}을 실었습니다. 사건 상세에는 이후 보도도 반영됩니다.</p>
            <Link className="ui-text-link mt-2" href={'/briefings/' + e.period}>← {periodLabels[e.period]} 브리핑 전체 보기</Link>
          </footer>
        </div>
      </div>
    </article>
  );
}

export function EditionError() {
  return (
    <main className="news-page news-page--read">
      <h1 className="page-title">브리핑을 불러오지 못했습니다</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-400">잠시 후 다시 시도해 주세요.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <a href="" className="ui-action ui-action-primary">다시 불러오기</a>
        <Link href="/explore" className="ui-action">최신 기사 탐색</Link>
      </div>
    </main>
  );
}
