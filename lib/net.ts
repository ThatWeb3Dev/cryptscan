/** Fetch with a timeout, a size cap and an identifying user agent. Throws a short, displayable reason. */
export async function get(url: string, opts: { timeout?: number; headers?: Record<string, string>; max?: number } = {}): Promise<string> {
  const contact = process.env.CONTACT_EMAIL ? ` ${process.env.CONTACT_EMAIL}` : '';
  let r: Response;
  try {
    r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(opts.timeout ?? 9000), headers: { 'User-Agent': `CryptScan/1.0 public-source monitor${contact}`, Accept: '*/*', ...opts.headers } });
  } catch (e) { throw new Error((e as Error).name === 'TimeoutError' ? 'Timed out' : 'Could not connect'); }
  if (!r.ok) throw new Error(r.status === 429 ? 'Rate limited' : `HTTP ${r.status}`);
  const len = +(r.headers.get('content-length') ?? 0), max = opts.max ?? 40e6;
  if (len > max) throw new Error('Response too large');
  return r.text();
}
export async function json<T = any>(url: string, o?: Parameters<typeof get>[1]): Promise<T> {
  const t = await get(url, o);
  try { return JSON.parse(t); } catch { throw new Error('Unexpected response'); }
}
/** Memory cache that keeps serving the last good value while it refreshes in the background. */
const store = new Map<string, { at: number; v: unknown; p?: Promise<unknown> }>();
export async function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const h = store.get(key);
  if (h?.v !== undefined && Date.now() - h.at < ttl) return h.v as T;
  if (h?.p) return (h.v !== undefined ? h.v : h.p) as T;
  const p = fn().then((v) => { store.set(key, { at: Date.now(), v }); return v; }, (e) => { if (h?.v !== undefined) store.set(key, { at: Date.now() - ttl + 60_000, v: h.v }); else store.delete(key); throw e; });
  store.set(key, { at: h?.at ?? 0, v: h?.v, p });
  if (h?.v !== undefined) { p.catch(() => {}); return h.v as T; }
  return p;
}
const hits = new Map<string, number[]>();
export function limited(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now(), a = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  a.push(now); hits.set(key, a); if (hits.size > 5000) hits.clear();
  return a.length > max;
}
