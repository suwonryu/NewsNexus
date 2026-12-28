const http=require('http');
const ids=Array.from({length:8},(_,i)=>'11111111-1111-1111-1111-11111111111'+i);
const sources=['a','b'].map((k,i)=>({id:k.repeat(64),title:'시험 근거 기사 '+(i+1),link:'https://example.org/'+i,publisher:'media'+i+'.test',revision:1,publishedAt:1797654000000}));
const title='진달래시, 금요일과 토요일 중앙역 심야버스 시범 운행 구간 확대';
const items=ids.slice(0,2).map((id,i)=>({id,title:i?'별빛연구소 해양 관측 자료 공개':title,category:i?'IT·과학':'사회',version:2,summary:i?'연구소가 수온 변화 자료를 공개했습니다.':'중앙역과 주거 지역을 잇는 노선이 연장됩니다.',change:i?'NEW':'CORRECTION',status:'CONFIRMED'}));
const lastmod='2026-12-19T16:00:00Z';
const edition=(period,startDate,endDate)=>({period,startDate,endDate,revision:2,complete:true,aiSelected:false,items,publishedAt:lastmod,categories:{사회:1,'IT·과학':1},changes:{NEW:1,CORRECTION:1}});
const all={daily:[edition('daily','2026-12-19','2026-12-19'),edition('daily','2026-12-18','2026-12-18')],weekly:[edition('weekly','2026-12-07','2026-12-13'),edition('weekly','2026-11-30','2026-12-06')]};
let down=false;
const calls=new Map();
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),path=u.pathname;
 function json(data,n=200){res.writeHead(n,{'content-type':'application/json'});res.end(JSON.stringify(data))}
 if(path==='/counts'){
   const result=Object.fromEntries(calls);
   calls.clear();
   return json(result);
 }
 if(path.startsWith('/v2/news/'))calls.set(req.url,(calls.get(req.url)||0)+1);
 if(path==='/fault'){down=u.searchParams.has('on');return json({down})}
 if(path.startsWith('/v2/kabang/'))return json(path.endsWith('/home')?{today:'2026-12-20',todayStatus:'PREPARING',topClusters:[],recentArticles:[]}:[]);
 if(down)return json({},503);
 if(path==='/v2/news/events')return json(items.map(item=>({...item,confidence:'HIGH',articleCount:3,sourceCount:2,updatedAt:Date.parse(lastmod)})).slice(Number(u.searchParams.get('offset'))));
 if(path==='/v2/news/public-urls'){
 const data={'events-2026-12-0':ids.slice(0,2).map(id=>({path:'/events/'+id,lastmod}))};
 for (const [p,rows] of Object.entries(all))for(const e of rows)(data[p+'-'+e.startDate.slice(0,7)+'-0']??=[]).push({path:'/briefings/'+p+'/'+e.startDate,lastmod});
 const key=u.searchParams.get('shard');return !key?json(Object.keys(data)):data[key]?json(data[key]):json({},404);
 }
 if(path.startsWith('/v2/news/briefings')){
 const [, , , , p,date]=path.split('/');
 if(date){
   if(date==='2026-12-14' && p==='weekly'){
     const rows=Array.from({length:24},(_,i)=>({...items[0],id:'11111111-1111-1111-1111-'+String(i).padStart(12,'0'),summary:items[0].summary.repeat(4)}));
     return json({...edition('weekly',date,'2026-12-20'),items:rows,categories:{사회:24},changes:{CORRECTION:24}});
   }
   const row=all[p]?.find(e=>e.startDate===date);return row?json(row):json({},404)
 }
 return json((all[u.searchParams.get('period')]||[]).filter(e=>!u.searchParams.has('before')||e.startDate<u.searchParams.get('before')).slice(0,Number(u.searchParams.get('limit'))))
 }
 const id=path.split('/').pop(),n=ids.indexOf(id);
 if(n===3){res.writeHead(308,{location:'/v2/news/events/'+ids[0]});return res.end()}
 if(n===4)return json({},503);
 if(n<0||n===5)return json({},404);
 const heading=n===7?'대용량 근거 기사 '.repeat(5000):n===6?'매우 긴 시험 제목 '.repeat(14):n===1?items[1].title:title;
 const claims=['HEADLINE','KEY','KEY','CORRECTION'].map((kind,i)=>({kind,text:[heading,items[0].summary,'운행 시간은 자정까지입니다.','정정 보도에서 배차 간격을 바로잡았습니다.'][i],sources:sources.map(s=>s.id),status:n===2?'DISPUTED':'CONFIRMED'}));
 json({id,title:heading,claims,sources,confidence:n===2?'LOW':'HIGH',version:2,updatedAt:Date.parse(lastmod),history:[{version:2,reason:'CORRECTION',publishedAt:Date.parse(lastmod)}],related:[]});
}).listen(42182,'127.0.0.1');
