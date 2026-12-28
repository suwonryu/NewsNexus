import { sitemapEnabled } from '../../src/lib/newsRelease';
import { eventPageSize } from '../../src/lib/newsRoutes';
import { eligibleEdition, eligibleFeed } from '../../src/lib/newsSeo';
import { getSiteUrl } from '../../src/lib/siteUrl';
import { getEditions, periods } from '../../src/services/editions';
import { getEventFeed } from '../../src/services/events';

export const dynamic = 'force-dynamic';

// A small, independently measurable Search Console submission. Only canonical
// landing pages and recent complete editions. Never guess a rolling lastmod.
export async function GET() {
  if (!sitemapEnabled()) return new Response('Not found', { status: 404 });
  const [cards, archives] = await Promise.all([
    getEventFeed(1, eventPageSize),
    process.env.NEWS_EDITIONS_ENABLED === 'true'
      ? Promise.all(periods.map(period => getEditions(period))) : [],
  ]);
  if (!cards || archives.some(a => a.state === 'unavailable')) {
    return new Response('Temporarily unavailable', {
      status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '300' },
    });
  }

  const paths = ['/', '/about', '/archive'];
  if (eligibleFeed(cards.slice(0, eventPageSize))) paths.push('/events');
  for (const archive of archives) {
    if (archive.state !== 'ready') continue;
    const visible = archive.editions.slice(0, 10);
    if (visible.length >= 2 && visible.every(eligibleEdition)) {
      paths.push('/briefings/' + visible[0].period);
    }
    for (const edition of visible.filter(eligibleEdition)) {
      paths.push('/briefings/' + edition.period + '/' + edition.startDate);
    }
  }
  const root = getSiteUrl();
  const urls = paths.map(path => '<url><loc>' + root + path + '</loc></url>').join('');
  return new Response('<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>', {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
