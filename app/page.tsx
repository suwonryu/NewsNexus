import { newsSections } from '../src/lib/newsRoutes';
import { getEventFeed } from '../src/services/events';
import { showNewsLinks } from '../src/services/newsDiscovery';
import type { Metadata } from 'next';
import { NewsHome } from '../src/components/home/NewsHome';
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME } from '../src/lib/siteMetadata';
import { getSiteUrl } from '../src/lib/siteUrl';
import { latestEditions } from '../src/services/editions';
import { getHomeData } from '../src/services/home';
import { getPublishedTopics } from '../src/services/topics';

export const metadata: Metadata = {
  title: '오늘의 카카오뱅크 | 주요 사건과 일일·주간 뉴스 브리핑',
  description:
    '여러 언론사의 보도를 사건별로 모아 핵심 요약과 근거 기사, 후속 보도를 전합니다.',
  alternates: {
    canonical: getSiteUrl() + '/',
  },
  openGraph: {
    title: '최신 사건과 일일·주간 뉴스 브리핑',
    description:
      '여러 언론사의 보도를 사건별로 모아 핵심 요약과 근거 기사, 후속 보도를 전합니다.',
    url: getSiteUrl() + '/',
    siteName: SITE_NAME,
    locale: 'ko_KR',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function Page() {
  const sections = newsSections(await showNewsLinks());
  const [home, topics, editions, events] = await Promise.all([
    getHomeData(sections.events),
    getPublishedTopics(),
    sections.editions ? latestEditions() : [],
    sections.events ? getEventFeed(1, 4) : undefined,
  ]);
  const siteUrl = getSiteUrl();
  const featured = [
    ...editions.map(e => ({ url: siteUrl+'/briefings/'+e.period+'/'+e.startDate, name: e.items[0].title })),
    ...(home.latestReadyBriefing ? [{ url: siteUrl+'/briefing/'+home.latestReadyBriefing.date,
      name: home.latestReadyBriefing.displayHeadline }] : []),
  ];
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': siteUrl+'/#site',
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: 'ko-KR',
        url: `${siteUrl}/`,
      },
      {
        '@type': 'CollectionPage',
        url: siteUrl+'/', name: metadata.title, inLanguage: 'ko-KR',
        isPartOf: { '@id': siteUrl+'/#site' },
        ...(featured.length ? { mainEntity: { '@type': 'ItemList', itemListElement:
          featured.map((item,i) => ({ '@type':'ListItem', position:i+1, ...item })) } } : {}),
      },
      {
        '@type': 'Organization',
        name: SITE_NAME,
        url: `${siteUrl}/`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <NewsHome
        home={home}
        events={events}
        editions={editions}
        recentArticles={home.recentArticles}
        publishedTopicSlugs={topics.map((topic) => topic.slug)}
      />
    </>
  );
}
