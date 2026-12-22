const assert = require('node:assert/strict');
const test = require('node:test');
const ts = require('typescript');
const { readFileSync } = require('node:fs');
const code = ts.transpileModule(readFileSync('src/services/editions.ts', 'utf8'), {
  compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;
function load(fetch, enabled=true) {
  const exports={};
  new Function('exports','fetch','process',code)(exports,fetch,{env:{
    NEWS_EDITIONS_ENABLED:String(enabled), NEWS_EVENTS_ENABLED:'true', KABANG_API_ROOT:'http://fixture/v2/kabang',
  }});
  return exports;
}
const item={id:'11111111-1111-1111-1111-111111111111', version:1, category:'사회', status:'REPORTED',
  title:'첫 소식',summary:'핵심 문장',change:'NEW'};
const edition={period:'weekly', startDate:'2026-12-14',endDate:'2026-12-20',revision:1,aiSelected:false,
  publishedAt:'2026-12-21T00:00:00Z',items:[item],categories:{사회:1},changes:{NEW:1}};
test('disabled editions and malformed dates make no requests',async()=>{
  let calls=0;
  const fetch=()=>{calls++};
  assert.deepEqual(await load(fetch,false).latestEditions(),[]);
  for (const date of ['2026-02-30','2026-12-15','../home']) {
    assert.equal((await load(fetch).getEditions('weekly',{date})).state,'missing');
  }
  assert.equal(calls,0);
});
test('home archive and date share the reviewed pair and bypass caches',async()=>{
  const api=load(async(url,options)=>{
    assert.equal(options.cache,'no-store');
    assert.ok(url.startsWith('http://fixture/v2/news/briefings'));
    return Response.json(url.includes('daily')?[]:url.includes('?')?[edition]:edition);
  });
  assert.deepEqual(await api.latestEditions(),[edition]);
  assert.deepEqual(await api.getEditions('weekly'),await api.getEditions('weekly',{date:edition.startDate}));
});
test('duplicates unsafe links wrong dates and inconsistent stats fail closed',async()=>{
  for (const bad of [{items:[item,item]}, {items:[{...item,id:'../news'}]}, {endDate:'2026-12-22'},
      {changes:{NEW:2}},{startDate:'2026-12-07',endDate:'2026-12-13'}]) {
    const api=load(async()=>Response.json({...edition,...bad}));
    assert.equal((await api.getEditions('weekly',{date:edition.startDate})).state,'unavailable');
  }
});
test('archive outage leaves home available and distinguishes 404',async()=>{
  assert.deepEqual(await load(async()=>{throw Error()}).latestEditions(),[]);
  for(const status of [404,503]) assert.equal((await load(async()=>new Response('',{status})).getEditions('daily')).state,
    status===404?'missing':'unavailable');
});
