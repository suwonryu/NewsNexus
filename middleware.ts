import { NextRequest, NextResponse } from 'next/server';
import { getSiteUrl } from './src/lib/siteUrl';
import { getEvent } from './src/services/events';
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
  if (!stage || process.env.NEWS_EVENTS_ENABLED !== 'true') return NextResponse.next();
  const {pathname, searchParams} = request.nextUrl;
  if (pathname === '/' || pathname === '/explore') {
    if (stage !== '5' && stage !== '25') return NextResponse.next();
    const value = request.cookies.get('news_rollout')?.value;
    if (value && /^(0|[1-9]\d?)$/.test(value)) return NextResponse.next();
    const bucket = String(Math.floor(Math.random() * 100));
    request.cookies.set('news_rollout', bucket);
    const response = NextResponse.next({request:{headers:request.headers}});
    response.cookies.set('news_rollout', bucket, {httpOnly:true, sameSite:'lax', path:'/', maxAge:2592000,
      secure:request.nextUrl.protocol === 'https:'});
    return response;
  }
  if (!['5','25','100'].includes(stage) &&
      !(stage === 'internal' && process.env.NEWS_INTERNAL_PREVIEW === 'true')) return failure(404);
  const [, kind, key, date] = pathname.split('/');
  const result = kind === 'events' ? await getEvent(key) : await getEditions(key,
    date ? {date} : {before:searchParams.get('before') ?? undefined});
  if (result.state === 'moved') return NextResponse.redirect(new URL('/events/' + result.id, getSiteUrl()), 308);
  if (result.state !== 'ready') return failure(result.state === 'missing' ? 404 : 503);
  return NextResponse.next();
}

export const config = {matcher: ['/', '/explore', '/events/:id', '/briefings/:period', '/briefings/:period/:date']};
