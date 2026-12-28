import { NextRequest, NextResponse } from 'next/server';
import { getSiteUrl } from './src/lib/siteUrl';
import { getEvent, getEventFeed } from './src/services/events';
import { eventPage, eventPagePath, eventPageSize } from './src/lib/newsRoutes';
import { forwardSnapshot, snapshotHeader } from './src/lib/newsSnapshot';
import { getEditions } from './src/services/editions';

function failure(status: 404 | 503) {
  const message = status === 503 ? '뉴스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' : '공개된 뉴스를 찾을 수 없습니다.';
  return new NextResponse(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${message}</title><main style="max-width:44rem;margin:15vh auto;padding:1rem;font:1rem/1.7 system-ui"><h1 style="font-size:1.4rem">${message}</h1><a href="/">홈으로 돌아가기</a></main></html>`, {
    status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex', ...(status === 503 ? {'Retry-After':'60'} : {}) },
  });
}

// Resolve status before the App Router can stream a 200 loading shell.
export async function middleware(request: NextRequest) {
  const stage = process.env.NEWS_READ_STAGE;
  const { pathname, searchParams } = request.nextUrl;
  const [, kind, key, date] = pathname.split('/');
  const news = kind === 'events' || kind === 'briefings';
  const enabled = process.env.NEWS_EVENTS_ENABLED === 'true';
  if (news && (!enabled || (kind === 'briefings' && process.env.NEWS_EDITIONS_ENABLED !== 'true'))) {
    return failure(404);
  }
  const headers = new Headers(request.headers);
  headers.delete(snapshotHeader);
  const partial = enabled && (stage === '5' || stage === '25');
  let bucket: string | undefined;
  if (partial && !/^(0|[1-9]\d?)$/.test(request.cookies.get('news_rollout')?.value ?? '')) {
    bucket = String(Math.floor(Math.random() * 100));
    request.cookies.set('news_rollout', bucket);
    headers.set('cookie', request.headers.get('cookie') ?? '');
  }

  function next(data?: unknown, path?: string) {
    const forwarded = path ? forwardSnapshot(headers, path, data) : headers;
    const response = NextResponse.next({ request: { headers: forwarded } });
    if (bucket) response.cookies.set('news_rollout', bucket, {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: 2592000,
      secure: request.nextUrl.protocol === 'https:',
    });
    if (partial) response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
  if (!news) return partial ? next() : NextResponse.next();
  if (stage !== undefined && !['5','25','100'].includes(stage) &&
      !(stage === 'internal' && process.env.NEWS_INTERNAL_PREVIEW === 'true')) return failure(404);

  if (kind === 'events') {
    if (!key) {
      const pages = searchParams.getAll('page');
      const page = eventPage(pages[0]);
      if (!page || pages.length > 1) return failure(404);
      if (pages[0] === '1') {
        const canonical = new URL('/events', getSiteUrl());
        searchParams.forEach((v,k) => { if (k !== 'page' && k !== '_rsc') canonical.searchParams.append(k,v); });
        return NextResponse.redirect(canonical, 308);
      }
      const cards = await getEventFeed(page, eventPageSize);
      if (!cards) return failure(503);
      if (page > 1 && !cards.length) return failure(404);
      return next(cards, eventPagePath(page));
    }
    const result = await getEvent(key);
    if (result.state === 'moved') return NextResponse.redirect(new URL('/events/' + result.id, getSiteUrl()), 308);
    if (result.state !== 'ready') return failure(result.state === 'missing' ? 404 : 503);
    return next(result.event, '/events/' + key);
  }

  const cursors = searchParams.getAll('before');
  if (!date && cursors.length > 1) return failure(404);
  const before = date ? undefined : cursors[0];
  const result = await getEditions(key, { date, before });
  if (result.state !== 'ready') return failure(result.state === 'missing' ? 404 : 503);
  if (before && !result.editions.length) return failure(404);
  return next(result.editions, '/briefings/' + key + (date ? '/' + date : before ? '?before=' + before : ''));
}

// The layout can be the first point of entry, even on a legacy article.
export const config = { matcher: ['/', '/explore', '/events', '/events/:id', '/briefings/:period',
  '/briefings/:period/:date', '/about', '/archive', '/briefing/:date', '/news/:id', '/topics/:slug'] };
