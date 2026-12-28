import type { Metadata } from 'next';
import type { NewsEvent } from '../types/event';
import type { Edition } from '../services/editions';
import { indexing } from './newsRelease';
import { getSiteUrl } from './siteUrl';
import { DEFAULT_OG_IMAGE, SITE_NAME } from './siteMetadata';

export function eligibleEvent(e: NewsEvent) {
  return e.confidence === 'HIGH' && e.claims.every(c => c.status === 'CONFIRMED') &&
    e.claims.filter(c => c.kind === 'KEY').length >= 2;
}

// A populated news desk can stand on its own even when individual reports
// are provisional. Only evaluate the cards visible on the canonical feed.
export function eligibleFeed(cards: readonly {title:string; summary:string; sourceCount:number; confidence:string}[]) {
  const reports = cards.filter(card => card.confidence !== 'LOW' && card.sourceCount >= 2 &&
    card.summary.trim() && card.summary.trim() !== card.title.trim());
  return new Set(reports.map(card => card.title.trim())).size >= 2;
}

export function eligibleEdition(e: Edition) {
  return e.complete === true && e.items.length >= 2 && e.items.every(i => i.status !== 'DISPUTED');
}

export function newsMetadata(path: string, title: string, description: string, eligible: boolean, updated?: number): Metadata {
  const canonical = getSiteUrl() + path;
  return {
    title, description, alternates: {canonical}, robots: {index: indexing() && eligible, follow:true},
    openGraph: {url:canonical, title, description, siteName:SITE_NAME, locale:'ko_KR', images:[DEFAULT_OG_IMAGE],
      ...(updated ? {type:'article' as const, modifiedTime:new Date(updated).toISOString()} : {type:'website' as const})},
    twitter: {card:'summary_large_image', title, description, images:[DEFAULT_OG_IMAGE.url]},
  };
}

export function newsGraph(path: string, title: string, parent: [string,string], content: object, collection = false) {
  const root = getSiteUrl();
  const url = root + path;
  const graph = [
    {'@type':collection ? 'CollectionPage' : 'WebPage', '@id':url, url, name:title, inLanguage:'ko-KR',
      mainEntity:content, breadcrumb:{'@id':url+'#breadcrumb'}},
    {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:
      [[SITE_NAME,'/'],parent,[title,path]].filter(([,p],i) => i !== 1 || p !== path)
        .map(([name,p],i) => ({'@type':'ListItem',position:i+1,name,item:root+p}))},
  ];
  return JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c');
}

export function eventGraph(e: NewsEvent) {
  const cited = new Set(e.claims.flatMap(c => c.sources));
  const first = e.history?.find(h => h.version === 1 && h.reason === 'INITIAL' && h.publishedAt <= e.updatedAt);
  return newsGraph('/events/'+e.id,e.title,['사건 모아보기','/events'],{
    '@type':'Article',headline:e.title,
    ...(first ? { datePublished: new Date(first.publishedAt).toISOString() } : {}),
    dateModified:new Date(e.updatedAt).toISOString(),
    description:e.claims.find(c => c.kind === 'KEY')?.text,
    citation:e.sources.filter(s => cited.has(s.id)).map(s => ({'@type':'CreativeWork',name:s.title,url:s.link})),
  });
}

export function collectionGraph(path:string,title:string,archive:string,items:{path:string;title:string}[]) {
  return newsGraph(path,title,[archive === '/events' ? '사건 모아보기' : '종합 브리핑',archive],{'@type':'ItemList',itemListElement:
    items.map((item,i) => ({'@type':'ListItem',position:i+1,url:getSiteUrl()+item.path,name:item.title}))},true);
}
