import { deflateSync, inflateSync } from 'fflate';

// A validated, public response can travel from middleware to the renderer of
// this request only. Never put it on a response, in a cookie or a shared cache.
export const snapshotHeader = 'x-news-page-data';
const maxBytes = 5900;
const maxRaw = 96 * 1024;
const encoder = new TextEncoder();

export function forwardSnapshot(incoming: Headers, key: string, data: unknown) {
  const headers = new Headers(incoming);
  headers.delete(snapshotHeader);
  const json = JSON.stringify([key, data]);
  if (json.length > maxRaw) return headers;
  const bytes = encoder.encode(json);
  if (bytes.length > maxRaw) return headers;
  // Briefings repeat IDs and field names. Compress only when plain JSON is too large.
  const compact = bytes.length > maxBytes;
  const payload = compact ? deflateSync(bytes, { level: 1 }) : bytes;
  if (payload.length > maxBytes) return headers;
  const value = (compact ? 'z' : 'p') + btoa(String.fromCharCode(...payload));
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
    if (value[0] !== 'p' && value[0] !== 'z') return undefined;
    const payload = Uint8Array.from(atob(value.slice(1)), c => c.charCodeAt(0));
    const bytes = value[0] === 'z' ? inflateSync(payload, { out: new Uint8Array(maxRaw + 1) }) : payload;
    if (bytes.length > maxRaw) return undefined;
    const row = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (Array.isArray(row) && row.length === 2 && row[0] === key) return row[1];
  } catch {
    // The page will re-read its public API.
  }
  return undefined;
}
