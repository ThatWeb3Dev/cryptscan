import type { Reserves } from './types';
import { byId } from './exchanges';
import { cached, json } from './net';
import { DAY } from './config';

type Pt = { date: number; tokens: Record<string, number> };
const NOT_BALANCE = /^(staking|borrowed|pool2|vesting|treasury|offers|doublecounted|liquidstaking|dcAndLsOverlap)$|-(staking|borrowed|pool2|vesting|treasury|offers)$/i;
/** One point per UTC day, last reading wins. */
const daily = (a: Pt[] | undefined) => { const m = new Map<number, Record<string, number>>(); for (const p of a ?? []) m.set(Math.floor(p.date * 1000 / DAY), p.tokens ?? {}); return m; };
/** Net flow = change in token quantity x price, so price moves alone never appear as flows. Assets that first appear in the period are skipped, because that usually means a wallet was newly attributed. */
function net(q: Map<number, Record<string, number>>, u: Map<number, Record<string, number>>, from: number, to: number): Map<string, number> {
  const a = q.get(from), b = q.get(to), v = u.get(to), out = new Map<string, number>(); if (!a || !b || !v) return out;
  for (const k of Object.keys(b)) if (a[k] > 0 && b[k] > 0 && v[k] > 0) out.set(k, (b[k] - a[k]) * (v[k] / b[k]));
  return out;
}
const sum = (m: Map<string, number>) => m.size ? [...m.values()].reduce((s, x) => s + x, 0) : null;

export function reduceProtocol(slug: string, d: any): Reserves {
  const chains = Object.entries<any>(d.chainTvls ?? {}).filter(([k]) => !NOT_BALANCE.test(k));
  let Q = d.tokens as Pt[] | undefined, U = d.tokensInUsd as Pt[] | undefined;
  if (!U?.length) {
    const add = (key: 'tokens' | 'tokensInUsd') => { const m = new Map<number, Record<string, number>>(); for (const [, c] of chains) for (const p of c[key] ?? []) { const day = Math.floor(p.date / 86400), t = m.get(day) ?? {}; for (const [k, v] of Object.entries<number>(p.tokens ?? {})) t[k] = (t[k] ?? 0) + v; m.set(day, t); } return [...m].sort((a, b) => a[0] - b[0]).map(([k, tokens]) => ({ date: k * 86400, tokens })); };
    Q = add('tokens'); U = add('tokensInUsd');
  }
  const q = daily(Q), u = daily(U), days = [...u.keys()].sort((a, b) => a - b), last = days.at(-1);
  if (last === undefined) throw new Error('No balance history published');
  const lu = u.get(last)!, lq = q.get(last) ?? {};
  const latest = Object.entries(lu).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([asset, usd]) => ({ asset, usd, qty: lq[asset] ?? 0 }));
  const top = latest.slice(0, 5).map((x) => x.asset), step = Math.max(1, Math.ceil(days.length / 260));
  const history = days.filter((_, i) => (days.length - 1 - i) % step === 0).map((day) => { const v = u.get(day)!, total = Object.values(v).reduce((s, x) => s + x, 0), byAsset: Record<string, number> = {}; let t = 0; for (const k of top) { byAsset[k] = v[k] ?? 0; t += byAsset[k]; } byAsset.Other = Math.max(0, total - t); return { t: day * DAY, total, byAsset }; });
  const f = [1, 7, 30].map((n) => net(q, u, last - n, last));
  const flows = [...new Set(f.flatMap((m) => [...m.keys()]))].map((asset) => ({ asset, d1: f[0].get(asset) ?? null, d7: f[1].get(asset) ?? null, d30: f[2].get(asset) ?? null })).sort((a, b) => Math.abs(b.d7 ?? 0) - Math.abs(a.d7 ?? 0)).slice(0, 24);
  const chainFlows = chains.map(([chain, c]) => { const cq = daily(c.tokens), cu = daily(c.tokensInUsd), l = Math.max(-1, ...cu.keys()); return { chain, d1: sum(net(cq, cu, l - 1, l)), d7: sum(net(cq, cu, l - 7, l)), d30: sum(net(cq, cu, l - 30, l)) }; }).filter((c) => c.d1 != null || c.d7 != null || c.d30 != null).sort((a, b) => Math.abs(b.d7 ?? 0) - Math.abs(a.d7 ?? 0)).slice(0, 12);
  const dl = Array.from({ length: 90 }, (_, i) => last - 89 + i).map((day) => ({ t: day * DAY, net: sum(net(q, u, day - 1, day)) })).filter((x): x is { t: number; net: number } => x.net != null);
  return { slug, fetched: Date.now(), asOf: last * DAY, history, latest: latest.slice(0, 40), flows, chainFlows, daily: dl, methodology: typeof d.methodology === 'string' ? d.methodology.slice(0, 600) : undefined };
}
export async function getReserves(id: string): Promise<Reserves | null> {
  const slug = byId.get(id)?.llama; if (!slug) return null;
  return cached(`res-${slug}`, 60 * 60_000, async () => reduceProtocol(slug, await json(`https://api.llama.fi/protocol/${slug}`, { timeout: 45000, max: 150e6 })));
}
