import { categories, changeLabels, periodLabels, periods, type Edition, type Period } from '../services/editions';

const blue = 'text-[#0066cc] dark:text-blue-300';
const muted = 'text-slate-600 dark:text-slate-300';
const rule = 'border-slate-200 dark:border-white/15';
const statuses = { CONFIRMED: '확인', REPORTED: '보도', DISPUTED: '보도 상충' };

function dates(e: Edition) {
  const format = (s: string) => s.replaceAll('-', '.');
  return format(e.startDate) + (e.period === 'weekly' ? ' – ' + format(e.endDate) : '');
}

export function EditionNav({ period }: {period?: Period}) {
  return <nav aria-label="종합 브리핑" className="flex gap-5 text-sm font-semibold">
    {periods.map(p => <a key={p} href={'/briefings/' + p} aria-current={p === period ? 'page' : undefined}
      className={'inline-flex min-h-11 items-center hover:underline ' + (period === p ? 'underline underline-offset-8 ' : '') + blue}>
      {periodLabels[p]} 브리핑
    </a>)}
  </nav>;
}

export function EditionTeaser({ edition: e }: {edition: Edition}) {
  const lead = e.items[0];
  return <a href={'/briefings/' + e.period + '/' + e.startDate}
    className="group block min-w-0 py-5 [overflow-wrap:anywhere]">
    <p className={'text-sm font-semibold ' + blue}>{periodLabels[e.period]} · {dates(e)} · 사건 {e.items.length}건
      {e.revision > 1 && ' · 수정 ' + e.revision + '판'}</p>
    <h3 className="mt-2 text-xl font-bold tracking-tight group-hover:underline">
      {lead.status === 'DISPUTED' && '보도 상충 · '}{lead.title}
    </h3>
    <p className={'mt-2 leading-7 ' + muted}>{lead.summary}</p>
  </a>;
}

export function LatestEditions({editions}: {editions: Edition[]}) {
  if (!editions.length) return null;
  return <section className="mt-8 sm:mt-12" aria-labelledby="editions-heading">
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <h2 id="editions-heading" className="text-2xl font-bold tracking-tight">종합 뉴스</h2>
      <EditionNav />
    </div>
    <div className={'grid gap-x-10 divide-y border-y sm:grid-cols-2 sm:divide-y-0 ' + rule}>
      {editions.map(e => <EditionTeaser key={e.period} edition={e} />)}
    </div>
  </section>;
}

export function EditionDetail({edition: e}: {edition: Edition}) {
  const first = e.items[0];
  return <article className="mt-5 [overflow-wrap:anywhere]">
    <header className={'border-b pb-6 ' + rule}>
      <p className={'text-sm font-semibold ' + blue}>{dates(e)} · 한국 시간{e.revision > 1 && ' · 수정 ' + e.revision + '판'}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{periodLabels[e.period]} 종합 브리핑</h1>
      <p className={'mt-3 text-sm leading-6 ' + muted}>
        주요 사건 {e.items.length}건 · 신규 {e.changes.NEW ?? 0} · 진전 {e.changes.UPDATE ?? 0} · 정정 {e.changes.CORRECTION ?? 0}
      </p>
    </header>
    <ol className={'divide-y divide-slate-200 dark:divide-white/15'}>
      {e.items.map((item, index) => <li key={item.id} className="grid grid-cols-[2rem_1fr] gap-2 py-7 sm:grid-cols-[3rem_1fr]">
        <span aria-hidden="true" className={'font-semibold tabular-nums ' + blue}>{String(index + 1).padStart(2, '0')}</span>
        <div className="min-w-0">
          <p className={'text-sm font-semibold ' + (item.status === 'DISPUTED' ? 'text-amber-800 dark:text-amber-300' : muted)}>
            {item.category} · {changeLabels[item.change]} · {statuses[item.status]}
          </p>
          <h2 className={'mt-2 break-keep text-balance font-bold leading-snug tracking-tight ' + (item === first ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl')}>{item.title}</h2>
          <p className={'mt-3 leading-7 sm:text-lg sm:leading-8 ' + muted}>{item.summary}</p>
          <a className={'mt-1 inline-flex min-h-11 items-center text-sm font-semibold hover:underline ' + blue}
            href={'/events/' + item.id} aria-label={item.title + ' 최신 사건과 근거 기사 보기'}>최신 사건과 근거 기사 보기 →</a>
        </div>
      </li>)}
    </ol>
    <footer className={'border-t pt-5 text-sm leading-7 ' + rule + ' ' + muted}>
      <h2 className="font-bold">분야별 주요 사건</h2>
      <p>{categories.filter(c => e.categories[c]).map(c => c + ' ' + e.categories[c] + '건').join(' · ')}</p>
      <p className="mt-3">기사 근거를 확인한 사건 요약에서 {e.aiSelected ? 'AI가 고른 문장' : '첫 핵심 문장'}을 실었습니다. 사건 상세에는 이후 보도도 반영됩니다.</p>
      <a className={'mt-4 inline-flex min-h-11 items-center font-semibold hover:underline ' + blue}
        href={'/briefings/' + e.period}>{periodLabels[e.period]} 브리핑 전체 보기</a>
    </footer>
  </article>;
}

export function EditionError() {
  return <main className="mx-auto max-w-xl px-5 py-20"><h1 className="text-xl font-bold">브리핑을 불러오지 못했습니다</h1>
    <p className="mt-3">잠시 후 새로고침해 주세요.</p></main>;
}
