'use client';
import Link from 'next/link';
import { stamp, useData } from '@/components/data';
import { Logo, Out, Page, STLV, Tag } from '@/components/ui';
const CL: Record<string, string> = { Operational: 'g', Unknown: 'n', 'Scheduled maintenance': 'b', 'Degraded performance': 'y', 'Partial outage': 'o', 'Major outage': 'r' };
export default function P() {
  const { x } = useData(), s = [...(x?.status ?? [])].sort((a, b) => STLV.indexOf(a.overall) - STLV.indexOf(b.overall) || a.basis.localeCompare(b.basis));
  const good = s.filter((q) => q.overall === 'Operational').length;
  return <Page title="Status centre" lead="What each exchange’s own systems say right now. An outage is an operational event and is never filed as a security incident on its own." viz={x && <div className="stsum"><p><strong>{good}</strong><span>of {s.length} operational</span></p><div className="pips lg">{[...s].reverse().map((q) => <i key={q.exchangeId} title={`${x.exchanges.find((z) => z.id === q.exchangeId)?.name}: ${q.overall}`} className={CL[q.overall]} />)}</div></div>}><div className="stgrid">{s.map((q) => { const e = x!.exchanges.find((z) => z.id === q.exchangeId)!; return <article key={q.exchangeId} className={`${CL[q.overall]} ${q.overall === 'Operational' ? '' : 'iss'}`}><header><Logo e={e} size={32} /><Link href={`/exchanges/${e.id}`}><b>{e.name}</b></Link><Tag v={q.overall} /></header>{q.error ? <p className="note">Source not answering: {q.error}. Status is unknown, not down.</p> : <ul className="svc">{q.components.slice(0, 8).map((c) => <li key={c.name}><span>{c.name}</span><Tag v={c.level} /></li>)}</ul>}<footer><Out url={q.url}>{q.basis}</Out>{q.checked && <time className="mono">{stamp(q.checked)}</time>}</footer></article>; })}</div><p className="note">“Public API probe” only means the trading API answered our request. Uptime history is not shown because this version does not store past checks.</p></Page>;
}
