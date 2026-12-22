import { showNewsLinks } from '../src/services/newsDiscovery';
import type { Metadata } from 'next';
import { NewsHome } from '../src/components/home/NewsHome';
import { DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME } from '../src/lib/siteMetadata';
import { getSiteUrl } from '../src/lib/siteUrl';
import { latestEditions } from '../src/services/editions';
import { getHomeData } from '../src/services/home';
import { getPublishedTopics } from '../src/services/topics';

export const metadata: Metadata = {
  title: '카카오뱅크 뉴스 브리핑과 주요 이슈',
  description:
    '카카오뱅크 관련 뉴스를 이슈별로 묶고, 직접 영향과 다음 관찰 포인트를 매일 브리핑합니다.',
  alternates: {
    canonical: getSiteUrl() + '/',
  },
  openGraph: {
    title: '카카오뱅크 뉴스 브리핑과 주요 이슈',
    description:
      '카카오뱅크 관련 뉴스를 이슈별로 묶고, 직접 영향과 다음 관찰 포인트를 매일 브리핑합니다.',
    url: getSiteUrl() + '/',
    siteName: SITE_NAME,
    locale: 'ko_KR',
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
};

export default async function Page() {
  const discover = await showNewsLinks();
  const [home, topics, editions] = await Promise.all([
    getHomeData(discover),
    getPublishedTopics(),
    discover ? latestEditions() : [],
  ]);
  const siteUrl = getSiteUrl();
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: 'ko-KR',
        url: `${siteUrl}/`,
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
        editions={editions}
        recentArticles={home.recentArticles}
        publishedTopicSlugs={topics.map((topic) => topic.slug)}
      />
    </>
  );
}
