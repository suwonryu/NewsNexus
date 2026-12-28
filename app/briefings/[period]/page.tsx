import Link from 'next/link';
import { collectionGraph, eligibleEdition, newsMetadata } from '../../../src/lib/newsSeo';
import { notFound } from 'next/navigation';
import { readEditions } from '../../../src/services/newsPages';
import { periodLabels } from '../../../src/services/editions';
import { EditionNav, EditionTeaser, EditionError } from '../../../src/components/EditionViews';

export const dynamic = 'force-dynamic';
const read = (period: string, before?: string) => readEditions(period, undefined, before);
type Props = {params: Promise<{period: string}>; searchParams: Promise<{before?: string}>};

export async function generateMetadata({params,searchParams}: Props) {
  const {period} = await params;
  const query = await searchParams;
  const result = await read(period,query.before);
  if (result.state !== 'ready' || (period !== 'daily' && period !== 'weekly')) return {robots:{index:false}};
  const label = periodLabels[period];
  return newsMetadata('/briefings/'+period+(query.before?'?before='+query.before:''),
    label+' 종합 브리핑 모아보기'+(query.before?' · '+query.before+' 이전':''),
    label+' 주요 사건과 후속 보도, 정정 내역을 날짜별로 확인하세요.',
    !Object.keys(query).length && result.editions.length >= 2 && result.editions.slice(0,10).every(eligibleEdition));
}

export default async function Archive({params, searchParams}: Props) {
  const {period} = await params;
  const {before} = await searchParams;
  if (period !== 'daily' && period !== 'weekly') notFound();
  const result = await read(period,before);
  if (result.state === 'unavailable') return <EditionError />;
  if (result.state !== 'ready') notFound();
  const list = result.editions;
  if (before && !list.length) notFound();
  return <main className="news-page news-page--read">
    {list.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:collectionGraph(
      '/briefings/'+period+(before?'?before='+before:''),periodLabels[period]+' 종합 브리핑 모아보기','/briefings/'+period,
      list.slice(0,10).map(e => ({path:'/briefings/'+period+'/'+e.startDate,title:e.items[0].title})))}} />}
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="page-title">{periodLabels[period]} 종합 브리핑</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">주요 사건과 후속 보도를 날짜별로 살펴보세요.</p>
      </div>
      <EditionNav period={period} />
    </header>
    {before && <Link href={'/briefings/' + period} className="ui-text-link">← 최신 브리핑으로</Link>}
    {list.length ? (
      <div className="news-panel divide-y divide-slate-200 px-4 dark:divide-white/15 sm:px-5">
        {list.slice(0,10).map(e => <EditionTeaser key={e.startDate} edition={e} />)}
      </div>
    ) : (
      <div className="news-panel p-5">
        <h2 className="section-title">공개된 {periodLabels[period]} 브리핑이 없습니다</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">최신 사건과 기사에서 현재 흐름을 확인할 수 있습니다.</p>
        <div className="mt-3 flex flex-wrap gap-2"><Link href="/events" className="ui-action ui-action-primary">최신 사건</Link><Link href="/explore" className="ui-action">이슈 탐색</Link></div>
      </div>
    )}
    {list.length > 10 && <Link className="ui-action mt-4"
      href={'/briefings/' + period + '?before=' + list[9].startDate}>더 이전 브리핑 →</Link>}
  </main>;
}
