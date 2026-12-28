const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const { readFileSync } = require('node:fs');

function load(name, env = {}) {
  const code = ts.transpileModule(readFileSync('src/lib/'+name+'.ts','utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function('exports','process','require',code)(exports, {env},require);
  return exports;
}

test('event collection accepts only canonical offsets within the public feed limit', () => {
  const {eventPage, eventPagePath, eventPageSize, maxEventPage} = load('newsRoutes');
  assert.equal(eventPage(), 1);
  assert.equal(eventPagePath(1), '/events');
  assert.equal(eventPagePath(2), '/events?page=2');
  assert.equal(eventPage('10001'),maxEventPage);
  assert.equal((maxEventPage-1)*eventPageSize,120000);
  for (const bad of ['','+1','00','1e2',' 1','0','1.0','10002',['1','1']])
    assert.equal(eventPage(bad),null);
});

test('header, home feed and edition links share feature switches', () => {
  for (const events of [true,false]) for (const editions of [true,false]) {
    const {newsSections} = load('newsRoutes',{
      NEWS_EVENTS_ENABLED:String(events),NEWS_EDITIONS_ENABLED:String(editions),
    });
    assert.deepEqual(newsSections(false),{events:false,editions:false});
    assert.deepEqual(newsSections(true),{events,editions:events && editions});
  }
});

test('request-only page data roundtrips Unicode and rejects forged, oversized or mismatched inputs', () => {
  const {forwardSnapshot, parseSnapshot, snapshotHeader} = load('newsSnapshot');
  const path='/events?page=2';
  const incoming=new Headers({[snapshotHeader]:'spoof','accept-language':'ko'});
  const item={title:'보도 <근거> 📰',summary:'한글\n후속 보도'};
  const passed=forwardSnapshot(incoming,path,[item]);
  assert.deepEqual(parseSnapshot(passed,path),[item]);
  assert.equal(passed.get('accept-language'),'ko');
  assert.equal(incoming.get(snapshotHeader),'spoof');
  assert.equal(parseSnapshot(passed,'/events'),undefined);
  assert.equal(parseSnapshot(incoming,path),undefined);
  const edition = '가나다라'.repeat(800);
  assert.equal(parseSnapshot(forwardSnapshot(incoming,path,edition),path),edition);
  assert.equal(forwardSnapshot(incoming,path,'가'.repeat(40000)).has(snapshotHeader),false);
  const random = require('node:crypto').randomBytes(9000).toString('base64');
  assert.equal(forwardSnapshot(incoming,path,random).has(snapshotHeader),false);
  const compressed = require('fflate').deflateSync(new TextEncoder().encode(JSON.stringify([path,'x'.repeat(100000)])));
  assert.equal(parseSnapshot(new Headers({[snapshotHeader]:'z'+Buffer.from(compressed).toString('base64')}),path),undefined);
  assert.equal(forwardSnapshot(new Headers({cookie:'a'.repeat(11000)}),path,item).has(snapshotHeader),false);
  assert.equal(forwardSnapshot(incoming,path,'x'.repeat(100000)).has(snapshotHeader),false);
});
