import type { NewsEvent } from '../types/event';
import type { HomeIssueCluster } from './home';

const root = (process.env.NEWS_EVENTS_API_ROOT?.trim() ||
  (process.env.KABANG_API_ROOT?.trim() || 'https://fury.kabang.app/v2/kabang')
    .replace(/\/kabang\/?$/, '/news')).replace(/\/$/, '');
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const enabled = process.env.NEWS_EVENTS_ENABLED === 'true';
const validTime = (n: number) => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
const text = (s: unknown) => typeof s === 'string' && s.trim().length > 0;

function safeLink(link: string) {
  try {
    const url = new URL(link);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function withEventLinks(items: HomeIssueCluster[]): Promise<HomeIssueCluster[]> {
  if (!enabled) return items;
  const ids = [...new Set(items.map(i => i.representativeArticleId).filter(Number.isSafeInteger))];
  if (!ids.length) return items;
  try {
    const res = await fetch(root + '/events/links?articles=' + ids.join(','), {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return items;
    const links = await res.json();
    return items.map(item => {
      const id = links[item.representativeArticleId ?? ''];
      return typeof id === 'string' && uuid.test(id) ? { ...item, eventId: id } : item;
    });
  } catch {
    return items;
  }
}

export function validEvent(value: unknown, id: string): value is NewsEvent {
  const event = value as NewsEvent;
  if (!event || event.id !== id || !text(event.title) || !validTime(event.updatedAt) ||
    !Number.isSafeInteger(event.version) || event.version < 1 ||
    (event.firstReportedAt != null && !validTime(event.firstReportedAt)) ||
    !['LOW','MEDIUM','HIGH'].includes(event.confidence) || !Array.isArray(event.sources) ||
    !event.sources.length || !Array.isArray(event.claims) || !Array.isArray(event.related) ||
    !Array.isArray(event.history)) return false;
  const ids = new Set(event.sources.map(s => s.id));
  const keys = event.claims.filter(c => c.kind === 'KEY');
  const titles = event.claims.filter(c => c.kind === 'HEADLINE');
  return ids.size === event.sources.length && keys.length >= 1 && keys.length <= 3 &&
    titles.length === 1 && titles[0].text === event.title &&
    event.sources.every(s => /^[0-9a-f]{64}$/.test(s.id) && text(s.publisher) && text(s.title) &&
      safeLink(s.link) && (s.publishedAt == null || validTime(s.publishedAt))) &&
    event.claims.every(c => text(c.text) && ['HEADLINE','KEY','BACKGROUND','ACTOR','UPDATE','CORRECTION'].includes(c.kind) &&
      ['CONFIRMED','REPORTED','DISPUTED'].includes(c.status) && Array.isArray(c.sources) &&
      c.sources.length > 0 && c.sources.every(ref => ids.has(ref)) &&
      (c.status === 'REPORTED' || new Set(c.sources).size >= 2)) &&
    event.history.every(h => validTime(h.publishedAt) && Number.isSafeInteger(h.version) &&
      ['INITIAL','UPDATE','CORRECTION'].includes(h.reason)) &&
    event.related.every(r => uuid.test(r.id) && text(r.title));
}

export async function getEvent(id: string): Promise<
  { state: 'ready'; event: NewsEvent } | { state: 'moved'; id: string } | { state: 'missing' | 'unavailable' }
> {
  if (!enabled || !uuid.test(id)) return { state: 'missing' };
  try {
    const res = await fetch(root + '/events/' + id, {
      cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(5000),
    });
    if (res.status === 308) {
      const path = res.headers.get('location') || '';
      const target = path.replace(/^\/v2\/news\/events\//, '');
      if (path !== target && uuid.test(target) && target !== id) return { state: 'moved', id: target };
    }
    if (res.status === 404) return { state: 'missing' };
    if (res.ok) {
      const event = await res.json();
      if (validEvent(event, id)) return { state: 'ready', event };
    }
  } catch {
    // Preserve the distinction between a missing event and an unavailable API.
  }
  return { state: 'unavailable' };
}

export type EventCard = Pick<NewsEvent, 'id' | 'title' | 'updatedAt' | 'confidence'> & {
  summary: string;
  articleCount: number;
  sourceCount: number;
};

// An empty array means no publications. Null means the list could not be verified.
export async function getEventFeed(page = 1, size = 12): Promise<EventCard[] | null> {
  if (!enabled || !Number.isInteger(page) || page < 1 || page > 10001 ||
      !Number.isInteger(size) || size < 1 || size > 12) return null;
  try {
    const response = await fetch(root + '/events?limit=' + (size + 1) + '&offset=' + (page - 1) * size, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    const cards: EventCard[] = await response.json();
    if (!validCards(cards, size)) return null;
    return cards;
  } catch {
    return null;
  }
}

export function validCards(cards: unknown, size: number): cards is EventCard[] {
  return Array.isArray(cards) && cards.length <= size + 1 &&
    cards.every(c => c && typeof c.id === 'string' && uuid.test(c.id) &&
      text(c.title) && text(c.summary) && validTime(c.updatedAt) &&
      ['HIGH', 'MEDIUM', 'LOW'].includes(c.confidence) &&
      Number.isSafeInteger(c.articleCount) && Number.isSafeInteger(c.sourceCount) &&
      c.sourceCount > 0 && c.sourceCount <= c.articleCount) &&
    new Set(cards.map(c => c.id)).size === cards.length;
}
