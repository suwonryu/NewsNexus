// Test only the local synthetic fixture. No production URLs or redirects are followed.
import assert from 'node:assert/strict';
const event = '/events/11111111-1111-1111-1111-11111111111';
const get = (port,path,cookie) => fetch('http://127.0.0.1:'+port+path,{
  redirect:'manual',headers:cookie===undefined?{}:{cookie:'news_rollout='+cookie},signal:AbortSignal.timeout(10000),
});
for (const [port,cutoff] of [[42178,0],[42179,5],[42177,25],[42180,100]]) {
  for (const bucket of [0,4,5,24,25,99]) {
    const home = await get(port,'/',bucket);
    assert.equal(home.status,200);
    assert.equal((await home.text()).includes('id="editions-heading"'),bucket<cutoff);
  }
  const page=await get(port,event+'0');
  assert.equal(page.status,cutoff===0?404:200);
  if(cutoff) assert((await page.text()).includes('name="robots" content="'+(cutoff===100?'index':'noindex')+', follow"'));
  assert.equal((await (await get(port,'/sitemap.xml')).text()).includes('/sitemap/general-'),cutoff===100);
}
const merged=await get(42180,event+'3');
assert.equal(merged.status,308);
assert.equal(new URL(merged.headers.get('location')).pathname,event+'0');
assert.equal((await get(42180,event+'5')).status,404);
for(const path of [event+'2',event+'0?ref=feed','/briefings/daily?before=2026-12-19']) {
  assert.match(await (await get(42180,path)).text(),/name="robots" content="noindex/);
}
try {
  assert.equal((await (await get(42182,'/fault?on')).json()).down,true);
  for(const path of ['/sitemap.xml','/sitemap/general-events-2026-12-0',event+'0','/briefings/daily']) {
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
