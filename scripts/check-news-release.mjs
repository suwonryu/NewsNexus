// Test only the local synthetic fixture. No production URLs or redirects are followed.
import assert from 'node:assert/strict';
const event = '/events/11111111-1111-1111-1111-11111111111';
const get = (port,path,cookie) => fetch('http://127.0.0.1:'+port+path,{
  redirect:'manual',headers:cookie===undefined?{}:{cookie:'news_rollout='+cookie},signal:AbortSignal.timeout(10000),
});
for (const [port,cutoff] of [[42178,0],[42176,100],[42179,5],[42177,25],[42180,100]]) {
  const state=await (await get(port,'/api/news-release')).json();
  assert.equal(state.stage,port===42176?'internal':cutoff===0?'shadow':String(cutoff));
  assert.equal(state.indexing,port===42180);
  assert.equal(state.sitemap,port===42180);
  for (const bucket of [0,4,5,24,25,99]) {
    const home = await get(port,'/',bucket);
    assert.equal(home.status,200);
    const html = await home.text();
    assert.equal(html.includes('id="editions-heading"'),bucket<cutoff);
    const menu = html.match(/<nav aria-label="주요 메뉴"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert(menu);
    for (const path of ['/events','/briefings/daily','/briefings/weekly'])
      assert.equal(menu.includes('href="'+path+'"'),bucket<cutoff,port+' '+bucket+' '+path);
    if (cutoff===5 || cutoff===25) assert.match(home.headers.get('cache-control'),/private/);
  }
  assert.equal((await get(port,'/events')).status,cutoff===0?404:200);
  const current = await get(port,'/sitemap-current.xml');
  assert.equal(current.status,port===42180?200:404);
  if (port===42180) {
    const urls=await current.text();
    assert.match(urls, /<loc>https:\/\/news\.kabang\.app\/events<\/loc>/);
    assert(!urls.includes('/events/'));
    assert(urls.includes('/briefings/daily/2026-12-19'));
  }
  const page=await get(port,event+'0');
  assert.equal(page.status,cutoff===0?404:200);
  if(cutoff) assert((await page.text()).includes('name="robots" content="'+(port===42180?'index':'noindex')+', follow"'));
  assert.equal((await (await get(port,'/sitemap.xml')).text()).includes('/sitemap/general-'),port===42180);
}
for (const port of [42179,42177]) {
  const firstView=await get(port,'/events','invalid');
  const bucket=/news_rollout=(\d{1,2});/.exec(firstView.headers.get('set-cookie') ?? '');
  assert(bucket, 'first visit must set a bucket');
  assert.equal((await firstView.text()).includes('href="/briefings/daily"'),Number(bucket[1])<(port===42179?5:25));
  const repeat=await get(port,'/',bucket[1]);
  assert.equal(repeat.headers.has('set-cookie'),false);
}
const first = await get(42180,'/events?page=1');
assert.equal(first.status,308);
assert.equal(new URL(first.headers.get('location')).pathname,'/events');
assert.equal(new URL(first.headers.get('location')).search,'');
for (const path of ['/events?page=2','/events?page=0','/events?page=2&page=1','/events?page=10002',
  '/briefings/daily?before=2020-01-01','/briefings/daily?before=2026-12-20&before=2026-12-19']) {
  const res = await get(42180,path);
  assert.equal(res.status,404,path);
  assert.equal(res.headers.get('x-robots-tag'),'noindex');
}
const resetCalls = async () => (await get(42182,'/counts')).json();
await resetCalls();
for (const path of ['/events',event+'0','/briefings/daily','/briefings/weekly/2026-12-07']) {
  const response=await fetch('http://127.0.0.1:42180'+path,{
    headers:{'x-news-page-data':btoa(JSON.stringify([path,[]]))},
  });
  assert.equal(response.status,200,path);
  assert.equal(response.headers.has('x-news-page-data'),false);
  assert.equal(response.headers.has('x-middleware-request-x-news-page-data'),false);
  const html=await response.text();
  assert(html.includes('시범 운행'),path);
  if(path==='/events'){
    assert(html.includes('rel="canonical" href="https://news.kabang.app/events"'));
    assert(html.includes('property="og:url" content="https://news.kabang.app/events"'));
    assert(html.includes('name="robots" content="index, follow"'));
    assert(html.includes('"@type":"ItemList"'));
  }
  const calls=await resetCalls();
  assert.deepEqual(Object.values(calls),[1],path+' '+JSON.stringify(calls));
}
const fullWeek=await get(42180,'/briefings/weekly/2026-12-14');
assert.equal(fullWeek.status,200);
assert.match(await fullWeek.text(),/edition-item-23/);
assert.deepEqual(Object.values(await resetCalls()),[1],'24-item weekly read');
const large = await get(42180,event+'7');
assert.equal(large.status,200);
assert.match(await large.text(),/대용량 근거 기사/);
assert.deepEqual(Object.values(await resetCalls()),[2],'oversized data must use a fresh API read');
const merged=await get(42180,event+'3');
assert.equal(merged.status,308);
assert.equal(new URL(merged.headers.get('location')).pathname,event+'0');
assert.equal((await get(42180,event+'5')).status,404);
for(const path of ['/events?ref=feed',event+'2',event+'0?ref=feed','/briefings/daily?before=2026-12-19']) {
  assert.match(await (await get(42180,path)).text(),/name="robots" content="noindex/);
}
try {
  assert.equal((await (await get(42182,'/fault?on')).json()).down,true);
  for(const path of ['/sitemap-current.xml','/sitemap.xml','/sitemap/general-events-2026-12-0','/events',event+'0','/briefings/daily']) {
    const failed=await get(42180,path);
    assert.equal(failed.status,503,path);
    assert.match(failed.headers.get('cache-control'),/no-store/);
    assert(Number(failed.headers.get('retry-after'))>0);
  }
  const home=await get(42180,'/');
  assert.equal(home.status,200);
  assert.doesNotMatch(await home.text(),/id="editions-heading"/);
} finally {
  await get(42182,'/fault');
}
assert.equal((await get(42180,'/sitemap.xml')).status,200);
console.log('Release stages, metadata, status codes, fallback and recovery passed');
