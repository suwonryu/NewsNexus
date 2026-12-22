const assert = require('node:assert/strict');
const test = require('node:test');
const ts = require('typescript');
const { readFileSync } = require('node:fs');

const code = ts.transpileModule(readFileSync('src/services/events.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
function load(fetch, enabled = true) {
  const exports = {};
  new Function('exports','fetch','process',code)(exports,fetch,{
    env: { NEWS_EVENTS_ENABLED: String(enabled), KABANG_API_ROOT: 'https://fixture.test/v2/kabang' },
  });
  return exports;
}
const id = '12345678-1234-4321-abcd-123456789012';
const source = 'a'.repeat(64);
const claim = {text:'기사 내용',sources:[source],status:'REPORTED'};
const event = {id, version:1, confidence:'MEDIUM',title:claim.text,updatedAt:1700000000000,
  sources:[{id:source,title:'기사 제목',publisher:'example.org',link:'https://example.org/1',revision:1}],
  claims:[{...claim,kind:'HEADLINE'},{...claim,kind:'KEY'}],related:[],history:[]};
const items = [{representativeArticleId:9},{representativeArticleId:10}];

test('disabled or malformed IDs make no requests', async () => {
  let calls=0;
  const off=load(()=>{calls++},false);
  assert.deepEqual(await off.getEvent(id),{state:'missing'});
  assert.equal(await off.withEventLinks(items),items);
  await load(()=>{calls++}).getEvent('../../new');
  assert.equal(calls,0);
});

test('event links are batched, server-approved and safe to omit', async () => {
  const api=load(async (url,options)=>{
    assert.equal(url,'https://fixture.test/v2/news/events/links?articles=9,10');
    assert.equal(options.cache,'no-store');
    return {ok:true,json:async()=>({9:id,10:'https://example.org/'})};
  });
  assert.deepEqual(await api.withEventLinks(items),[{...items[0],eventId:id},items[1]]);
  assert.equal(await load(async()=>{throw Error()}).withEventLinks(items),items);
});

test('detail requires original links and every cited article',async()=>{
  const api=load(async()=>({ok:true,json:async()=>event}));
  assert.equal((await api.getEvent(id)).state,'ready');
  assert.equal(api.validEvent({...event,sources:[{...event.sources[0],link:'javascript:alert(1)'}]},id),false);
  assert.equal(api.validEvent({...event,claims:[event.claims[0],{...event.claims[1],sources:['x']}]},id),false);
  assert.equal(api.validEvent({...event,claims:[event.claims[0],{...event.claims[1],status:'CONFIRMED'}]},id),false);
});

test('missing, unavailable and merged events are distinct and redirects stay local',async()=>{
  const other=id.replace('12345678','87654321');
  const state=async(status,location)=>load(async()=>({status,headers:new Headers({location})})).getEvent(id);
  assert.equal((await state(404)).state,'missing');
  assert.equal((await state(503)).state,'unavailable');
  assert.equal((await state(308,'https://example.org/'+other)).state,'unavailable');
  assert.deepEqual(await state(308,'/v2/news/events/'+other),{state:'moved',id:other});
});

test('public feed uses bounded pages and distinguishes outages from no publications', async () => {
  const card = {id, title:'사건', summary:'핵심', confidence:'MEDIUM', updatedAt:1700000000000, articleCount:3, sourceCount:2};
  const api = load(async (url, options) => {
    assert.equal(url,'https://fixture.test/v2/news/events?limit=13&offset=12');
    assert.equal(options.cache,'no-store');
    return Response.json([card]);
  });
  assert.deepEqual(await api.getEventFeed(2), [card]);
  assert.deepEqual(await load(async()=>Response.json([])).getEventFeed(), []);
  for (const data of [[card,card], [{...card,id:'../bad'}], [{...card,sourceCount:4}], {}]) {
    assert.equal(await load(async()=>Response.json(data)).getEventFeed(), null);
  }
  assert.equal(await load(async()=>new Response(null,{status:503})).getEventFeed(),null);
  let calls=0;
  await load(()=>calls++, false).getEventFeed();
  await load(()=>calls++).getEventFeed(-1);
  assert.equal(calls,0);
});
