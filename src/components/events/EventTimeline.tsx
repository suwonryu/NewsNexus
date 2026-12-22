import type { EventClaim, EventSource } from '../../types/event';
import { formatTime, References } from './EventSources';

const status = { REPORTED: '보도', CONFIRMED: '교차 확인', DISPUTED: '보도 상충' };

export function ClaimLabel({ claim }: { claim: EventClaim }) {
  return <span className={claim.status === 'DISPUTED' ? 'font-semibold text-amber-800 dark:text-amber-300' : ''}>{status[claim.status]}</span>;
}

export function EventTimeline({ claims, sources }: { claims: EventClaim[]; sources: EventSource[] }) {
  const rows = claims.filter(c => c.kind === 'UPDATE' || c.kind === 'CORRECTION').map(claim => ({
    claim,
    at: sources.find(s => claim.sources.includes(s.id) && s.publishedAt)?.publishedAt,
  })).sort((a,b) => (b.at || 0) - (a.at || 0));
  if (!rows.length) return null;
  return (
    <section className="mt-10" aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="text-xl font-bold tracking-tight">주요 진행 상황</h2>
      <ol className="ml-1 mt-5 border-l border-black/15 dark:border-white/20">
        {rows.map(({claim,at},i) => (
          <li className="relative pb-7 pl-6 last:pb-0" key={i}>
            <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-[#0066cc] dark:bg-blue-300" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {claim.kind === 'CORRECTION' && <strong className="mr-2 text-[#0066cc] dark:text-blue-300">정정</strong>}
              {at ? `${formatTime(at)} 보도 · ` : ''}<ClaimLabel claim={claim} />
            </p>
            <p className="mt-2 leading-7">{claim.text}<References claim={claim} sources={sources} /></p>
          </li>
        ))}
      </ol>
    </section>
  );
}
