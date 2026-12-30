import type { Intel } from './types';
import { APP, DAY } from './config';
import { fmtM } from './archive';
export function report(x: Intel, days: 1 | 7): string {
  const now = Date.now(), inc = x.incidents.filter((i) => now - i.occurred < (days + 1) * DAY), news = x.news.filter((n) => now - n.t < days * DAY), d = (t: number) => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', nm = (id: string) => x.exchanges.find((e) => e.id === id)?.name ?? id;
  const down = x.health.filter((h) => !h.ok), st = x.status.filter((s) => !['Operational', 'Unknown'].includes(s.overall)), pick = (g: string) => news.filter((n) => n.group === g).slice(0, 12).map((n) => `- ${n.title} (${n.source}, ${d(n.t)}, ${n.verification.toLowerCase()}) ${n.url}`);
  const sec = (t: string, l: string[], none: string) => `## ${t}\n\n${l.length ? l.join('\n') : none}\n`;
  return [`# ${APP} ${days === 1 ? 'daily' : 'weekly'} report`, `Generated ${d(now)} from data synchronised ${d(x.generated)}.\n`, `Global Exchange Incident Index: ${x.index.value}/100 (${x.index.change >= 0 ? '+' : ''}${x.index.change} in 24 hours). Independent indicator, not an official market measure.\n`,
    sec('Incidents', inc.map((i) => `### ${i.title}\n\n${i.summary}\n\n- Date: ${d(i.occurred).slice(0, 10)}\n- Loss on record: ${i.lossUsd ? fmtM(i.lossUsd) : 'not published'}${i.lossNote ? ` (${i.lossNote})` : ''}\n- Verification: ${i.verification}. Severity: ${i.severity}. Status: ${i.status}\n- Sources: ${i.sources.slice(0, 5).map((s) => s.url).join(' , ')}\n`), 'No incidents recorded in this period.'),
    sec('Security headlines', pick('security'), 'None collected.'), sec('Regulatory headlines', pick('regulatory'), 'None collected.'), sec('Operations and recovery', [...pick('operational'), ...pick('recovery')], 'None collected.'),
    sec('Status issues now', st.map((s) => `- ${nm(s.exchangeId)}: ${s.overall} (${s.url})`), 'No reachable status source reports an issue.'),
    sec('Coverage', [`- ${x.health.length - down.length} of ${x.health.length} sources answered.`, ...down.map((h) => `- No data from ${h.name}: ${h.error}`)], ''),
    'Compiled from public sources. Not financial advice, and not evidence that any unlisted exchange is safe.'].join('\n');
}
