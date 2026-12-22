import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { getEvent } from '../../../src/services/events';
import { eligibleEvent, eventGraph, newsMetadata } from '../../../src/lib/newsSeo';
import { EventSources, formatTime, References } from '../../../src/components/events/EventSources';
import { ClaimLabel, EventTimeline } from '../../../src/components/events/EventTimeline';

export const dynamic = 'force-dynamic';
const read = cache(getEvent);
type Props = { searchParams: Promise<Record<string,unknown>>; params: Promise<{ id: string }> };
const reasons = { INITIAL: '첫 요약', UPDATE: '진행 상황 반영', CORRECTION: '정정 반영' };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await read(id);
  const robots = { index: false, follow: true };
  if (result.state !== 'ready') return { title: '사건 상세', robots };
  const { event } = result;
  return newsMetadata('/events/' + id, event.title, event.claims.find(c => c.kind === 'KEY')!.text,
    eligibleEvent(event) && !Object.keys(await searchParams).length, event.updatedAt);

}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const result = await read(id);
  if (result.state === 'moved') permanentRedirect(`/events/${result.id}`);
  if (result.state === 'unavailable') {
    return (
      <main className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-2xl font-bold">사건 정보를 불러오지 못했습니다</h1>
        <p className="mt-3 leading-7">잠시 후 다시 시도해 주세요.</p>
        <a className="mt-6 inline-block text-[#0066cc] underline dark:text-blue-300" href={`/events/${id}`}>다시 불러오기</a>
      </main>
    );
  }
  if (result.state !== 'ready') notFound();
  const { title, sources: allSources, claims, firstReportedAt, updatedAt, history, related, confidence } = result.event;
  const evidence = new Set(claims.flatMap(c => c.sources));
  const sources = [...allSources].sort((a, b) => Number(evidence.has(b.id)) - Number(evidence.has(a.id)));
  const heading = claims.find(c => c.kind === 'HEADLINE')!;
  const keys = claims.filter(c => c.kind === 'KEY');
  const correction = history[0]?.reason === 'CORRECTION';
  return (
    <main className="mx-auto max-w-[1120px] break-keep px-5 pb-20 pt-9 text-[#1d1d1f] [overflow-wrap:anywhere] sm:px-10 sm:pt-14 dark:text-[#f5f5f7]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:eventGraph(result.event)}} />
      <nav aria-label="현재 위치" className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
        <Link href="/explore" className="hover:underline">이슈 탐색</Link><span aria-hidden>›</span><span>사건 상세</span>
      </nav>
      <header className="border-b border-black/15 pb-7 pt-6 sm:pb-9 dark:border-white/20">
        <div className="flex flex-wrap gap-2 text-sm font-semibold text-[#0066cc] dark:text-blue-300">
          <span>기사 {sources.length}건</span><span aria-hidden>·</span><ClaimLabel claim={heading} />
          {correction && <span>· 정정 반영</span>}
        </div>
        <h1 className="mt-3 max-w-[940px] text-balance text-[clamp(1.9rem,4.2vw,3.25rem)] font-[760] leading-[1.23] tracking-[-0.045em]">{title}</h1>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] leading-5 text-slate-600 dark:text-slate-400">
          {firstReportedAt && <span>첫 보도 {formatTime(firstReportedAt)}</span>}
          <span>요약 갱신 {formatTime(updatedAt)}</span>
          <span>제목 근거 <References claim={heading} sources={sources} /></span>
        </div>
      </header>
      <div className="mt-8 grid grid-cols-1 gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section aria-labelledby="key-heading">
          <h2 id="key-heading" className="text-xl font-bold tracking-tight">핵심 요약</h2>
          {confidence === 'LOW' && <p className="mt-4 border-l-2 border-amber-500 pl-3 text-sm text-amber-900 dark:text-amber-300">보도마다 설명이 다릅니다. 양쪽 근거를 함께 확인해 주세요.</p>}
          <ol className="mt-2 divide-y divide-black/10 dark:divide-white/15">
            {keys.map((claim, i) => (
              <li className="flex gap-4 py-5" key={i}>
                <span className="w-6 shrink-0 whitespace-nowrap text-lg font-semibold tabular-nums text-[#0066cc] dark:text-blue-300" aria-hidden>0{i + 1}</span>
                <div>
                  <div className="text-[17px] font-medium leading-[1.75] tracking-[-0.015em] sm:text-lg">{claim.text}</div>
                  <div className="mt-2 text-[13px] text-slate-600 dark:text-slate-400"><ClaimLabel claim={claim} /> <References claim={claim} sources={sources} /></div>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-[13px] leading-5 text-slate-600 dark:text-slate-400">AI가 작성하고 편집자가 검토한 요약입니다. 중요한 내용은 원문에서 확인해 주세요.</p>
        </section>
        <aside className="min-w-0 rounded-[22px] bg-white px-5 py-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 dark:bg-white/[0.06]">
          <EventSources sources={sources} evidence={evidence} />
        </aside>
        <div className="min-w-0 lg:col-start-1">
          {(['BACKGROUND','ACTOR'] as const).map(kind => {
            const items = claims.filter(c => c.kind === kind);
            return items.length > 0 && (
              <section className="mb-8" key={kind}>
                <h2 className="text-xl font-bold tracking-tight">{kind === 'BACKGROUND' ? '사건 배경' : '관련 인물과 기관'}</h2>
                {items.map((c,i) => <p className="mt-3 leading-7" key={i}><span className="mr-2 text-sm text-slate-600 dark:text-slate-400"><ClaimLabel claim={c} /></span>{c.text}<References claim={c} sources={sources} /></p>)}
              </section>
            );
          })}
          <EventTimeline claims={claims} sources={sources} />
          {history.length > 0 && (
            <details className="mt-10 border-y border-black/15 py-4 dark:border-white/20">
              <summary className="cursor-pointer font-semibold">요약 변경 이력 · {history.length}건</summary>
              <ol className="mt-3 space-y-3 text-sm">{history.map(h => <li key={h.version}>{formatTime(h.publishedAt)} · {reasons[h.reason]}</li>)}</ol>
            </details>
          )}
          {related.length > 0 && <section className="mt-9"><h2 className="text-xl font-bold">관련 사건</h2>
            {related.map(r => <Link key={r.id} href={`/events/${r.id}`} className="mt-4 block text-[#0066cc] hover:underline dark:text-blue-300">{r.title} →</Link>)}
          </section>}
        </div>
      </div>
    </main>
  );
}
