// A validated, public response can travel from middleware to the renderer of
// this request only. Never put it on a response, in a cookie or a shared cache.
export const snapshotHeader = 'x-news-page-data';
const maxBytes = 5900;
const encoder = new TextEncoder();

export function forwardSnapshot(incoming: Headers, key: string, data: unknown) {
  const headers = new Headers(incoming);
  headers.delete(snapshotHeader);
  const json = JSON.stringify([key, data]);
  if (json.length > maxBytes) return headers;
  const bytes = encoder.encode(json);
  if (bytes.length > maxBytes) return headers;
  const value = btoa(String.fromCharCode(...bytes));
  let total = value.length + snapshotHeader.length;
  headers.forEach((v, k) => { total += k.length + encoder.encode(v).length + 4; });
  // Leave room for proxy and framework headers. Large editions use a fresh read.
  if (total <= 11000) headers.set(snapshotHeader, value);
  return headers;
}

export function parseSnapshot(headers: Pick<Headers, 'get'>, key: string): unknown {
  const value = headers.get(snapshotHeader);
  if (!value || value.length > 8000) return undefined;
  try {
    const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
    const row = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (Array.isArray(row) && row.length === 2 && row[0] === key) return row[1];
  } catch {
    // The page will re-read its public API.
  }
  return undefined;
}
