import { sitemapEnabled } from '../lib/newsRelease';
import { eligibleEdition } from '../lib/newsSeo';
import { getEditions, periods, type Period } from './editions';
import type { SitemapEntry } from './sitemapService';

const shardId = /^(events|daily|weekly)-(\d{4}-(?:0[1-9]|1[0-2]))-(0|[1-9]\d{0,4})$/;
const eventPath = /^\/events\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const base = (process.env.NEWS_EVENTS_API_ROOT?.trim() ||
  (process.env.KABANG_API_ROOT?.trim() || 'https://fury.kabang.app/v2/kabang')
    .replace(/\/kabang\/?$/, '/news')).replace(/\/$/, '');

function validLastmod(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const iso = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d{1,9})?Z$/.exec(value);
  const ms = Date.parse(value);
  return !!iso && Number.isFinite(ms) && new Date(ms).toISOString().slice(0,19) === iso[1];
}

async function load(shard?: string) {
  const res = await fetch(base+'/public-urls'+(shard?'?shard='+shard:''), {
    cache:'no-store', signal:AbortSignal.timeout(6000), redirect:'error',
  });
  if (shard && res.status === 404) return null;
  if (!res.ok) throw new Error('Public URL feed unavailable');
  const value = await res.json();
  if (!Array.isArray(value)) throw new Error('Invalid public URL feed');
  return value;
}

async function archive(period:Period):Promise<SitemapEntry[]> {
  const result = await getEditions(period);
  if (result.state !== 'ready') throw new Error('Archive unavailable');
  if (result.editions.length < 2 || !result.editions.slice(0,10).every(eligibleEdition)) return [];
  return [{path:'/briefings/'+period,lastModified:null,changeFrequency:'daily',priority:'0.8'}];
}

export async function publicShards() {
  if (!sitemapEnabled()) return [];
  const ids = await load();
  if (!ids || ids.some(id => typeof id !== 'string' || !shardId.test(id)) ||
      new Set(ids).size !== ids.length) throw new Error('Invalid shard inventory');
  // Inventory must start at zero and have no holes, even if the API returns it out of order.
  const inventory = new Set(ids);
  for (const id of ids) {
    const [,kind,month,part] = shardId.exec(id)!;
    if ((kind !== 'events' && part !== '0') ||
        (part !== '0' && !inventory.has(kind+'-'+month+'-'+(Number(part)-1)))) {
      throw new Error('Non-contiguous public sitemap');
    }
  }
  const enabled = process.env.NEWS_EDITIONS_ENABLED === 'true';
  const selected = ids.filter(id => enabled || id.startsWith('events-'));
  if (enabled) {
    const archives = await Promise.all(periods.filter(p => ids.some(id => id.startsWith(p+'-'))).map(archive));
    for (const [entry] of archives) if (entry) selected.push('archive-'+entry.path.split('/').pop());
  }
  return selected.map(id => 'general-'+id);
}

export async function publicEntries(id:string): Promise<SitemapEntry[]> {
  if (!sitemapEnabled()) return [];
  const shard = id.slice('general-'.length);
  const enabled = process.env.NEWS_EDITIONS_ENABLED === 'true';
  for (const period of periods) if (enabled && shard === 'archive-'+period) return archive(period);
  const match = shardId.exec(shard);
  if (!match || (match[1] !== 'events' && !enabled)) return [];
  const rows = await load(shard);
  if (!rows) return [];
  if (!rows.length || rows.length > 500 || new Set(rows.map(r=>r.path)).size !== rows.length)
    throw new Error('Invalid public URL shard');
  return rows.map(({path,lastmod})=>{
    if (typeof path !== 'string' || !validLastmod(lastmod)) throw new Error('Invalid sitemap entry');
    if (match[1] === 'events') {
      if (!eventPath.test(path) || new Date(Date.parse(lastmod)+9*3600000).toISOString().slice(0,7) !== match[2])
        throw new Error('Unexpected event path');
    } else {
      const date = path.slice(-10);
      if (path !== '/briefings/'+match[1]+'/'+date || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          date.slice(0,7) !== match[2] || new Date(date).toISOString().slice(0,10) !== date ||
          (match[1]==='weekly' && new Date(date).getUTCDay() !== 1)) throw new Error('Unexpected edition path');
    }
    return {path,lastModified:lastmod,changeFrequency:'daily',priority:'0.8'};
  });
}
