import type { Group, Incident, NewsItem, Severity, Source, Verification } from './types';
import { byId, findExchanges } from './exchanges';
import { severityOf } from './archive';
import { DAY } from './config';

/* Order matters: the first rule that matches wins. */
const RULES: [RegExp, Group, string][] = [
  [/withdrawals? (?:resume|restored|reopen|re-open|back)|resum\w+ withdrawals?|restor\w+ withdrawals?/i, 'recovery', 'Withdrawal restoration'],
  [/reimburs|compensat\w+ (?:users|customers|victims)|repay\w* (?:users|customers|creditors)|creditor (?:repay|payout)/i, 'recovery', 'Customer reimbursement'],
  [/recover\w* (?:\$|funds|stolen|assets)|stolen funds (?:returned|recovered)|froze\w* \$?[\d.]+/i, 'recovery', 'Recovered funds'],
  [/(?:halt|suspend|paus|freez|froz)\w*\s+(?:\w+\s+){0,3}withdrawals?|withdrawals? (?:halt|suspend|paus|frozen)/i, 'operational', 'Withdrawal suspension'],
  [/(?:halt|suspend|paus)\w*\s+(?:\w+\s+){0,3}deposits?|deposits? (?:halt|suspend|paus)/i, 'operational', 'Deposit suspension'],
  [/data (?:breach|leak)|customer data|user data (?:stolen|exposed|leaked)/i, 'security', 'Data breach'],
  [/private key|key compromise/i, 'security', 'Private key compromise'],
  [/hot wallet/i, 'security', 'Hot wallet compromise'],
  [/bridge (?:exploit|hack|attack)/i, 'security', 'Bridge exploit'],
  [/smart contract|flash loan|oracle manipulation|reentrancy/i, 'security', 'Smart contract exploit'],
  [/supply[- ]chain attack/i, 'security', 'Supply-chain compromise'],
  [/phish|social engineering|impersonat/i, 'security', 'Phishing incident'],
  [/insider/i, 'security', 'Insider incident'],
  [/\bhack|exploit|stolen|\btheft|\bheist|breach|drained|cyber ?attack|laundering of stolen/i, 'security', 'Exchange hack'],
  [/bankrupt|chapter 11|liquidation proceedings|insolven/i, 'operational', 'Insolvency or bankruptcy'],
  [/outage|downtime|\bdown for\b|offline|service disruption|trading halt|halts (?:trading|operations)/i, 'operational', 'Exchange downtime'],
  [/proof[- ]of[- ]reserves?|reserve ratio|\breserves\b/i, 'general', 'Reserve update'],
  [/lawsuit|sued|sues|class action|court|settle/i, 'regulatory', 'Lawsuit'],
  [/fined?\b|penalt|charges?\b|enforcement|pleads? guilty|sanction/i, 'regulatory', 'Enforcement action'],
  [/investigat|probe|subpoena/i, 'regulatory', 'Regulatory investigation'],
  [/licen[cs]e|approv|authori[sz]ation|MiCA|registration/i, 'regulatory', 'Licensing'],
  [/regulat|\bSEC\b|CFTC|\bFCA\b|\bMAS\b|\bFIU\b|\bban(?:s|ned)?\b|\blaw\b|compliance|central bank/i, 'regulatory', 'Regulatory development'],
];
export function categorise(text: string): { group: Group; category: string } {
  for (const [re, group, category] of RULES) if (re.test(text)) return { group, category };
  return { group: 'general', category: 'Financial development' };
}

const MULT: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 };
export function extractLoss(text: string): number | null {
  if (!/hack|exploit|stol|theft|drain|loss|lost|breach|heist/i.test(text)) return null;
  const m = text.match(/(?:US)?\$\s?(\d[\d,]*(?:\.\d+)?)\s?(k|mn|m|bn|b|thousand|million|billion)?\b/i);
  if (!m) return null;
  const v = parseFloat(m[1].replaceAll(',', '')) * (m[2] ? MULT[m[2].toLowerCase()] : 1);
  return Number.isFinite(v) && v >= 1e4 && v < 1e11 ? v : null;
}
export function verificationOf(text: string, official: boolean): Verification {
  if (/\bden(?:y|ies|ied)\b|disput|refut|\bfalse\b/i.test(text)) return 'Disputed';
  if (official) return 'Officially confirmed';
  if (/rumou?r|unconfirmed|alleged/i.test(text)) return 'Unverified';
  if (/suspected|possible|potential|investigating|appears to/i.test(text)) return 'Under investigation';
  return 'Credibly reported';
}
export function newsSeverity(group: Group, loss: number | null): Severity { return group === 'security' ? severityOf(loss) : 'Unknown'; }

const STOP = new Set('the a an of to in on for and or as at by with from after over its is are be has have crypto exchange says new this that amid into'.split(' '));
const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}$. ]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
export function similarity(a: string, b: string): number {
  const A = words(a), B = words(b); let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / (Math.min(A.size, B.size) || 1);
}
/** Fold reports of the same story into one item that lists every outlet. */
export function dedupe(items: NewsItem[]): NewsItem[] {
  const out: NewsItem[] = [];
  for (const it of [...items].sort((a, b) => b.t - a.t)) {
    const twin = out.find((o) => o.url === it.url || (Math.abs(o.t - it.t) < 2 * DAY && similarity(o.title, it.title) >= 0.72 && (o.exchangeIds.join() === it.exchangeIds.join())));
    if (!twin) { out.push({ ...it, alsoReportedBy: [...it.alsoReportedBy] }); continue; }
    if (twin.source !== it.source && !twin.alsoReportedBy.some((s) => s.label === it.source)) twin.alsoReportedBy.push({ label: it.source, url: it.url });
  }
  return out;
}

/** True only when the headline says this exchange itself was hit, not that it helped, traced or commented. */
export function isVictim(title: string, exchangeId: string): boolean {
  const e = byId.get(exchangeId); if (!e) return false;
  if (/freez|froze|helps?|trac(?:e|es|ing)|victims?|lesson|years? (?:after|since|ago)|anniversary|how to|warns?|den(?:y|ies|ied)|not hacked|history|biggest|largest|users? los|laundr/i.test(title)) return false;
  const n = e.aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const hit = '(?:hack(?:ed)?|breach(?:ed)?|exploit(?:ed)?|drained|theft|heist|cyber ?attack|security incident)';
  return new RegExp(`(?:${n})(?:['’]s)?\\s+(?:[\\w$.’'-]+\\s+){0,5}${hit}\\b`, 'i').test(title) || new RegExp(`${hit}\\s+(?:of|on|at|hits?)\\s+(?:[\\w-]+\\s+){0,3}(?:${n})\\b`, 'i').test(title);
}

/** Attach headlines to known incidents, and open a new record only when two or more outlets independently report the same exchange being hit. */
export function linkNews(incidents: Incident[], news: NewsItem[], now: number): Incident[] {
  const out = incidents.map((i) => ({ ...i, timeline: [...i.timeline], sources: [...i.sources] }));
  const orphans = new Map<string, NewsItem[]>();
  for (const n of news) {
    if (n.group !== 'security' && n.group !== 'recovery' && n.category !== 'Withdrawal suspension') continue;
    for (const ex of n.exchangeIds) {
      if (n.category === 'Withdrawal restoration' && n.exchangeIds.length === 1 && !/\bwill\b|plans?|expect|promis|hopes?|partial|\bsome\b|delay|\bto (?:resume|restore|reopen)/i.test(n.title)) for (const h of out) if (h.exchangeId === ex && h.withdrawalsHalted && n.t > h.occurred) { h.withdrawalsHalted = false; if (h.status === 'Ongoing') h.status = 'Recovering'; }
      const inc = out.find((i) => i.exchangeId === ex && i.group === 'security' && n.t >= i.occurred - DAY && n.t - i.occurred < 90 * DAY);
      if (inc) {
        if (n.exchangeIds.length > 1 && !isVictim(n.title, ex)) continue;
        const s: Source = { label: n.source, url: n.url };
        if (!inc.sources.some((x) => x.url === s.url) && inc.timeline.length < 16) { inc.timeline.push({ t: n.t, text: n.title, source: s }); inc.sources.push(s); }
      } else if (n.group === 'security' && now - n.t < 14 * DAY && isVictim(n.title, ex)) orphans.set(ex, [...(orphans.get(ex) ?? []), n]);
    }
  }
  for (const [ex, items] of orphans) {
    const outlets = new Map<string, Source>();
    for (const n of items) { outlets.set(n.source, { label: n.source, url: n.url }); n.alsoReportedBy.forEach((s) => outlets.set(s.label, s)); }
    if (outlets.size < 2) continue;
    const first = items.reduce((a, b) => (a.t < b.t ? a : b)), e = byId.get(ex)!;
    const losses = items.map((n) => ({ usd: extractLoss(n.title), source: { label: n.source, url: n.url } })).filter((x): x is { usd: number; source: Source } => x.usd != null);
    const loss = extractLoss(first.title) ?? losses[0]?.usd ?? null, day = Math.floor(first.t / DAY) * DAY;
    out.push({
      id: `${ex}-${new Date(day).toISOString().slice(0, 10).replaceAll('-', '')}`, exchangeId: ex, exchange: e.name, title: first.title, group: 'security', category: first.category,
      occurred: day, ingested: now, verification: items.some((n) => n.official) ? 'Officially confirmed' : 'Under investigation', severity: severityOf(loss), status: 'Newly reported',
      lossUsd: loss, lossNote: 'Taken from headlines and not checked by a person.', otherEstimates: losses.filter((l) => Math.abs(l.usd - (loss ?? 0)) > (loss ?? 0) * 0.1), recoveredUsd: null, customers: 'Unknown', withdrawalsHalted: false, chains: [],
      summary: `Detected automatically: ${outlets.size} separate outlets report a security incident at ${e.name}. Read the linked reports before relying on this record.`,
      sources: [...outlets.values()], timeline: items.map((n) => ({ t: n.t, text: n.title, source: { label: n.source, url: n.url } })), origin: 'headlines',
    });
  }
  for (const i of out) i.timeline.sort((a, b) => a.t - b.t);
  return out.sort((a, b) => b.occurred - a.occurred);
}
export { findExchanges };
