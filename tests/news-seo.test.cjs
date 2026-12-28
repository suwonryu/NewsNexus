const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const active = { NEWS_READ_STAGE:'100', NEWS_INDEX_ENABLED:'true', NEWS_SITEMAP_ENABLED:'true',
  NEWS_EVENTS_ENABLED:'true', NEWS_EDITIONS_ENABLED:'true', NEXT_PUBLIC_SITE_URL:'https://news.kabang.app' };

function load(file, env = active, fetch = async()=>{throw Error('offline')}) {
  const code = ts.transpileModule(fs.readFileSync(file+'.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const exports = {};
  const local = name => load(path.resolve(path.dirname(file),name),env,fetch);
  new Function('exports','require','process','fetch',code)(exports,local,{env},fetch);
  return exports;
}
const id='11111111-1111-1111-1111-111111111110';
const release='src/lib/newsRelease', seo='src/lib/newsSeo', feed='src/services/publicUrls';
test('discovery is stable across percentage stages and indexing requires full release',()=>{
  const {rollout}=load(release);
  for(const stage of ['shadow','internal','5','25','100','invalid']){
    const selected=Array.from({length:100},(_,i)=>rollout(stage,i)).filter(Boolean);
    assert.equal(selected.length,Number(stage)||0);
    assert.equal(load(release,{...active,NEWS_READ_STAGE:stage}).sitemapEnabled(),stage==='100');
  }
  assert.equal(load(release,{...active,NEWS_INTERNAL_PREVIEW:'true'}).rollout('internal',0),true);
  assert.equal(load(release,{...active,NEWS_INDEX_ENABLED:'false'}).sitemapEnabled(),false);
  assert.equal(load(release,{}).indexing(),false);
});
test('only complete high confidence pages qualify and structured data cannot end the script',()=>{
  const {eligibleEvent,eligibleEdition,eventGraph,newsMetadata}=load(seo);
  const title='보도 </script><script>alert(1)</script>';
  const claim={kind:'KEY',status:'CONFIRMED',text:title,sources:['source']};
  const e={id,title,updatedAt:1700000000000,claims:[claim,{...claim,text:'두 번째 문장'}],confidence:'HIGH',
    sources:[{id:'source',link:'https://example.org',title},{id:'uncited',link:'https://uncited.test'}]};
  assert.equal(eligibleEvent(e),true);
  assert.equal(eligibleEvent({...e,confidence:'LOW'}),false);
  assert.equal(eligibleEvent({...e,claims:[claim]}),false);
  assert.equal(eligibleEdition({complete:false,items:[claim,claim]}),false);
  assert.equal(eligibleEdition({complete:true,items:[claim,{status:'DISPUTED'}]}),false);
  const graph=eventGraph(e);
  assert.doesNotMatch(graph,/<|uncited/);
  assert.equal(JSON.parse(graph)['@graph'][0].mainEntity.headline,title);
  assert.equal(JSON.parse(graph)['@graph'][0].mainEntity.datePublished,undefined);
  const history=[{version:1,reason:'INITIAL',publishedAt:e.updatedAt-1000}];
  assert.equal(JSON.parse(eventGraph({...e,history}))['@graph'][0].mainEntity.datePublished,
    new Date(history[0].publishedAt).toISOString());
  const meta=newsMetadata('/events/'+id,title,'요약',true);
  assert.equal(meta.openGraph.url,meta.alternates.canonical);
  assert.equal(meta.robots.index,true);
});
test('shards exclude invalid URLs, duplicates, wrong KST months and failed responses',async()=>{
  const row={path:'/events/'+id,lastmod:'2026-12-31T15:00:00Z'};
  const request=body=>load(feed,active,async()=>Response.json(body)).publicEntries('general-events-2027-01-0');
  assert.equal((await request([row]))[0].path,row.path);
  for(const rows of [[],[row,row],[{...row,path:'/news/12'}],[{...row,lastmod:'2026-12-31T14:00:00Z'}]])
    await assert.rejects(request(rows));
  await assert.rejects(load(feed).publicShards());
  for (const ids of [['events-2026-12-1'], ['events-2026-12-0','events-2026-12-2'],
    ['weekly-2026-12-1'], ['events-2026-12-0','events-2026-12-0']]) {
    await assert.rejects(load(feed,active,async()=>Response.json(ids)).publicShards());
  }
  const unordered=['events-2026-12-1','events-2026-12-0'];
  assert.deepEqual(await load(feed,active,async()=>Response.json(unordered)).publicShards(),
    unordered.map(id=>'general-'+id));
  for (const lastmod of ['2026-12-31T24:00:00Z','2026-12-31T15:00Z','2026-12-31T15:00:00.Z']) {
    await assert.rejects(request([{...row,lastmod}]));
  }
  assert.deepEqual(await load(feed,{}).publicShards(),[]);
  const missing=load(feed,active,async()=>new Response(null,{status:404}));
  assert.deepEqual(await missing.publicEntries('general-events-2027-01-4'),[]);
});

test('event collection needs distinct, substantive multi-source reports', () => {
  const {eligibleFeed} = load(seo);
  const a = { title:'첫 보도', summary:'사건의 배경', sourceCount:2, confidence:'MEDIUM' };
  const b = {...a, title:'새 보도'};
  assert(eligibleFeed([a,b]));
  for (const other of [a,{...b,summary:b.title},{...b,confidence:'LOW'},{...b,sourceCount:1}]) {
    assert.equal(eligibleFeed([a,other]),false);
  }
  assert.equal(load(seo,{...active,NEWS_READ_STAGE:'5'}).newsMetadata('/events','목록','설명',true).robots.index,false);
});
