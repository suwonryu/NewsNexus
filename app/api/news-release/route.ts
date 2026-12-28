import { indexing, sitemapEnabled } from '../../../src/lib/newsRelease';

export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json({release:process.env.NEWS_RELEASE_ID, stage:process.env.NEWS_READ_STAGE,
    events: process.env.NEWS_EVENTS_ENABLED === 'true',
    editions: process.env.NEWS_EDITIONS_ENABLED === 'true', indexing: indexing(),
    sitemap: sitemapEnabled()}, {headers:{'Cache-Control':'no-store'}});
}
