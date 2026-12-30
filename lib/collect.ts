import { XMLParser } from 'fast-xml-parser';
import type { ExchangeStatus, Incident, Market, NewsItem, SourceHealth, StatusLevel } from './types';
import { EXCHANGES, byId, findExchanges, matchName } from './exchanges';
import { fmtM, severityOf } from './archive';
import { categorise, extractLoss, newsSeverity, verificationOf } from './classify';
import { cached, get, json } from './net';
import { DAY } from './config';

const MIN = 60_000;
const lastOk = new Map<string, number>();
/** Runs one source, records the real outcome, and never lets one failure affect another. */
async function run<T>(h: SourceHealth[], meta: { id: string; name: string; type: string }, fn: () => Promise<T>, count: (v: T) => number, fallback: T): Promise<T> {
  const now = Date.now();
  try {
    const v = await fn(); lastOk.set(meta.id, now);
    h.push({ ...meta, ok: true, lastSuccess: now, lastAttempt: now, items: count(v) }); return v;
  } catch (e) {
    h.push({ ...meta, ok: false, lastSuccess: lastOk.get(meta.id) ?? null, lastAttempt: now, items: 0, error: (e as Error).message }); return fallback;
  }
}

/* ---------- DefiLlama: hacks ---------- */
interface LlamaHack { date: number; name: string; classification: string | null; technique: string | null; amount: number | null; chain: string[] | string | null; targetType: string | null; source: string | null; returnedFunds: number | null; bridgeHack?: boolean }
const catOf = (h: LlamaHack) => {
  const s = `${h.classification ?? ''} ${h.technique ?? ''}`;
  if (h.bridgeHack) return 'Bridge exploit';
  if (/hot wallet/i.test(s)) return 'Hot wallet compromise';
  if (/key/i.test(s)) return 'Private key compromise';
  if (/supply/i.test(s)) return 'Supply-chain compromise';
  if (/phish|social/i.test(s)) return 'Phishing incident';
  if (h.targetType === 'DeFi Protocol' && s.trim()) return 'Smart contract exploit';
  return 'Exchange hack';
};
export async function hacks(h: SourceHealth[]): Promise<Incident[]> {
  return run(h, { id: 'llama-hacks', name: 'DefiLlama hacks', type: 'Incident database' }, async () => {
    const rows = await cached('hacks', 10 * MIN, () => json<LlamaHack[]>('https://api.llama.fi/hacks'));
    if (!Array.isArray(rows)) throw new Error('Unexpected response');
    const now = Date.now(), out: Incident[] = [];
    for (const r of rows) {
      if (!r?.name || !Number.isFinite(+r.date)) continue;
      const known = matchName(r.name);
      if (r.targetType !== 'CEX' && known?.kind !== 'dex') continue;
      const t = +r.date * 1000, usd = typeof r.amount === 'number' && r.amount > 0 ? r.amount : null;
      const url = r.source && /^https?:\/\//.test(r.source) ? r.source : 'https://defillama.com/hacks';
      const ex = known?.id ?? r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name = known?.name ?? r.name;
      const source = { label: url.includes('defillama.com') ? 'DefiLlama' : new URL(url).hostname.replace(/^www\./, ''), url };
      out.push({
        id: `${ex}-${new Date(t).toISOString().slice(0, 10).replaceAll('-', '')}`, exchangeId: ex, exchange: name,
        title: usd ? `${name} loses ${fmtM(usd)} in reported theft` : `Security incident recorded at ${name}`, group: 'security', category: catOf(r), occurred: t, ingested: now,
        verification: 'Credibly reported', severity: severityOf(usd), status: now - t < 45 * DAY ? 'Newly reported' : 'Unknown', lossUsd: usd, otherEstimates: [], recoveredUsd: r.returnedFunds || null, customers: 'Unknown', withdrawalsHalted: false,
        chains: (Array.isArray(r.chain) ? r.chain : r.chain ? [r.chain] : []).filter(Boolean),
        summary: `Recorded by DefiLlama${r.technique ? ` as ${r.technique.toLowerCase()}` : ''}. ${usd ? `Listed loss: ${fmtM(usd)}.` : 'No loss figure is listed.'}`,
        sources: [source], timeline: [{ t, text: 'Incident date recorded by DefiLlama', source }], origin: 'defillama',
      });
    }
    return out;
  }, (v) => v.length, []);
}
/** Same exchange within ten days is the same incident: one loss is counted, differing figures are kept as estimates. */
export function mergeIncidents(archive: Incident[], live: Incident[]): Incident[] {
  const out = archive.map((i) => ({ ...i, sources: [...i.sources], otherEstimates: [...i.otherEstimates] }));
  for (const l of live) {
    const m = out.find((a) => a.group === 'security' && a.category !== 'Data breach' && a.exchangeId === l.exchangeId && Math.abs(a.occurred - l.occurred) <= 10 * DAY);
    if (!m) { out.push(l); continue; }
    if (!m.chains.length) m.chains = l.chains;
    if (m.category === 'Exchange hack') m.category = l.category;
    /* DefiLlama's returnedFunds can include money the exchange paid from its own pocket. Where customers were covered, it cannot be read as recovery from the attacker. */
    if (l.recoveredUsd && !m.recoveredUsd && m.customers !== 'Covered') m.recoveredUsd = l.recoveredUsd;
    if (!m.sources.some((s) => s.url === l.sources[0].url)) m.sources.push(...l.sources);
    if (l.lossUsd && m.lossUsd && Math.abs(l.lossUsd - m.lossUsd) / m.lossUsd > 0.05 && !m.otherEstimates.some((e) => Math.abs(e.usd - l.lossUsd!) / l.lossUsd! < 0.02)) m.otherEstimates.push({ usd: l.lossUsd, source: { label: 'DefiLlama (current)', url: 'https://defillama.com/hacks' } });
    if (!m.lossUsd && l.lossUsd) { m.lossUsd = l.lossUsd; m.severity = l.severity; }
  }
  const seen = new Map<string, number>();
  for (const i of out) { const n = seen.get(i.id) ?? 0; seen.set(i.id, n + 1); if (n) i.id += `-${n + 1}`; }
  return out.sort((a, b) => b.occurred - a.occurred);
}

/* ---------- Markets: DefiLlama protocols + DEX volume, CoinGecko exchanges ---------- */
export async function markets(h: SourceHealth[]): Promise<Record<string, Market>> {
  const m: Record<string, Market> = {}, put = (id: string, v: Market) => { m[id] = { ...m[id], ...Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)) }; };
  await Promise.all([
    run(h, { id: 'llama-protocols', name: 'DefiLlama balances', type: 'Reserves' }, async () => {
      const slim = await cached('protocols', 15 * MIN, async () => {
        const rows = await json<any[]>('https://api.llama.fi/protocols', { timeout: 20000 });
        const res: Record<string, Market> = {};
        const slugs = new Map(EXCHANGES.filter((e) => e.llama).map((e) => [e.llama!, e.id]));
        const dex = EXCHANGES.filter((e) => e.kind === 'dex');
        for (const r of rows) {
          const id = slugs.get(r.slug);
          if (id && r.category === 'CEX') res[id] = { tvl: +r.tvl || 0, change1d: r.change_1d ?? null, change7d: r.change_7d ?? null, logo: r.logo, chains: (r.chains ?? []).slice(0, 14) };
          const d = r.category !== 'CEX' && dex.find((e) => e.aliases.some((a) => String(r.name).toLowerCase() === a.toLowerCase() || String(r.name).toLowerCase().startsWith(a.toLowerCase() + ' ')));
          if (d && +r.tvl) { const p = res[d.id]; res[d.id] = { tvl: (p?.tvl ?? 0) + +r.tvl, logo: p?.logo ?? r.logo, chains: [...new Set([...(p?.chains ?? []), ...(r.chains ?? [])])].slice(0, 14) }; }
        }
        return res;
      });
      Object.entries(slim).forEach(([k, v]) => put(k, v)); return slim;
    }, (v) => Object.keys(v).length, {}),
    run(h, { id: 'llama-dex', name: 'DefiLlama DEX volume', type: 'Volume' }, async () => {
      const v = await cached('dexs', 15 * MIN, async () => {
        const r = await json('https://api.llama.fi/overview/dexs?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true', { timeout: 15000 });
        const res: Record<string, number> = {};
        for (const p of r.protocols ?? []) { const n = String(p.displayName ?? p.name ?? '').toLowerCase(), d = EXCHANGES.find((e) => e.kind === 'dex' && e.aliases.some((a) => n === a.toLowerCase() || n.startsWith(a.toLowerCase() + ' '))); if (d && +p.total24h) res[d.id] = (res[d.id] ?? 0) + +p.total24h; }
        return res;
      });
      Object.entries(v).forEach(([k, volumeUsd]) => put(k, { volumeUsd })); return v;
    }, (v) => Object.keys(v).length, {}),
    run(h, { id: 'coingecko', name: 'CoinGecko exchanges', type: 'Volume' }, async () => {
      const rows = await cached('cg', 20 * MIN, async () => {
        const headers: Record<string, string> = process.env.COINGECKO_API_KEY ? { 'x-cg-demo-api-key': process.env.COINGECKO_API_KEY } : {};
        const [list, btc] = await Promise.all([json<any[]>('https://api.coingecko.com/api/v3/exchanges?per_page=250&page=1', { headers }), json('https://coins.llama.fi/prices/current/coingecko:bitcoin').catch(() => null)]);
        const px: number | undefined = btc?.coins?.['coingecko:bitcoin']?.price;
        return list.map((r) => ({ cg: r.id as string, volumeBtc: +r.trade_volume_24h_btc || undefined, volumeUsd: px && +r.trade_volume_24h_btc ? r.trade_volume_24h_btc * px : undefined, year: r.year_established as number | null, cgCountry: r.country as string | null, logo: r.image as string }));
      });
      let n = 0; for (const e of EXCHANGES) { const r = e.cg && rows.find((x) => x.cg === e.cg); if (r) { n++; const { cg: _, ...rest } = r; put(e.id, m[e.id]?.logo ? { ...rest, logo: m[e.id].logo } : rest); } }
      return n;
    }, (n) => n, 0),
  ]);
  return m;
}

/* ---------- Operational status ---------- */
const PAGE: Record<string, StatusLevel> = { operational: 'Operational', degraded_performance: 'Degraded performance', partial_outage: 'Partial outage', major_outage: 'Major outage', under_maintenance: 'Scheduled maintenance' };
const IND: Record<string, StatusLevel> = { none: 'Operational', minor: 'Degraded performance', major: 'Partial outage', critical: 'Major outage', maintenance: 'Scheduled maintenance' };
type Got = { overall: StatusLevel; components: { name: string; level: StatusLevel }[] };
const statuspage = (base: string) => async (): Promise<Got> => {
  const r = await json(`${base}/api/v2/summary.json`);
  if (!r?.status) throw new Error('Unexpected response');
  const list = (r.components ?? []).filter((c: any) => !c.group);
  const bad = list.filter((c: any) => c.status !== 'operational');
  const core = list.filter((c: any) => c.status === 'operational' && /trad|withdraw|deposit|api|app|web|fund|futures/i.test(c.name));
  return { overall: IND[r.status.indicator] ?? 'Unknown', components: [...bad, ...core].slice(0, 14).map((c: any) => ({ name: String(c.name), level: PAGE[c.status] ?? 'Unknown' })) };
};
const one = (name: string, ok: boolean): Got => ({ overall: ok ? 'Operational' : 'Scheduled maintenance', components: [{ name, level: ok ? 'Operational' : 'Scheduled maintenance' }] });
const probe = (url: string) => async (): Promise<Got> => { await get(url); return { overall: 'Operational', components: [{ name: 'Public trading API answers', level: 'Operational' }] }; };
const S: [string, ExchangeStatus['basis'], string, () => Promise<Got>][] = [
  ['coinbase', 'Official status page', 'https://status.coinbase.com', statuspage('https://status.coinbase.com')],
  ['kraken', 'Official status page', 'https://status.kraken.com', statuspage('https://status.kraken.com')],
  ['gemini', 'Official status page', 'https://status.gemini.com', statuspage('https://status.gemini.com')],
  ['cryptocom', 'Official status page', 'https://status.crypto.com', statuspage('https://status.crypto.com')],
  ['bitstamp', 'Official status page', 'https://status.bitstamp.net', statuspage('https://status.bitstamp.net')],
  ['bitvavo', 'Official status page', 'https://status.bitvavo.com', statuspage('https://status.bitvavo.com')],
  ['htx', 'Official status page', 'https://status.huobigroup.com', statuspage('https://status.huobigroup.com')],
  ['dydx', 'Official status page', 'https://status.dydx.trade', statuspage('https://status.dydx.trade')],
  ['binance', 'Official status API', 'https://api.binance.com/sapi/v1/system/status', async () => { const r = await json('https://api.binance.com/sapi/v1/system/status'); if (r?.status === undefined) throw new Error('Unexpected response'); return one('Trading system', r.status === 0); }],
  ['okx', 'Official status API', 'https://www.okx.com/api/v5/system/status', async () => {
    const r = await json('https://www.okx.com/api/v5/system/status'); if (!Array.isArray(r?.data)) throw new Error('Unexpected response');
    const now = Date.now(), live = r.data.filter((d: any) => d.state === 'ongoing' && +d.begin <= now && (+d.end || Infinity) >= now);
    return live.length ? { overall: 'Scheduled maintenance', components: live.map((d: any) => ({ name: String(d.title), level: 'Scheduled maintenance' as const })) } : one('No maintenance in progress', true);
  }],
  ['kucoin', 'Official status API', 'https://api.kucoin.com/api/v1/status', async () => { const r = await json('https://api.kucoin.com/api/v1/status'); const s = r?.data?.status; if (!s) throw new Error('Unexpected response'); return s === 'open' ? one('Spot trading', true) : { overall: s === 'cancelonly' ? 'Degraded performance' : 'Major outage', components: [{ name: `Spot trading: ${s}`, level: s === 'cancelonly' ? 'Degraded performance' : 'Major outage' }] }; }],
  ['bitfinex', 'Official status API', 'https://api-pub.bitfinex.com/v2/platform/status', async () => { const r = await json('https://api-pub.bitfinex.com/v2/platform/status'); if (!Array.isArray(r)) throw new Error('Unexpected response'); return one('Platform', r[0] === 1); }],
  ['whitebit', 'Official status API', 'https://whitebit.com/api/v4/public/platform/status', async () => { const r = await json('https://whitebit.com/api/v4/public/platform/status'); if (r?.status === undefined) throw new Error('Unexpected response'); return one('Platform', +r.status === 1); }],
  ['bybit', 'Public API probe', 'https://api.bybit.com/v5/market/time', probe('https://api.bybit.com/v5/market/time')],
  ['gate', 'Public API probe', 'https://api.gateio.ws/api/v4/spot/time', probe('https://api.gateio.ws/api/v4/spot/time')],
  ['mexc', 'Public API probe', 'https://api.mexc.com/api/v3/ping', probe('https://api.mexc.com/api/v3/ping')],
  ['bitget', 'Public API probe', 'https://api.bitget.com/api/v2/public/time', probe('https://api.bitget.com/api/v2/public/time')],
  ['upbit', 'Public API probe', 'https://api.upbit.com/v1/market/all', probe('https://api.upbit.com/v1/market/all')],
  ['bithumb', 'Public API probe', 'https://api.bithumb.com/public/ticker/BTC_KRW', probe('https://api.bithumb.com/public/ticker/BTC_KRW')],
  ['coindcx', 'Public API probe', 'https://api.coindcx.com/exchange/v1/markets', probe('https://api.coindcx.com/exchange/v1/markets')],
  ['wazirx', 'Public API probe', 'https://api.wazirx.com/sapi/v1/ping', probe('https://api.wazirx.com/sapi/v1/ping')],
];
export async function status(h: SourceHealth[]): Promise<ExchangeStatus[]> {
  return Promise.all(S.map(async ([id, basis, url, fn]) => {
    let error: string | undefined;
    const got = await run(h, { id: `status-${id}`, name: `${byId.get(id)!.name} status`, type: basis }, () => cached(`st-${id}`, 4 * MIN, fn), (v) => v?.components.length ?? 0, null as Got | null);
    if (!got) error = h.find((x) => x.id === `status-${id}`)?.error;
    return { exchangeId: id, basis, url, overall: got?.overall ?? 'Unknown', components: got?.components ?? [], checked: got ? Date.now() : null, error };
  }));
}

/* ---------- News and regulators ---------- */
const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: true, htmlEntities: true, trimValues: true });
const gn = (q: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
interface Feed { id: string; name: string; url: string; kind: 'news' | 'regulator' | 'exchange' | 'google'; ex?: string }
export const FEEDS: Feed[] = [
  { id: 'coindesk', name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', kind: 'news' },
  { id: 'cointelegraph', name: 'Cointelegraph', url: 'https://cointelegraph.com/rss', kind: 'news' },
  { id: 'theblock', name: 'The Block', url: 'https://www.theblock.co/rss.xml', kind: 'news' },
  { id: 'decrypt', name: 'Decrypt', url: 'https://decrypt.co/feed', kind: 'news' },
  { id: 'dlnews', name: 'DL News', url: 'https://www.dlnews.com/arc/outboundfeeds/rss/', kind: 'news' },
  { id: 'blockworks', name: 'Blockworks', url: 'https://blockworks.co/feed', kind: 'news' },
  { id: 'gn-security', name: 'Google News, security', url: gn('crypto exchange (hack OR exploit OR breach OR stolen) when:7d'), kind: 'google' },
  { id: 'gn-ops', name: 'Google News, operations', url: gn('crypto exchange (withdrawals OR outage OR "proof of reserves") when:7d'), kind: 'google' },
  { id: 'gn-reg', name: 'Google News, regulation', url: gn('crypto exchange (regulator OR license OR lawsuit OR fine) when:7d'), kind: 'google' },
  { id: 'gn-india', name: 'Google News, India', url: gn('(CoinDCX OR WazirX OR CoinSwitch OR "FIU-IND" crypto) when:14d'), kind: 'google' },
  { id: 'sec', name: 'SEC', url: 'https://www.sec.gov/news/pressreleases.rss', kind: 'regulator' },
  { id: 'cftc', name: 'CFTC', url: 'https://www.cftc.gov/RSS/RSSENF/rssenf.xml', kind: 'regulator' },
  { id: 'fca', name: 'FCA', url: 'https://www.fca.org.uk/news/rss.xml', kind: 'regulator' },
  { id: 'kraken-blog', name: 'Kraken blog', url: 'https://blog.kraken.com/feed', kind: 'exchange', ex: 'kraken' },
];
const ents: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const plain = (v: unknown): string => String((v as any)?.['#text'] ?? v ?? '').replace(/<[^>]*>/g, ' ').replace(/&(#x?[\da-f]+|\w+);/gi, (m, e: string) => e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) || 32) : ents[e.toLowerCase()] ?? m).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const CRYPTO = /crypto|bitcoin|digital asset|token|blockchain|stablecoin|virtual (?:asset|currency)/i;
const RELEVANT = /exchange|withdraw|hack|exploit|breach|stolen|reserve|licen[cs]e|regulat|outage|custod/i;
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export function parseFeed(text: string, f: Feed): NewsItem[] {
  const d = xml.parse(text), raw = d?.rss?.channel?.item ?? d?.feed?.entry ?? d?.['rdf:RDF']?.item;
  if (raw === undefined && !d?.rss && !d?.feed && !d?.['rdf:RDF']) throw new Error('Not a feed');
  const now = Date.now(), out: NewsItem[] = [];
  for (const r of ([] as any[]).concat(raw ?? [])) {
    let title = plain(r.title); if (!title) continue;
    const link = typeof r.link === 'string' ? r.link : r.link?.['@href'] ?? ([] as any[]).concat(r.link)[0]?.['@href'] ?? '';
    const t = Date.parse(plain(r.pubDate ?? r.published ?? r.updated ?? r['dc:date'])); if (!/^https?:\/\//.test(link) || !Number.isFinite(t) || t > now + DAY || now - t > 45 * DAY) continue;
    let source = f.name;
    if (f.kind === 'google') { source = plain(r.source) || 'Google News'; const s = ` - ${source}`; if (title.endsWith(s)) title = title.slice(0, -s.length); }
    const desc = f.kind === 'google' ? '' : plain(r.description ?? r.summary);
    const ids = f.ex ? [f.ex] : findExchanges(title, `${title} ${desc}`);
    if (f.kind === 'regulator' ? !CRYPTO.test(`${title} ${desc}`) : !ids.length && !(CRYPTO.test(title) && RELEVANT.test(title))) continue;
    if (f.kind === 'exchange' && !/secur|reserve|incident|withdraw|maintenance|regulat|licen/i.test(title)) continue;
    const c = f.kind === 'regulator' ? { group: 'regulatory' as const, category: 'Enforcement or notice' } : categorise(title), official = f.kind === 'regulator' || f.kind === 'exchange';
    out.push({ id: hash(link), title, url: link, source, t, official, exchangeIds: ids, ...c, verification: verificationOf(title, official), severity: newsSeverity(c.group, extractLoss(title)), summary: desc.length > 240 ? desc.slice(0, 237).replace(/\s+\S*$/, '') + '…' : desc, summaryBy: 'publisher', alsoReportedBy: [] });
  }
  return out;
}
export async function news(h: SourceHealth[]): Promise<NewsItem[]> {
  const all = await Promise.all(FEEDS.map((f) => run(h, { id: f.id, name: f.name, type: f.kind === 'regulator' ? 'Regulator' : f.kind === 'exchange' ? 'Exchange announcements' : 'News' }, async () => parseFeed(await cached(`f-${f.id}`, 6 * MIN, () => get(f.url)), f), (v) => v.length, [] as NewsItem[])));
  return all.flat();
}
