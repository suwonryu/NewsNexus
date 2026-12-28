import { sitemapEnabled } from '../src/lib/newsRelease';
import type { MetadataRoute } from 'next';
import { getSiteUrl } from '../src/lib/siteUrl';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
      },
    ],
    host: siteUrl,
    sitemap: sitemapEnabled()
      ? [siteUrl + '/sitemap.xml', siteUrl + '/sitemap-current.xml']
      : siteUrl + '/sitemap.xml',
  };
}
