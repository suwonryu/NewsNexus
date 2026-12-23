import { cache } from 'react';
import { collectionGraph, eligibleEdition, newsMetadata } from '../../../../src/lib/newsSeo';
import { notFound } from 'next/navigation';
import { getEditions, periodLabels } from '../../../../src/services/editions';
import { EditionNav, EditionDetail, EditionError } from '../../../../src/components/EditionViews';

export const dynamic = 'force-dynamic';
const read = cache((period:string, date:string) => getEditions(period, {date}));
type Props = {params: Promise<{period:string; date:string}>; searchParams:Promise<Record<string,unknown>>};

export async function generateMetadata({params,searchParams}: Props) {
  const {period,date} = await params;
  const result = await read(period,date);
  if (result.state !== 'ready') return {robots:{index:false}};
  const e = result.editions[0];
  return newsMetadata('/briefings/'+period+'/'+date,
    date+' '+periodLabels[e.period]+' 종합 브리핑 · '+e.items[0].title, e.items[0].summary,
    eligibleEdition(e) && !Object.keys(await searchParams).length);
}

export default async function Detail({params}: Props) {
  const {period, date} = await params;
  const result = await read(period,date);
  if (result.state === 'unavailable') return <EditionError />;
  if (result.state !== 'ready' || !result.editions[0]) notFound();
  const edition = result.editions[0];
  return <main className="news-page news-page--read">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:collectionGraph(
      '/briefings/'+period+'/'+date, date+' '+periodLabels[edition.period]+' 종합 브리핑','/briefings/'+period,
      edition.items.map(i => ({path:'/events/'+i.id,title:i.title})))}} />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <a className="ui-text-link" href={'/briefings/' + edition.period}>← {periodLabels[edition.period]} 브리핑 목록</a>
      <EditionNav period={edition.period} />
    </div>
    <EditionDetail edition={edition} />
  </main>;
}
