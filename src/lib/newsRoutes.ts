// The feed API accepts offsets through 120000 and one extra row for pagination.
export const eventPageSize = 12;
export const maxEventPage = 10001;

export function eventPage(value?: string | string[]) {
  if (value === undefined) return 1;
  if (typeof value !== 'string' || !/^[1-9]\d{0,4}$/.test(value) || Number(value) > maxEventPage) return null;
  return Number(value);
}

export function eventPagePath(page: number) {
  return page === 1 ? '/events' : '/events?page=' + page;
}

export function newsSections(discover: boolean) {
  const events = discover && process.env.NEWS_EVENTS_ENABLED === 'true';
  return { events, editions: events && process.env.NEWS_EDITIONS_ENABLED === 'true' };
}
