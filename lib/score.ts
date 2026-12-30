import type { Component, Exchange, ExchangeStatus, Incident, Intel, Market, NewsItem, Risk, Severity } from './types';
import { DAY } from './config';
import { byId } from './exchanges';
export const WEIGHT: Record<Severity, number> = { Critical: 1, High: 0.6, Moderate: 0.3, Low: 0.1, Unknown: 0.2 };
const V = { 'Officially confirmed': 1, 'Credibly reported': 0.85, 'Under investigation': 0.5, Disputed: 0.5, Unverified: 0.2 } as const;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const OPEN = new Set(['Newly reported', 'Ongoing', 'Contained', 'Recovering']);
export const levelOf = (s: number) => s <= 20 ? 'Low observed signals' : s <= 40 ? 'Moderate' : s <= 60 ? 'Elevated' : s <= 80 ? 'High' : 'Critical';

/** Incident pressure on one exchange at a moment: severity x confidence, halving every 180 days. */
export const pressure = (inc: Incident[], at: number) => clamp(inc.filter((i) => i.group !== 'regulatory' && i.group !== 'recovery' && i.occurred <= at).reduce((s, i) => s + WEIGHT[i.severity] * V[i.verification] * 0.5 ** ((at - i.occurred) / (180 * DAY)), 0));

export function risk(e: Exchange, incidents: Incident[], news: NewsItem[], st: ExchangeStatus | undefined, m: Market | undefined, newsOk: boolean, reservesOk: boolean, now: number): Risk {
  const mine = incidents.filter((i) => i.exchangeId === e.id), sec = mine.filter((i) => i.group !== 'regulatory' && i.group !== 'recovery'), c: Component[] = [];
  const p = pressure(mine, now);
  c.push({ name: 'Recorded incidents', max: 40, points: Math.round(40 * p), detail: sec.length ? `${sec.length} on record, latest ${new Date(sec[0].occurred).toISOString().slice(0, 10)}` : 'None on record. Absence of reports is not evidence of safety.' });
  const open = sec.filter((i) => OPEN.has(i.status) && now - i.occurred < 180 * DAY);
  c.push({ name: 'Unresolved incidents', max: 20, points: Math.round(20 * clamp(open.reduce((s, i) => s + (i.status === 'Ongoing' ? 1 : i.status === 'Newly reported' ? 0.8 : 0.5) * Math.max(0.5, WEIGHT[i.severity]), 0))), detail: open.length ? open.map((i) => `${i.category}: ${i.status.toLowerCase()}`).join('; ') : 'None open in the last 180 days' });
  if (st && st.overall !== 'Unknown') {
    const halted = mine.some((i) => i.withdrawalsHalted && i.status === 'Ongoing');
    c.push({ name: 'Operational status now', max: 15, points: halted ? 15 : { Operational: 0, 'Scheduled maintenance': 2, 'Degraded performance': 5, 'Partial outage': 9, 'Major outage': 15, Unknown: 0 }[st.overall], detail: `${st.overall}, source: ${st.basis}` });
  } else if (mine.some((i) => i.withdrawalsHalted && i.status === 'Ongoing')) c.push({ name: 'Operational status now', max: 15, points: 15, detail: 'Withdrawals reported suspended' });
  if (e.kind === 'cex' && reservesOk) c.push({ name: 'Reserve wallet visibility', max: 15, points: m?.tvl ? 0 : 15, detail: m?.tvl ? 'Wallets tracked publicly on DefiLlama' : 'No publicly tracked reserve wallets found on DefiLlama' });
  if (newsOk) { const r = news.filter((n) => n.exchangeIds.includes(e.id) && n.group === 'regulatory' && /Enforcement|Lawsuit|investigation|restriction/i.test(n.category) && now - n.t < 30 * DAY).length + mine.filter((i) => i.group === 'regulatory' && i.status === 'Ongoing' && now - i.occurred < 180 * DAY).length * 2; c.push({ name: 'Regulatory actions, 30 days', max: 10, points: Math.min(10, r * 3), detail: r ? 'Based on headlines and recorded actions' : 'No enforcement headlines found' }); }
  const max = c.reduce((s, x) => s + x.max, 0), coverage = Math.round(max / (e.kind === 'cex' ? 100 : 85) * 100);
  const observed = (st && st.overall !== 'Unknown' ? 1 : 0) + (m?.tvl ? 1 : 0) + (sec.length ? 1 : 0);
  const score = coverage < 70 || !observed || e.defunct ? null : Math.round(c.reduce((s, x) => s + x.points, 0) / max * 100);
  const history = Array.from({ length: 24 }, (_, k) => { const t = now - (23 - k) * 30 * DAY; return { t, v: Math.round(100 * pressure(mine, t)) }; });
  return { score, level: score == null ? 'Insufficient data' : levelOf(score), coverage, confidence: coverage >= 95 && observed >= 2 ? 'High' : coverage >= 75 ? 'Medium' : 'Low', components: c, history };
}

export function indexAt(inc: Incident[], t: number): { value: number; components: Component[] } {
  const w = inc.filter((i) => i.group !== 'regulatory' && i.group !== 'recovery' && i.occurred <= t && t - i.occurred < 90 * DAY);
  const a = 1 - Math.exp(-w.reduce((s, i) => s + WEIGHT[i.severity] * V[i.verification] * 0.5 ** ((t - i.occurred) / (30 * DAY)), 0) / 1.6);
  const loss = w.reduce((s, i) => s + (i.lossUsd ?? 0), 0), b = clamp((Math.log10(loss + 1) - 6) / 4), ex = new Set(w.map((i) => i.exchangeId)).size, c = 1 - Math.exp(-ex / 6);
  const components = [
    { name: 'Incident severity, fading over 30 days', max: 45, points: Math.round(45 * a), detail: `${w.length} incidents in the last 90 days` },
    { name: 'Reported losses, 90 days (log scale)', max: 35, points: Math.round(35 * b), detail: `$${(loss / 1e6).toFixed(0)}M` },
    { name: 'Exchanges affected, 90 days', max: 20, points: Math.round(20 * c), detail: `${ex} exchanges` },
  ];
  return { value: components.reduce((s, x) => s + x.points, 0), components };
}
export function incidentIndex(inc: Incident[], now: number): Intel['index'] {
  const cex = inc.filter((i) => byId.get(i.exchangeId)?.kind !== 'dex'), cur = indexAt(cex, now), y = indexAt(cex, now - DAY);
  return { ...cur, change: cur.value - y.value, history: Array.from({ length: 157 }, (_, k) => { const t = now - (156 - k) * 7 * DAY; return { t, v: indexAt(cex, t).value }; }) };
}
