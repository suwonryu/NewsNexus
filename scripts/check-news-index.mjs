// Run against a local production build with synthetic data. Never follow redirects off the fixture.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
const local = new URL(process.argv[2]);
assert(['localhost','127.0.0.1'].includes(local.hostname));
const origin = new URL(process.argv[3] || 'https://news.kabang.app').origin;
const times = [];
async function read(path) {
  const url = new URL(path, local);
  assert.equal(url.origin,local.origin);
  const start = performance.now();
  const response = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,200,path);
  const body = await response.text();
  times.push(performance.now()-start);
  return body;
}
const locations = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=> {
  const value = m[1].replaceAll('&amp;','&');
  assert.equal(new URL(value).origin,origin);
  return new URL(value).pathname;
});
for (const path of ['/', '/events', '/briefings/daily', '/briefings/daily/2026-12-19']) {
  const html = await read(path);
  const head = html.split('</head>')[0];
  assert.match(head, /<meta name="robots" content="index, follow"/, path+' robots in head');
  assert(head.includes('rel="canonical" href="'+new URL(path,origin).href.replace(/\/$/,'')+'"') ||
    (path==='/' && head.includes('rel="canonical" href="'+origin+'/"')),path+' canonical in head');
  assert.match(html.split('<div hidden id=')[0], /<h1[ >]/, path+' server-rendered heading');
  assert(!html.includes('뉴스를 불러오고 있습니다.'),path+' loading shell');
}
const index = locations(await read('/sitemap.xml'));
assert(index.includes('/sitemap/0'));
const shards = index.filter(path => path.startsWith('/sitemap/general-'));
assert(shards.length > 0, 'No active general shards');
const seen = new Set();
for (const shard of shards) {
  const paths = locations(await read(shard));
  assert(paths.length > 0 && paths.length <= 500);
  for (const path of paths) {
    assert(!seen.has(path),'duplicate '+path);
    seen.add(path);
    const html = await read(path);
    const tags = [...html.matchAll(/<(?:meta|link) [^>]+>/g)].map(m=>m[0]);
    for(const [key,field,value] of [['rel="canonical"','href',origin+path],
        ['property="og:url"','content',origin+path],['name="robots"','content','index, follow']]) {
      const matching = tags.filter(t=>t.includes(key));
      assert.equal(matching.length,1,path+' '+key);
      assert(matching[0].includes(field+'="'+value+'"'),path+' '+matching[0]);
    }
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.equal(graph[0].url,origin+path);
    assert.equal(graph[0].mainEntity['@type'],path.startsWith('/events/')?'Article':'ItemList');
    assert.equal(graph[1]['@type'],'BreadcrumbList');
  }
}
times.sort((a,b)=>a-b);
console.log({shards:shards.length,urls:seen.size,requests:times.length,p95ms:Math.ceil(times[Math.ceil(times.length*.95)-1])});
