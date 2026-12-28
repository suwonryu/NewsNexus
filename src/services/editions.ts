export type Period = 'daily' | 'weekly';
export type EventCard = {
  id: string; version: number; title: string; summary: string; category: string;
  status: 'REPORTED' | 'CONFIRMED' | 'DISPUTED';
  change: 'NEW' | 'UPDATE' | 'CORRECTION';
};
export type Edition = {
  period: Period; startDate: string; endDate: string; revision: number; publishedAt: string;
  items: EventCard[]; complete?: boolean; aiSelected: boolean;
  categories: Record<string, number>; changes: Record<string, number>;
};

const enabled = process.env.NEWS_EDITIONS_ENABLED === 'true' && process.env.NEWS_EVENTS_ENABLED === 'true';
const root = (process.env.NEWS_EVENTS_API_ROOT?.trim() ||
  (process.env.KABANG_API_ROOT?.trim() || 'https://fury.kabang.app/v2/kabang')
    .replace(/\/kabang\/?$/, '/news')).replace(/\/$/, '');
export const periods = ['daily', 'weekly'] as const;
export const categories = ['정치', '경제', '사회', '국제', 'IT·과학', '주요 산업 및 기업', '기타'];
export const changeLabels = { NEW: '신규', UPDATE: '진전', CORRECTION: '정정' };
export const periodLabels = { daily: '일일', weekly: '주간' };

function validDate(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day;
}

function validEdition(e: Edition, period: Period) {
  if (e.period !== period || !validDate(e.startDate) || !validDate(e.endDate) ||
      (period === 'weekly' && new Date(e.startDate).getUTCDay() !== 1) ||
      Date.parse(e.endDate) - Date.parse(e.startDate) !== (period === 'weekly' ? 6 : 0) * 86400000 ||
      (e.complete !== undefined && typeof e.complete !== 'boolean') ||
      !Number.isSafeInteger(e.revision) || e.revision < 1 || !Number.isFinite(Date.parse(e.publishedAt)) ||
      !Array.isArray(e.items) || !e.items.length || e.items.length > (period === 'daily' ? 12 : 24) ||
      new Set(e.items.map(i => i.id)).size !== e.items.length) return false;
  return e.items.every(i => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(i.id) &&
    Number.isSafeInteger(i.version) && i.version > 0 && i.title.trim() && i.summary.trim() &&
    ['REPORTED','CONFIRMED','DISPUTED'].includes(i.status) && categories.includes(i.category) &&
    Object.hasOwn(changeLabels, i.change)) &&
    categories.every(c => (e.categories[c] ?? 0) === e.items.filter(i => i.category === c).length) &&
    Object.keys(changeLabels).every(c => (e.changes[c] ?? 0) === e.items.filter(i => i.change === c).length);
}

type Result = { state: 'ready'; editions: Edition[] } | { state: 'missing' | 'unavailable' };
export async function getEditions(period: string, options: {date?: string; before?: string; latest?: boolean} = {}): Promise<Result> {
  const {date, before, latest} = options;
  if (!enabled || (period !== 'daily' && period !== 'weekly') ||
      (date !== undefined && (!validDate(date) || (period === 'weekly' && new Date(date).getUTCDay() !== 1))) ||
      (before !== undefined && !validDate(before))) return {state: 'missing'};
  const limit = latest ? 1 : 11;
  const path = date ? '/' + period + '/' + date :
    '?period=' + period + '&limit=' + limit + (before ? '&before=' + before : '');
  try {
    const res = await fetch(root + '/briefings' + path, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(latest ? 1500 : 5000),
    });
    if (res.status === 404) return { state: 'missing' };
    if (res.ok) {
      const body = await res.json();
      const editions: Edition[] = date ? [body] : body;
      if (validEditions(editions, period, date, before, limit)) return {state: 'ready', editions};
    }
  } catch {
    // Keep the bank home available even if the optional edition service fails.
  }
  return {state: 'unavailable'};
}

export async function latestEditions() {
  const results = await Promise.all(periods.map(p => getEditions(p, {latest: true})));
  return results.flatMap(r => r.state === 'ready' ? r.editions : []);
}


export function validEditions(
  editions: unknown, period: string, date?: string, before?: string, limit = 11,
): editions is Edition[] {
  if (!enabled || (period !== 'daily' && period !== 'weekly')) return false;
  return Array.isArray(editions) && (!date || editions.length === 1) && editions.length <= limit &&
    editions.every((e, index) => e && validEdition(e, period) &&
      (!date || e.startDate === date) && (!before || e.startDate < before) &&
      (!index || e.startDate < editions[index - 1].startDate));
}
