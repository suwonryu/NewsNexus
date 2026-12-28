import { cache } from 'react';
import { headers } from 'next/headers';
import { parseSnapshot } from '../lib/newsSnapshot';
import { eventPagePath, eventPageSize } from '../lib/newsRoutes';
import { getEvent, getEventFeed, validEvent, validCards } from './events';
import { getEditions, validEditions } from './editions';

// Always validate again after crossing the middleware/runtime boundary.
export const readEvent = cache(async (id: string) => {
  const value = parseSnapshot(await headers(), '/events/' + id);
  if (process.env.NEWS_EVENTS_ENABLED === 'true' && validEvent(value, id)) {
    return { state: 'ready' as const, event: value };
  }
  return getEvent(id);
});

export const readFeed = cache(async (page: number) => {
  const value = parseSnapshot(await headers(), eventPagePath(page));
  if (process.env.NEWS_EVENTS_ENABLED === 'true' && validCards(value, eventPageSize)) return value;
  return getEventFeed(page, eventPageSize);
});

export const readEditions = cache(async (period: string, date?: string, before?: string) => {
  const path = '/briefings/' + period + (date ? '/' + date : before ? '?before=' + before : '');
  const value = parseSnapshot(await headers(), path);
  if (validEditions(value, period, date, before)) return { state: 'ready' as const, editions: value };
  return getEditions(period, { date, before });
});
