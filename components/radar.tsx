'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DAY } from '@/lib/config';
import { MARK, date, useData, useMarkers, usd, type Mark, type Pt } from './data';
import { Drawer } from './ui';
import { Flat } from './flat';
import { Graph } from './graph';
const Globe = dynamic(() => import('./globe'), { ssr: false });
type Mode = 'globe' | 'map' | 'radar' | 'graph' | 'heat';
const MODES: [Mode, string][] = [['globe', 'Globe'], ['map', 'Map'], ['radar', 'Radar'], ['graph', 'Network'], ['heat', 'Heatmap']];

export function Heat() {
  const { x } = useData(), [by, setBy] = useState<'n' | 'usd'>('n'); if (!x) return null;
  const y1 = new Date().getUTCFullYear(), ys = Array.from({ length: y1 - 2010 }, (_, i) => y1 - i), g = new Map<string, { n: number; usd: number; names: string[] }>();
  for (const i of x.incidents) if (i.group === 'security') { const d = new Date(i.occurred), k = `${d.getUTCFullYear()}-${d.getUTCMonth()}`, c = g.get(k) ?? { n: 0, usd: 0, names: [] }; c.n++; c.usd += i.lossUsd ?? 0; c.names.push(i.exchange); g.set(k, c); }
  const mx = Math.max(1, ...[...g.values()].map((c) => c.n)), sc = (c: { n: number; usd: number }) => by === 'n' ? c.n / mx : Math.max(0, (Math.log10(c.usd + 1) - 5) / 5);
  return <div className="heat"><div className="chips"><button className="chip" aria-pressed={by === 'n'} onClick={() => setBy('n')}>Number of incidents</button><button className="chip" aria-pressed={by === 'usd'} onClick={() => setBy('usd')}>Reported loss</button></div><table><thead><tr><th />{'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m) => <th key={m}>{m}</th>)}</tr></thead><tbody>{ys.map((y) => <tr key={y}><th>{y}</th>{Array.from({ length: 12 }, (_, m) => { const c = g.get(`${y}-${m}`), v = c ? Math.max(0.12, Math.min(1, sc(c))) : 0; return <td key={m} title={c ? `${c.names.join(', ')}. ${usd(c.usd)} reported.` : 'No record'} style={c ? { background: `color-mix(in oklab, var(--r) ${v * 100}%, var(--bg))`, color: v > 0.55 ? '#fff' : 'var(--t)' } : undefined}>{c ? by === 'n' ? c.n : usd(c.usd) : ''}</td>; })}</tr>)}</tbody></table></div>;
}

export function Stage({ full = false, inset }: { full?: boolean; inset?: { l: number; r: number; t: number; b: number } }) {
  const { x, settings } = useData(), [mode, setMode] = useState<Mode>('globe'), [country, setCountry] = useState(''), [sel, setSel] = useState<string[] | null>(null), [focus, setFocus] = useState<any>(null), box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<number | null>(null), [play, setPlay] = useState(false), [speed, setSpeed] = useState(1), [cats, setCats] = useState(['security', 'operational', 'regulatory', 'recovery']), [from, setFrom] = useState('2014-01-01');
  const rays = useMemo(() => x?.incidents.filter((i) => i.group === 'security' && cats.includes('security')) ?? [], [x, cats]);
  const pts = useMarkers(at, country, cats), t0 = Date.parse(from + 'T00:00:00Z') || Date.UTC(2014, 0, 1), now = useMemo(() => Date.now(), [x]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = useCallback((p: Pt[]) => setSel(p.map((q) => q.ex.id)), []), fail = useCallback(() => setMode('map'), []);
  const countries = useMemo(() => [...new Set(x?.exchanges.filter((e) => e.lat != null).map((e) => e.country))].sort(), [x]);
  useEffect(() => { if (!play) return; let raf = 0, l = performance.now(); const go = (t: number) => { const dt = Math.min(100, t - l); l = t; setAt((a) => { const n = (a ?? t0) + dt / 1000 * 60 * DAY * speed; if (n >= now) { setPlay(false); return null; } return n; }); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, [play, speed, t0, now]);
  const cur = useMemo(() => at == null ? [] : x?.incidents.filter((i) => cats.includes(i.group) && i.occurred <= at && at - i.occurred < 75 * DAY).slice(0, 4) ?? [], [at, x, cats]);
  const jump = (c: string) => { setCountry(c); const e = x?.exchanges.find((q) => q.country === c && q.lat != null); if (e) setFocus({ lat: e.lat, lon: e.lon, key: Date.now() }); };
  const ticks = useMemo(() => x?.incidents.filter((i) => i.occurred > t0 && cats.includes(i.group)) ?? [], [x, t0, cats]), counts = useMemo(() => { const c: Partial<Record<Mark, number>> = {}; pts.forEach((p) => c[p.mark] = (c[p.mark] ?? 0) + 1); return c; }, [pts]);
  const geo = mode === 'globe' || mode === 'map' || mode === 'radar';
  return <div className={`stagewrap ${full ? 'full' : ''} m-${mode}`} ref={box} style={inset ? { ['--il' as any]: inset.l + 'px', ['--ir' as any]: inset.r + 'px', ['--ib' as any]: inset.b + 'px' } : undefined}>
    <div className="stage">{mode === 'globe' && <Globe points={pts} motion={settings.motion} onPick={pick} focus={focus} inset={inset ?? { l: 0, r: 0, t: 62, b: 78 }} rays={rays} at={at} onFail={fail} />}{(mode === 'map' || mode === 'radar') && <Flat key={mode} mode={mode} points={pts} motion={settings.motion} onPick={pick} incidents={x?.incidents ?? []} at={at} />}{mode === 'graph' && <Graph compact />}{mode === 'heat' && <Heat />}</div>
    <div className="modes" role="group" aria-label="View">{MODES.map(([m, l]) => <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setSel(null); }}>{l}</button>)}</div>
    {mode === 'globe' && <p className="rayhint">Each ray is an incident from the last five years. Longer means a bigger loss.</p>}
    {geo && <select className="country" aria-label="Filter by jurisdiction" value={country} onChange={(e) => jump(e.target.value)}><option value="">All jurisdictions</option>{countries.map((c) => <option key={c}>{c}</option>)}</select>}
    {full && <button className="fs btn" onClick={() => document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen().catch(() => {})}>Full screen</button>}
    {geo && <ul className="key">{(Object.keys(MARK) as Mark[]).map((m) => <li key={m}><i className="dot" style={{ background: MARK[m].color }} />{MARK[m].label}<em className="mono">{counts[m] ?? 0}</em></li>)}</ul>}
    {geo && at != null && <div className="when"><strong className="mono">{date(at)}</strong>{cur.map((i) => <p key={i.id}><b>{i.exchange}</b> {i.lossUsd ? usd(i.lossUsd) : i.category}</p>)}</div>}
    {geo && <div className="tm"><button className="play" onClick={() => { if (!play && at == null) setAt(t0); setPlay(!play); }} aria-label={play ? 'Pause replay' : 'Play history'}>{play ? '❚❚' : '▶'}</button>
      <div className="scrub"><svg preserveAspectRatio="none" viewBox="0 0 1000 40" aria-hidden>{ticks.map((i) => { const h = i.lossUsd ? Math.max(5, Math.min(38, (Math.log10(i.lossUsd) - 5.5) * 9)) : 5; return <rect key={i.id} x={(i.occurred - t0) / (now - t0) * 998} y={40 - h} width={1.6} height={h} fill={i.group === 'regulatory' ? 'var(--b)' : i.severity === 'Critical' ? 'var(--r)' : i.severity === 'High' ? 'var(--o)' : 'var(--t3)'} opacity={at != null && i.occurred > at ? 0.3 : 1} />; })}</svg><input type="range" min={t0} max={now} step={DAY} value={at ?? now} onChange={(e) => { const v = +e.target.value; setPlay(false); setAt(v >= now - DAY ? null : v); }} aria-label="Time Machine date" aria-valuetext={date(at ?? now)} /></div>
      <button className="live" aria-pressed={at == null} onClick={() => { setAt(null); setPlay(false); }}>{at == null ? 'Live' : 'Back to live'}</button>
      {full && <><label>Speed<select value={speed} onChange={(e) => setSpeed(+e.target.value)}><option value={0.25}>¼×</option><option value={0.5}>½×</option><option value={1}>1×</option><option value={3}>3×</option><option value={8}>8×</option></select></label><label>From<input type="date" min="2011-01-01" max={new Date(now - 60 * DAY).toISOString().slice(0, 10)} value={from} onChange={(e) => { setFrom(e.target.value); setAt(null); }} /></label><div className="chips">{['security', 'operational', 'regulatory', 'recovery'].map((c) => <button key={c} className="chip" aria-pressed={cats.includes(c)} onClick={() => setCats((q) => q.includes(c) ? q.filter((z) => z !== c) : [...q, c])}>{c[0].toUpperCase() + c.slice(1)}</button>)}</div></>}</div>}
    {sel && <Drawer ids={sel} onClose={() => setSel(null)} />}
  </div>;
}
