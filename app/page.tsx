'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import dynamic from 'next/dynamic';
import { Count, Time, heat } from '@/components/charts';
import { SEV } from '@/components/viz';
import { ago, load, save, useData, usd } from '@/components/data';
import { Comps, Logo, Out, Tag } from '@/components/ui';
import { DAY } from '@/lib/config';
import { OPEN, levelOf } from '@/lib/score';

const Stage = dynamic(() => import('@/components/radar').then((m) => m.Stage), { ssr: false });

export default function Overview() {
  const { x, error, refresh, settings } = useData(), [w, setW] = useState({ l: 316, r: 348, lo: true, ro: true, bo: true }), [vw, setVw] = useState(1600), wide = vw > 1180, drag = useRef<{ s: 'l' | 'r'; x: number; w: number } | null>(null);
  useEffect(() => { setW(load('cs-panels', { l: 316, r: 348, lo: true, ro: true, bo: true })); const f = () => setVw(innerWidth); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  /* Panels keep the chosen width but give way to the globe on smaller screens. */
  const pl = Math.round(Math.min(w.l, Math.max(236, vw * 0.21))), pr = Math.round(Math.min(w.r, Math.max(252, vw * 0.225)));
  const up = (p: Partial<typeof w>) => setW((q) => { const n = { ...q, ...p }; save('cs-panels', n); return n; });
  const grip = (s: 'l' | 'r') => ({ className: `grip ${s}`, role: 'separator', 'aria-orientation': 'vertical' as const, 'aria-label': 'Resize panel', tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 16 : e.key === 'ArrowLeft' ? -16 : 0; if (d) up({ [s]: Math.max(230, Math.min(520, w[s] + (s === 'l' ? d : -d))) }); }, onPointerDown: (e: PE) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { s, x: e.clientX, w: w[s] }; }, onPointerMove: (e: PE) => { const d = drag.current; if (d) up({ [d.s]: Math.max(230, Math.min(520, d.w + (d.s === 'l' ? 1 : -1) * (e.clientX - d.x))) }); }, onPointerUp: () => { drag.current = null; } });
  const now = Date.now(), y = new Date().getUTCFullYear(), dex = new Set(x?.exchanges.filter((e) => e.kind === 'dex').map((e) => e.id)), sec = x?.incidents.filter((i) => i.group === 'security' && !dex.has(i.exchangeId)) ?? [], yr = sec.filter((i) => new Date(i.occurred).getUTCFullYear() === y), lost = yr.reduce((s, i) => s + (i.lossUsd ?? 0), 0), rec = yr.reduce((s, i) => s + (i.recoveredUsd ?? 0), 0);
  const day = x?.incidents.filter((i) => now - i.occurred < 2 * DAY).length ?? 0, ongoing = sec.filter((i) => i.verification === 'Officially confirmed' && OPEN.has(i.status) && now - i.occurred < 180 * DAY), halt = new Set([...(x?.incidents.filter((i) => i.withdrawalsHalted && i.status === 'Ongoing').map((i) => i.exchangeId) ?? []), ...(x?.status.filter((s) => s.components.some((c) => /withdraw/i.test(c.name) && !['Operational', 'Unknown'].includes(c.level))).map((s) => s.exchangeId) ?? [])]).size;
  const reg = x?.news.filter((n) => n.group === 'regulatory' && now - n.t < 7 * DAY).length ?? 0, por = x?.exchanges.filter((e) => e.kind === 'cex' && x.markets[e.id]?.tvl).length ?? 0, st = x?.status ?? [], good = st.filter((s) => s.overall === 'Operational').length, unk = st.filter((s) => s.overall === 'Unknown').length;
  const cats = Object.entries(yr.reduce<Record<string, number>>((a, i) => { a[i.category] = (a[i.category] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5), newsOk = !!x?.news.length, feed = x?.news.filter((n) => n.group !== 'general').slice(0, 30) ?? [], tick = [...(x?.incidents.slice(0, 6).map((i) => ({ k: i.id, t: `${i.title} (${i.verification.toLowerCase()})`, h: `/incidents/${i.id}` })) ?? []), ...feed.slice(0, 10).map((n) => ({ k: n.id, t: `${n.title} (${n.source})`, h: n.url }))];
  const bal = x ? x.exchanges.filter((e) => e.kind === 'cex' && x.markets[e.id]?.change1d != null).sort((p, q) => x.markets[q.id].tvl! - x.markets[p.id].tvl!).slice(0, 12) : [];
  const top = x?.incidents.filter((i) => now - i.occurred < 45 * DAY).slice(0, 6) ?? [], strip = wide && w.bo && bal.length > 0;
  return <div className="cmd" style={{ ['--pl' as any]: pl + 'px', ['--pr' as any]: pr + 'px' }}>
    <h1 className="vh">Overview</h1>
    <div className="cstage"><Stage inset={wide ? { l: w.lo ? pl + 16 : 0, r: w.ro ? pr + 16 : 0, t: 62, b: strip ? 158 : 80 } : { l: 0, r: 0, t: 78, b: 70 }} /></div>
    {w.lo && <aside className="pane left"><div {...grip('l')} />
      <section className="idx"><div className="sech"><h2>Incident index</h2><button className="x" onClick={() => up({ lo: false })} aria-label="Hide left panel">×</button></div>
        <p className="big"><strong style={{ color: x ? heat(x.index.value) : undefined }}>{x ? <Count v={x.index.value} /> : '–'}</strong><span><b>{x ? levelOf(x.index.value) : 'Loading'}</b>{x && <small>{x.index.change ? `${x.index.change > 0 ? '+' : '−'}${Math.abs(x.index.change)} in 24 hours` : 'No change in 24 hours'}</small>}</span></p>
        <div className="scalebar"><i style={{ left: `${x?.index.value ?? 0}%` }} /></div>
        {x && <Time t={x.index.history.map((h) => h.t)} series={[{ name: 'Index', color: 'var(--hot)', v: x.index.history.map((h) => h.v) }]} h={112} max={100} />}
        {x && <details><summary>How it works</summary><Comps c={x.index.components} /><p className="note">Weighted from dated public reports only. Not an official market indicator, and quiet reporting is not the same as safety. <Link href="/settings#method">Full method</Link></p></details>}</section>
      <section className="lost" data-wait={!x}><h2>Reported lost in {y}</h2><dd><Count v={lost} f={usd} /></dd><p>{yr.length} incidents. {rec ? `${usd(rec)} recovered from attackers.` : 'No recovery from attackers published.'}</p></section>
      <dl className="mini" data-wait={!x}><div><dd><Count v={ongoing.length} /></dd><dt>Confirmed, still open</dt></div><div><dd style={halt ? { color: 'var(--o)' } : undefined}><Count v={halt} /></dd><dt>Withdrawals restricted</dt></div><div><dd><Count v={day} /></dd><dt>New in 48 hours</dt></div><div><dd><Count v={x?.exchanges.filter((e) => !e.defunct).length ?? 0} /></dd><dt>Exchanges monitored</dt></div><div><dd>{por || 'No data'}</dd><dt>Reserves tracked</dt></div><div><dd>{newsOk ? reg : 'No data'}</dd><dt>Regulatory headlines, 7d</dt></div></dl>
      {st.length > 0 && <section><div className="sech"><h2>Operational status</h2><Link href="/status">All</Link></div><div className="pips">{st.map((s) => <Link href={`/exchanges/${s.exchangeId}`} key={s.exchangeId} aria-label={`${x!.exchanges.find((e) => e.id === s.exchangeId)?.name}: ${s.overall}`} title={`${x!.exchanges.find((e) => e.id === s.exchangeId)?.name}: ${s.overall}`} className={{ Operational: 'g', Unknown: 'n', 'Scheduled maintenance': 'b', 'Degraded performance': 'y', 'Partial outage': 'o', 'Major outage': 'r' }[s.overall]} />)}</div><p className="note">{good} operational, {st.length - good - unk} with issues, {unk} not answering.</p></section>}
      <section><div className="sech"><h2>Incident types in {y}</h2></div><ul className="dist">{cats.map(([k, n]) => <li key={k}><span>{k}</span><em className="mono">{n}</em><i style={{ width: `${n / cats[0][1] * 100}%` }} /></li>)}</ul></section>
    </aside>}
    {w.ro && <aside className="pane right"><div {...grip('r')} /><div className="sech"><h2>Live intelligence</h2><button className="x" onClick={() => up({ ro: false })} aria-label="Hide right panel">×</button></div>
      {error && !x && <div className="empty"><p>Data did not load. {error}.</p><button className="btn" onClick={refresh}>Try again</button></div>}
      <div className="feed">{top.map((i) => <Link key={i.id} href={`/incidents/${i.id}`} className="brk" style={{ ['--k' as any]: SEV[i.severity] }}><header><Logo e={{ id: i.exchangeId, name: i.exchange }} size={26} /><b>{i.exchange}</b><time>{ago(i.occurred)}</time></header><p className="bt">{i.title}</p><footer><strong className={i.lossUsd ? 'mono' : 'txt'}>{i.lossUsd ? usd(i.lossUsd) : i.withdrawalsHalted ? 'Withdrawals paused' : 'No figure'}</strong><Tag v={i.status} /></footer></Link>)}
        {feed.length > 0 && <h3>Headlines</h3>}{feed.map((n) => <div key={n.id} className="fi"><Out url={n.url}>{n.title}</Out><p><span>{n.source}</span><time>{ago(n.t)}</time></p></div>)}{x && !feed.length && <p className="empty">No news source answered in the last sync. Records above come from the incident archive. <Link href="/settings#sources">Check sources</Link></p>}</div></aside>}
    {!w.lo && <button className="reopen l" onClick={() => up({ lo: true })}>Show index</button>}{!w.ro && <button className="reopen r" onClick={() => up({ ro: true })}>Show feed</button>}
    {w.bo && bal.length > 0 && <div className="balstrip" style={wide ? { left: w.lo ? pl + 28 : 14, right: w.ro ? pr + 28 : 14 } : undefined}>{bal.map((e) => { const c = x!.markets[e.id].change1d!; return <Link key={e.id} href={`/exchanges/${e.id}`} title="Tracked balance and 24 hour change, price moves included"><Logo e={e} size={26} /><span><b>{e.name}</b><small className="mono">{usd(x!.markets[e.id].tvl)}<em style={{ color: c < 0 ? 'var(--o)' : 'var(--g)' }}>{c > 0 ? '+' : ''}{c.toFixed(1)}%</em></small></span></Link>; })}</div>}
    <footer className="base"><div className={`ticker ${settings.motion ? '' : 'still'}`}><div>{[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>{tick.map((q) => q.h.startsWith('/') ? <Link key={q.k} href={q.h} tabIndex={k ? -1 : 0}>{q.t}</Link> : <a key={q.k} href={q.h} target="_blank" rel="noopener noreferrer" tabIndex={k ? -1 : 0}>{q.t}</a>)}</span>)}</div></div></footer>
  </div>;
}
