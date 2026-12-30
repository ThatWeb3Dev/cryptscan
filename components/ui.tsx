'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Component, Exchange, Incident, NewsItem, Risk, StatusLevel } from '@/lib/types';
import { MARK, ago, date, markOf, stamp, usd, useData } from './data';
import { heat } from './charts';

const TONE: Record<string, string> = { Critical: 'r', High: 'o', Moderate: 'y', Low: 'n', Unknown: 'n', 'Officially confirmed': 'g', 'Credibly reported': 'b', 'Under investigation': 'y', Unverified: 'n', Disputed: 'o', 'Newly reported': 'y', Ongoing: 'r', Contained: 'b', Recovering: 'b', Resolved: 'g', Operational: 'g', 'Degraded performance': 'y', 'Partial outage': 'o', 'Major outage': 'r', 'Scheduled maintenance': 'b' };
export const Tag = ({ v, k }: { v: string; k?: string }) => <span className={`tag ${TONE[v] ?? 'n'}`}>{k && <small>{k}</small>}{v}</span>;
const hue = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
export function Logo({ e, size = 24 }: { e: { id: string; name: string }; size?: number }) {
  const { x } = useData(), ex = x?.exchanges.find((q) => q.id === e.id), host = ex && !ex.defunct ? new URL(ex.site).hostname.replace(/^www\./, '') : '';
  const srcs = [x?.markets[e.id]?.logo, host && `https://icons.duckduckgo.com/ip3/${host}.ico`].filter(Boolean) as string[], [n, setN] = useState(0), src = srcs[n];
  return <span className="logo" style={{ width: size, height: size, fontSize: size * 0.42, ...(src ? {} : { background: `oklch(var(--lgl) .07 ${hue(e.name)})`, color: 'var(--t)' }) }}>{src ? <img src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setN(n + 1)} /> : e.name.replace(/^(The|Mt\.) /, '').slice(0, 1).toUpperCase()}</span>;
}
export function Page({ title, lead, children, actions, viz, cls = '' }: { title: ReactNode; lead?: ReactNode; children: ReactNode; actions?: ReactNode; viz?: ReactNode; cls?: string }) {
  const { x, error, refresh } = useData();
  return <div className={`page ${cls}`}><header className={`head ${viz ? 'hv' : ''}`}><div><h1>{title}</h1>{lead && <p>{lead}</p>}{viz && actions && <div className="acts">{actions}</div>}</div>{viz ?? (actions && <div className="acts">{actions}</div>)}</header>{x ? children : error ? <div className="empty big"><p>Data did not load. {error}.</p><button className="btn" onClick={refresh}>Try again</button></div> : <div className="skel" aria-label="Loading"><i /><i /><i /></div>}</div>;
}
export const Sec = ({ t, children, note, side, cls = '' }: { t: string; children: ReactNode; note?: ReactNode; side?: ReactNode; cls?: string }) => <section className={`sec ${cls}`}><div className="sech"><h2>{t}</h2>{side}</div>{children}{note && <p className="note">{note}</p>}</section>;
export const Out = ({ url, children }: { url: string; children: ReactNode }) => /^https?:\/\//.test(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>;
const SEVC = { Critical: 'var(--r)', High: 'var(--o)', Moderate: 'var(--y)', Low: 'var(--t3)', Unknown: 'var(--t3)' };
export const IncRow = ({ i }: { i: Incident }) => <Link href={`/incidents/${i.id}`} className="irow"><Logo e={{ id: i.exchangeId, name: i.exchange }} size={34} /><span className="ititle"><b>{i.title}</b><small><time>{date(i.occurred)}</time>{i.category}</small></span><span className="mag"><em className="mono">{i.lossUsd ? usd(i.lossUsd) : 'No figure'}</em><i><u style={{ width: `${i.lossUsd ? Math.max(3, Math.min(100, (Math.log10(i.lossUsd) - 5.6) / 4.2 * 100)) : 0}%`, background: SEVC[i.severity] }} /></i></span><Tag v={i.verification} /><Tag v={i.status} /></Link>;
export function NewsCard({ n, lead }: { n: NewsItem; lead?: boolean }) {
  const { x } = useData(), ex = n.exchangeIds.map((id) => x?.exchanges.find((e) => e.id === id)).filter(Boolean) as Exchange[];
  return <article className={`news ${lead ? 'top1' : ''}`}><div className="nlogo">{ex[0] ? <Logo e={ex[0]} size={lead ? 44 : 32} /> : <span className="logo" style={{ width: 32, height: 32 }}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M2 3h12v10H2zM4.5 6h7M4.5 8.5h7M4.5 11h4" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg></span>}</div><div><h3><Out url={n.url}>{n.title}</Out></h3><p className="meta"><b>{n.source}</b><time title={stamp(n.t)}>{ago(n.t)}</time>{ex.slice(0, 3).map((e) => <Link key={e.id} href={`/exchanges/${e.id}`}>{e.name}</Link>)}</p>{n.summary && <p className="sum">{n.summary} {n.summaryBy === 'ai' && <span className="by">AI summary</span>}</p>}{n.original && <p className="sum">Original: {n.original}</p>}<div className="tags"><Tag v={n.category} /><Tag v={n.verification} />{n.severity !== 'Unknown' && <Tag v={n.severity} k="Severity" />}{n.alsoReportedBy.length > 0 && <details><summary>{n.alsoReportedBy.length} more {n.alsoReportedBy.length === 1 ? 'outlet' : 'outlets'}</summary>{n.alsoReportedBy.map((s) => <Out key={s.url} url={s.url}>{s.label} </Out>)}</details>}</div></div></article>;
}
export const Comps = ({ c }: { c: Component[] }) => <ul className="comps">{c.map((q) => <li key={q.name}><span>{q.name}</span><em className="mono">{q.points}/{q.max}</em><div><i style={{ width: `${q.points / q.max * 100}%`, background: heat(q.points / q.max * 100) }} /></div><small>{q.detail}</small></li>)}</ul>;
export const RiskBlock = ({ r }: { r: Risk }) => <><dl className="kv"><dt>Data coverage</dt><dd>{r.coverage}%</dd><dt>Confidence</dt><dd>{r.confidence}</dd></dl><Comps c={r.components} /></>;
export const Watch = ({ id }: { id: string }) => { const { watch, toggleWatch } = useData(), on = watch.includes(id); return <button className="btn" aria-pressed={on} onClick={() => toggleWatch(id)}>{on ? 'Following' : 'Follow'}</button>; };
export const STLV: StatusLevel[] = ['Major outage', 'Partial outage', 'Degraded performance', 'Scheduled maintenance', 'Unknown', 'Operational'];

export function Drawer({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { x } = useData(), [cur, setCur] = useState(ids[0]), ref = useRef<HTMLElement>(null); useEffect(() => { setCur(ids[0]); ref.current?.focus(); }, [ids]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const e = x?.exchanges.find((q) => q.id === cur); if (!x || !e) return null;
  const inc = x.incidents.filter((i) => i.exchangeId === e.id), l = inc[0], st = x.status.find((s) => s.exchangeId === e.id), m = x.markets[e.id], nw = x.news.filter((n) => n.exchangeIds.includes(e.id)).slice(0, 4), wd = st?.components.filter((c) => /withdraw/i.test(c.name)), mark = MARK[markOf(inc, Date.now())];
  return <aside className="drawer" ref={ref} tabIndex={-1} aria-label={`${e.name} intelligence`}><button className="x" onClick={onClose} aria-label="Close panel">×</button>
    {ids.length > 1 && <div className="chips">{ids.slice(0, 14).map((id) => <button key={id} className="chip" aria-pressed={id === cur} onClick={() => setCur(id)}>{x.exchanges.find((q) => q.id === id)?.name}</button>)}</div>}
    <div className="dh"><Logo e={e} size={40} /><div><h2>{e.name}</h2><p>{e.country}</p></div></div><p className="mline"><i className="dot" style={{ background: mark.color }} />{mark.label}</p>
    {l ? <><h3>Latest record</h3><Link href={`/incidents/${l.id}`} className="dlast"><b>{l.title}</b><span>{l.summary}</span></Link><div className="tags"><Tag v={l.severity} k="Severity" /><Tag v={l.verification} /><Tag v={l.status} /></div></> : <p className="note">No incident on record. That is not evidence of safety.</p>}
    <dl className="kv"><dt>Reported loss</dt><dd>{l?.lossUsd ? usd(l.lossUsd) : 'Not available'}</dd><dt>Withdrawals</dt><dd>{inc.some((i) => i.withdrawalsHalted && i.status === 'Ongoing') ? 'Reported suspended' : wd?.length ? wd.every((c) => c.level === 'Operational') ? 'Operational' : wd.find((c) => c.level !== 'Operational')!.level : 'Not published'}</dd><dt>Platform status</dt><dd>{st?.overall ?? 'Not published'}</dd><dt>Tracked reserves</dt><dd>{m?.tvl ? usd(m.tvl) : 'Not available'}</dd></dl>
    {nw.length > 0 && <><h3>Recent coverage</h3><ul className="rows">{nw.map((n) => <li key={n.id}><Out url={n.url}>{n.title}</Out><small>{n.source}, {ago(n.t)}</small></li>)}</ul></>}
    <p className="note">The marker shows the listed jurisdiction, not where an attack came from.</p><div className="acts"><Link className="btn solid" href={`/exchanges/${e.id}`}>Open profile</Link><Watch id={e.id} /></div></aside>;
}
