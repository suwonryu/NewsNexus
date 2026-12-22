import { cache } from 'react';
import { collectionGraph, eligibleEdition, newsMetadata } from '../../../src/lib/newsSeo';
import { notFound } from 'next/navigation';
import { getEditions, periodLabels } from '../../../src/services/editions';
import { EditionNav, EditionTeaser, EditionError } from '../../../src/components/EditionViews';

export const dynamic = 'force-dynamic';
const read = cache((period:string,before?:string) => getEditions(period,{before}));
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
  return <main className="mx-auto max-w-3xl px-5 pb-20 pt-6 sm:pt-10">
    {list.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:collectionGraph(
      '/briefings/'+period+(before?'?before='+before:''),periodLabels[period]+' 종합 브리핑 모아보기','/briefings/'+period,
      list.slice(0,10).map(e => ({path:'/briefings/'+period+'/'+e.startDate,title:e.items[0].title})))}} />}
    <EditionNav period={period} />
    <h1 className="mb-6 mt-4 text-3xl font-bold tracking-tight">{periodLabels[period]} 종합 브리핑 모아보기</h1>
    {!list.length && <p className="py-6">이 기간에 공개된 브리핑이 없습니다.</p>}
    <div className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-white/15 dark:border-white/15">
      {list.slice(0,10).map(e => <EditionTeaser key={e.startDate} edition={e} />)}
    </div>
    {list.length > 10 && <a className="inline-flex min-h-11 items-center font-semibold text-[#0066cc] dark:text-blue-300"
      href={'/briefings/' + period + '?before=' + list[9].startDate}>이전 브리핑 보기 →</a>}
  </main>;
}
