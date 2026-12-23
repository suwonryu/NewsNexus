import type { EventClaim, EventSource } from '../../types/event';

export const formatTime = (value: number) => new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: 'short', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(value);

export function References({ claim, sources }: { claim: EventClaim; sources: EventSource[] }) {
  return (
    <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
      {claim.sources.map(id => {
        const i = sources.findIndex(s => s.id === id);
        if (i === -1) return null;
        return (
          <a key={id} href={`#source-${id}`} aria-label={`근거 ${i + 1}, ${sources[i].publisher} 기사로 이동`}
            className="inline-grid min-h-6 min-w-6 place-items-center rounded-md bg-blue-50 px-1 text-xs font-semibold tabular-nums text-[#0066cc] hover:underline dark:bg-blue-400/15 dark:text-blue-300">
            {i + 1}
          </a>
        );
      })}
    </span>
  );
}

export function EventSources({ sources, evidence }: { sources: EventSource[]; evidence: Set<string> }) {
  const positions = new Map(sources.map((source, index) => [source.id, index + 1]));
  return (
    <section id="sources" className="scroll-mt-3" aria-labelledby="source-heading">
      <h2 id="source-heading" className="section-title">근거 기사 <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{sources.length}건</span></h2>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">기사 원문은 새 창에서 열립니다.</p>
      {['근거', '관련'].map(group => {
        const entries = sources.filter(s => evidence.has(s.id) === (group === '근거'));
        if (!entries.length) return null;
        const list = (
            <ol className="mt-3 divide-y divide-black/10 dark:divide-white/15">
              {entries.map(s => (
                <li key={s.id} id={`source-${s.id}`} className="scroll-mt-3 rounded-md target:bg-blue-50 dark:target:bg-blue-950">
                  <a className="group flex items-start gap-2 py-3" href={s.link} target="_blank" rel="noopener noreferrer">
                    <span className="mt-0.5 min-w-5 text-center text-sm font-semibold tabular-nums text-[#0066cc] dark:text-blue-300">{positions.get(s.id)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs leading-5 text-slate-600 dark:text-slate-400">
                        {s.publisher}{s.publishedAt && ` · ${formatTime(s.publishedAt)}`}
                      </span>
                      <span className="mt-1 block text-[15px] font-semibold leading-6 group-hover:underline">{s.title}</span>
                      <span className="sr-only">원문 새 창에서 열기</span>
                    </span>
                    <span aria-hidden className="text-slate-500">↗</span>
                  </a>
                </li>
              ))}
            </ol>
        );
        return group === '관련' ? (
          <details key={group} className="mt-5 border-t border-black/10 pt-4 dark:border-white/15">
            <summary className="cursor-pointer font-semibold">함께 보도한 기사 {entries.length}건</summary>
            {list}
          </details>
        ) : <div key={group}>{list}</div>;
      })}
    </section>
  );
}
