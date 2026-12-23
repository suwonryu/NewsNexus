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
      <main className="news-page news-page--read">
        <h1 className="page-title">사건 정보를 불러오지 못했습니다</h1>
        <p className="mt-3 leading-7">잠시 후 다시 시도해 주세요.</p>
        <div className="mt-5 flex gap-2">
          <a className="ui-action ui-action-primary" href={`/events/${id}`}>다시 불러오기</a>
          <Link className="ui-action" href="/events">사건 목록</Link>
        </div>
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
  const hasTimeline = claims.some(c => c.kind === 'UPDATE' || c.kind === 'CORRECTION');
  const hasBackground = claims.some(c => c.kind === 'BACKGROUND' || c.kind === 'ACTOR');
  return (
    <main className="news-page news-page--read">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:eventGraph(result.event)}} />
      <nav aria-label="현재 위치" className="flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
        <Link href="/events" className="ui-text-link">← 사건 모아보기</Link>
        <Link href="/explore" className="ui-text-link">이슈 탐색</Link>
      </nav>
      <header className="border-b border-black/15 pb-5 pt-2 dark:border-white/20">
        <div className="flex flex-wrap gap-2 text-sm font-semibold text-[#0066cc] dark:text-blue-300">
          <span>기사 {sources.length}건</span><span aria-hidden>·</span><ClaimLabel claim={heading} />
          {correction && <span>· 정정 반영</span>}
        </div>
        <h1 className="page-title mt-3 max-w-[940px] text-balance">{title}</h1>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] leading-5 text-slate-600 dark:text-slate-400">
          {firstReportedAt && <span>첫 보도 {formatTime(firstReportedAt)}</span>}
          <span>요약 갱신 {formatTime(updatedAt)}</span>
          <span>제목 근거 <References claim={heading} sources={sources} /></span>
        </div>
      </header>
      <nav aria-label="사건 상세 목차" className="section-nav mt-2 border-b border-slate-200 dark:border-white/15">
        <a href="#key-heading">핵심 요약</a>
        {hasBackground && <a href="#event-background">사건 배경</a>}
        {hasTimeline && <a href="#timeline-heading">진행 상황</a>}
        <a href="#sources">근거 기사 {sources.length}건</a>
        {related.length > 0 && <a href="#related-events">관련 사건</a>}
      </nav>
      <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div className="min-w-0">
          <section className="news-panel p-4 sm:p-5" aria-labelledby="key-heading">
            <h2 id="key-heading" className="section-title">핵심 요약</h2>
            {confidence === 'LOW' && <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-300">보도마다 설명이 다릅니다. 양쪽 근거를 함께 확인해 주세요.</p>}
            <ol className="mt-2 divide-y divide-black/10 dark:divide-white/15">
              {keys.map((claim, i) => (
                <li className="flex gap-3 py-4" key={i}>
                  <span className="w-6 shrink-0 whitespace-nowrap text-lg font-semibold tabular-nums text-[#0066cc] dark:text-blue-300" aria-hidden>0{i + 1}</span>
                  <div>
                    <div className="max-w-[75ch] text-base leading-7 sm:text-lg">{claim.text}</div>
                    <div className="mt-2 text-[13px] text-slate-600 dark:text-slate-400"><ClaimLabel claim={claim} /> <References claim={claim} sources={sources} /></div>
                  </div>
                </li>
              ))}
            </ol>
            <p className="text-[13px] leading-5 text-slate-600 dark:text-slate-400">AI가 작성하고 편집자가 검토한 요약입니다. 중요한 내용은 원문에서 확인해 주세요.</p>
          </section>
          <div id="event-background" className="mt-6 min-w-0">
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
              <details className="mt-6 border-y border-black/15 py-4 dark:border-white/20">
                <summary className="cursor-pointer font-semibold">요약 변경 이력 · {history.length}건</summary>
                <ol className="mt-3 space-y-3 text-sm">{history.map(h => <li key={h.version}>{formatTime(h.publishedAt)} · {reasons[h.reason]}</li>)}</ol>
              </details>
            )}
            {related.length > 0 && <section id="related-events" className="mt-6"><h2 className="section-title">관련 사건</h2>
              {related.map(r => <Link key={r.id} href={`/events/${r.id}`} className="mt-4 block text-[#0066cc] hover:underline dark:text-blue-300">{r.title} →</Link>)}
            </section>}
          </div>
        </div>
        <aside className="news-panel min-w-0 p-4 sm:p-5">
          <EventSources sources={sources} evidence={evidence} />
        </aside>
      </div>
    </main>
  );
}
