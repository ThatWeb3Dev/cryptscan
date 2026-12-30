'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import Link from 'next/link';
import { RELATIONS } from '@/lib/archive';
import { C } from './theme';
import { fit } from './overlay';
import { date, useData } from './data';

interface N extends SimulationNodeDatum { id: string; label: string; type: string; r: number; href?: string; url?: string }
interface L { source: any; target: any; label: string; url?: string }
export const NODE: Record<string, string> = { Exchange: '#ebe8e1', Incident: '#ff6b5e', 'Blockchain network': '#3987e5', Jurisdiction: '#7f868a', 'Custody provider': '#c98500', 'Stablecoin issuer': '#199e70', 'Technology provider': '#d55181', Owner: '#9887ef' };
export function Graph({ compact }: { compact?: boolean }) {
  const { x, settings } = useData(), [sel, setSel] = useState<string>('coinbase'), [on, setOn] = useState<string[]>(['Incident', 'Jurisdiction', 'Custody provider', 'Stablecoin issuer', 'Technology provider', 'Owner', 'Blockchain network']), ref = useRef<HTMLCanvasElement>(null), pick = useRef(setSel); pick.current = setSel;
  const g = useMemo(() => {
    if (!x) return null; const nodes = new Map<string, N>(), links: L[] = [], add = (n: N) => { if (!nodes.has(n.id)) nodes.set(n.id, n); };
    const use = x.exchanges.filter((e) => e.kind === 'cex' && (RELATIONS.some((r) => r.from === e.id) || x.incidents.some((i) => i.exchangeId === e.id && Date.now() - i.occurred < 900 * 864e5) || e.llama));
    for (const e of use) {
      add({ id: e.id, label: e.name, type: 'Exchange', r: 6.5, href: `/exchanges/${e.id}` });
      if (on.includes('Jurisdiction')) { add({ id: 'c:' + e.country, label: e.country, type: 'Jurisdiction', r: 4 }); links.push({ source: e.id, target: 'c:' + e.country, label: `Listed jurisdiction: ${e.country}` }); }
      if (on.includes('Blockchain network')) for (const c of (x.markets[e.id]?.chains ?? []).slice(0, 5)) { add({ id: 'n:' + c, label: c, type: 'Blockchain network', r: 4 }); links.push({ source: e.id, target: 'n:' + c, label: `Attributed wallets on ${c}`, url: `https://defillama.com/protocol/${e.llama}` }); }
      if (on.includes('Incident')) for (const i of x.incidents.filter((i) => i.exchangeId === e.id && i.group === 'security').slice(0, 3)) { add({ id: 'i:' + i.id, label: `${date(i.occurred)}, ${i.category}`, type: 'Incident', r: 3 + { Critical: 3, High: 2, Moderate: 1, Low: 0, Unknown: 0 }[i.severity], href: `/incidents/${i.id}` }); links.push({ source: e.id, target: 'i:' + i.id, label: i.title, url: i.sources[0].url }); }
    }
    for (const r of RELATIONS) if (on.includes(r.type) && nodes.has(r.from)) { const id = r.type === 'Blockchain network' ? 'n:' + r.to : 'o:' + r.to; add({ id, label: r.to, type: r.type, r: 5, url: r.url }); links.push({ source: r.from, target: id, label: `${r.to}: ${r.label}`, url: r.url }); }
    return { nodes: [...nodes.values()], links };
  }, [x, on]);
  const st = useRef({ sel, motion: settings.motion }); st.current = { sel, motion: settings.motion };
  useEffect(() => {
    if (!g || !ref.current) return; const cv = ref.current, w0 = cv.clientWidth, h0 = cv.clientHeight;
    const sim = forceSimulation<N>(g.nodes).force('l', forceLink<N, any>(g.links).id((n: N) => n.id).distance(42).strength(0.5)).force('q', forceManyBody().strength(-85)).force('c', forceCenter(w0 / 2, h0 / 2)).force('x', forceX(w0 / 2).strength(0.045)).force('y', forceY(h0 / 2).strength(0.075)).force('k', forceCollide<N>().radius((n) => n.r + 5)).stop();
    for (let i = 0; i < (st.current.motion ? 90 : 300); i++) sim.tick(); if (st.current.motion) sim.alpha(0.25);
    let raf = 0, hover: N | null = null, drag: N | null = null, moved = 0;
    const near = (p: { x: number; y: number }) => g.nodes.reduce<{ n: N | null; d: number }>((b, n) => { const d = Math.hypot(n.x! - p.x, n.y! - p.y); return d < Math.max(12, n.r + 5) && d < b.d ? { n, d } : b; }, { n: null, d: 99 }).n;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); if (document.hidden) return; if (sim.alpha() > 0.01) sim.tick(); const { c, w, h } = fit(cv);
      for (const n of g.nodes) { n.x = Math.max(12, Math.min(w - 12, n.x!)); n.y = Math.max(12, Math.min(h - 12, n.y!)); }
      const f = hover?.id ?? st.current.sel, near1 = new Set([f]); for (const l of g.links) { if (l.source.id === f) near1.add(l.target.id); if (l.target.id === f) near1.add(l.source.id); }
      for (const l of g.links) { const a = l.source.id === f || l.target.id === f; c.beginPath(); c.moveTo(l.source.x, l.source.y); c.lineTo(l.target.x, l.target.y); c.strokeStyle = a ? C('rgba(235,232,225,.55)') : C('rgba(200,215,220,.09)'); c.lineWidth = a ? 1.2 : 0.7; c.stroke(); if (a && st.current.motion) { const k = (t / 2200) % 1; c.beginPath(); c.arc(l.source.x + (l.target.x - l.source.x) * k, l.source.y + (l.target.y - l.source.y) * k, 1.7, 0, 7); c.fillStyle = C('#ebe8e1'); c.fill(); } }
      c.font = '11px "Geist Variable", sans-serif'; c.textBaseline = 'middle'; for (const n of g.nodes) { const a = near1.has(n.id); if (!a && n.type !== 'Exchange') continue; c.globalAlpha = a ? 1 : 0.5; const tw = c.measureText(n.label).width, r = n.x! + n.r + 5 + tw > w; c.textAlign = r ? 'right' : 'left'; const lx = r ? n.x! - n.r - 5 : n.x! + n.r + 5; if (a) { c.fillStyle = C('rgba(6,7,8,.8)'); c.fillRect(r ? lx - tw - 2 : lx - 2, n.y! - 7, tw + 4, 14); } c.fillStyle = C('#ebe8e1'); c.fillText(n.label, lx, n.y!); } c.globalAlpha = 1;
      for (const n of g.nodes) { const a = near1.has(n.id); c.globalAlpha = a ? 1 : 0.42; c.beginPath(); c.arc(n.x!, n.y!, n.r, 0, 7); c.fillStyle = C(NODE[n.type]); c.fill(); if (n.id === f) { c.lineWidth = 1.5; c.strokeStyle = C('#ebe8e1'); c.beginPath(); c.arc(n.x!, n.y!, n.r + 4, 0, 7); c.stroke(); } } c.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame); const xy = (e: MouseEvent) => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const dn = (e: PointerEvent) => { drag = near(xy(e)); moved = 0; if (drag) cv.setPointerCapture(e.pointerId); }, mv = (e: PointerEvent) => { const p = xy(e); if (drag) { moved++; drag.fx = p.x; drag.fy = p.y; sim.alpha(0.2); } else { hover = near(p); cv.style.cursor = hover ? 'pointer' : 'default'; } }, up = () => { if (drag) { if (moved < 3 && drag.type === 'Exchange') pick.current(drag.id); drag.fx = drag.fy = null; } drag = null; };
    const lv = () => { hover = null; }; cv.addEventListener('pointerdown', dn); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointerleave', lv);
    return () => { cancelAnimationFrame(raf); sim.stop(); cv.removeEventListener('pointerdown', dn); cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointerleave', lv); };
  }, [g]);
  const ls = g?.links.filter((l) => (l.source.id ?? l.source) === sel) ?? [], e = x?.exchanges.find((q) => q.id === sel);
  const canvas = <canvas ref={ref} className="fill" role="img" aria-label="Graph of documented relationships. The list beside it carries the same information." />;
  if (compact) return <div className="geo in">{canvas}</div>;
  return <div className="split wide"><div><div className="chips">{Object.keys(NODE).slice(1).map((k) => <button key={k} className="chip" aria-pressed={on.includes(k)} onClick={() => setOn((o) => o.includes(k) ? o.filter((q) => q !== k) : [...o, k])}><i style={{ background: C(NODE[k]) }} />{k}</button>)}</div><div className="stage tall">{canvas}</div></div>
    <aside><label className="field">Exchange<select value={sel} onChange={(q) => setSel(q.target.value)}>{g?.nodes.filter((n) => n.type === 'Exchange').sort((a, b) => a.label.localeCompare(b.label)).map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
      {e && <p className="lead"><Link href={`/exchanges/${e.id}`}>{e.name}</Link> has {ls.length} documented {ls.length === 1 ? 'link' : 'links'}.</p>}<ul className="rows">{ls.map((l, i) => <li key={i}>{l.url ? <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a> : l.label}</li>)}</ul><p className="note">Only relationships with a public source are drawn. Missing links mean undocumented here, not absent.</p></aside></div>;
}
