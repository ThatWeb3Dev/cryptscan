'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hierarchy, treemap } from 'd3-hierarchy';
import { date, usd, useData } from './data';
export const SERIES = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'], OTHER = 'var(--c0)';
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
export function useWidth<T extends HTMLElement>() { const r = useRef<T>(null), [w, set] = useState(0); useIso(() => { if (!r.current) return; const o = new ResizeObserver(([e]) => set(e.contentRect.width)); o.observe(r.current); return () => o.disconnect(); }, []); return [r, w] as const; }
const nice = (m: number) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)), k = m / p; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p; };
export function Count({ v, f = (n: number) => Math.round(n).toLocaleString('en-US') }: { v: number; f?: (n: number) => string }) {
  const { settings } = useData(), [n, set] = useState(v), from = useRef(0);
  useEffect(() => { if (!settings.motion || document.hidden) { set(v); from.current = v; return; } const a = from.current, t0 = performance.now(); let raf = 0; const go = (t: number) => { const k = Math.min(1, (t - t0) / 900), e = 1 - (1 - k) ** 3; set(a + (v - a) * e); if (k < 1) raf = requestAnimationFrame(go); else from.current = v; }; raf = requestAnimationFrame(go); return () => { cancelAnimationFrame(raf); set(v); }; }, [v, settings.motion]);
  return <>{f(n)}</>;
}
export interface Ser { name: string; color: string; v: number[] }
/** Line, area or stacked area over time with a crosshair. */
export function Time({ t, series, h = 200, f = (n) => String(Math.round(n)), stack, max, area = true, marks }: { t: number[]; series: Ser[]; h?: number; f?: (n: number) => string; stack?: boolean; max?: number; area?: boolean; marks?: { t: number; color: string }[] }) {
  const [r, w] = useWidth<HTMLDivElement>(), [i, set] = useState<number | null>(null), L = 46, B = 20, T = 8, iw = Math.max(1, w - L - 6), ih = h - B - T;
  if (t.length < 2) return <p className="empty">Not enough history to draw a chart.</p>;
  const cum = series.map((_, k) => t.map((_, j) => stack ? series.slice(0, k + 1).reduce((s, q) => s + q.v[j], 0) : series[k].v[j])), top = max ?? nice(Math.max(...cum.flat(), 0)), X = (q: number) => L + (q - t[0]) / (t.at(-1)! - t[0]) * iw, Y = (v: number) => T + ih - v / top * ih, line = (a: number[]) => a.map((v, j) => `${j ? 'L' : 'M'}${X(t[j]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const span = t.at(-1)! - t[0], nt = Math.max(2, Math.min(7, Math.floor(iw / 95))), tl = (q: number) => new Date(q).toLocaleDateString('en-GB', span > 4e10 ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const move = (x: number) => { const q = t[0] + (x - L) / iw * span; let b = 0; for (let j = 1; j < t.length; j++) if (Math.abs(t[j] - q) < Math.abs(t[b] - q)) b = j; set(b); };
  return <div className="chart" ref={r} style={{ height: h }}>{w > 0 && <svg width={w} height={h} role="img" tabIndex={0} aria-label={`${series.map((s) => s.name).join(', ')} from ${date(t[0])} to ${date(t.at(-1)!)}. Latest: ${series.map((s) => `${s.name} ${f(s.v.at(-1)!)}`).join(', ')}`} onPointerMove={(e) => move(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => set(null)} onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); set((q) => Math.max(0, Math.min(t.length - 1, (q ?? t.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1)))); } }}>
    {[0, 0.5, 1].map((k) => <g key={k}><line x1={L} x2={w - 6} y1={Y(top * k)} y2={Y(top * k)} className="grid" /><text x={L - 8} y={Y(top * k) + 4} textAnchor="end">{f(top * k)}</text></g>)}
    {Array.from({ length: nt }, (_, k) => { const q = t[0] + span * k / (nt - 1); return <text key={k} x={X(q)} y={h - 4} textAnchor={k ? k === nt - 1 ? 'end' : 'middle' : 'start'}>{tl(q)}</text>; })}
    {marks?.map((m, k) => <line key={k} x1={X(m.t)} x2={X(m.t)} y1={T + ih - 7} y2={T + ih} stroke={m.color} strokeWidth={2} />)}
    {series.map((s, k) => { const lo = stack && k ? cum[k - 1] : null; return (area || stack) && <path key={s.name} d={line(cum[k]) + (lo ? lo.map((v, j) => [v, j] as const).reverse().map(([v, j]) => `L${X(t[j]).toFixed(1)},${Y(v).toFixed(1)}`).join('') : `L${X(t.at(-1)!)},${Y(0)}L${X(t[0])},${Y(0)}`) + 'Z'} fill={s.color} fillOpacity={stack ? 0.72 : 0.12} stroke={stack ? 'var(--s1)' : 'none'} strokeWidth={1.5} />; })}
    {!stack && series.map((s, k) => <path key={s.name} d={line(cum[k])} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" />)}
    {i != null && <g><line x1={X(t[i])} x2={X(t[i])} y1={T} y2={T + ih} className="cross" />{!stack && series.map((s, k) => <circle key={s.name} cx={X(t[i])} cy={Y(cum[k][i])} r={4} fill={s.color} stroke="var(--s1)" strokeWidth={2} />)}</g>}
  </svg>}{i != null && <div className="tip" style={{ left: Math.min(Math.max(0, X(t[i]) + 12), Math.max(0, w - 175)), top: 8 }}><b>{date(t[i])}</b>{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}<em>{f(s.v[i])}</em></span>)}</div>}</div>;
}
export const Legend = ({ s }: { s: { name: string; color: string }[] }) => <div className="legend">{s.map((q) => <span key={q.name}><i style={{ background: q.color }} />{q.name}</span>)}</div>;
/** Vertical columns. Signed values grow from a zero line in two directions. */
export function Cols({ d, h = 180, f = usd, colorOf }: { d: { k: string; v: number; tip?: string; on?: boolean }[]; h?: number; f?: (n: number) => string; colorOf?: (v: number) => string }) {
  const [r, w] = useWidth<HTMLDivElement>(), [i, set] = useState<number | null>(null), L = 50, B = 20, T = 8, iw = Math.max(1, w - L - 4), ih = h - B - T, hi = nice(Math.max(0, ...d.map((q) => q.v))), neg = Math.min(0, ...d.map((q) => q.v)), lo = neg < 0 ? -nice(-neg) : 0, H = d.some((q) => q.v > 0) ? hi : 0, Y = (v: number) => T + (H - v) / (H - lo || 1) * ih, bw = iw / d.length, every = Math.max(1, Math.ceil(d.length / Math.max(1, iw / 58)));
  return <div className="chart" ref={r} style={{ height: h }}>{w > 0 && <svg width={w} height={h} role="img" aria-label={`Column chart, ${d.length} values`} onPointerMove={(e) => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left - L; set(x < 0 ? null : Math.min(d.length - 1, Math.floor(x / bw))); }} onPointerLeave={() => set(null)}>
    {[H, 0, lo].filter((v, k, a) => a.indexOf(v) === k).map((v) => <g key={v}><line x1={L} x2={w - 4} y1={Y(v)} y2={Y(v)} className="grid" /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{f(v)}</text></g>)}
    {d.map((q, k) => { const y = Math.min(Y(q.v), Y(0)), hh = Math.max(q.v ? 1.5 : 0, Math.abs(Y(q.v) - Y(0))), wd = Math.max(1.5, Math.min(30, bw - 2)); return <g key={q.k + k}><rect x={L + k * bw + (bw - wd) / 2} y={y} width={wd} height={hh} rx={Math.min(2, wd / 3)} fill={colorOf?.(q.v) ?? SERIES[0]} opacity={i == null || i === k ? 1 : 0.45} />{(d.length - 1 - k) % every === 0 && <text x={L + k * bw + bw / 2} y={h - 4} textAnchor="middle">{q.k}</text>}</g>; })}
  </svg>}{i != null && d[i] && <div className="tip" style={{ left: Math.min(L + i * bw + 14, Math.max(0, w - 175)), top: 4 }}><b>{d[i].k}</b><span>{f(d[i].v)}</span>{d[i].tip && <small>{d[i].tip}</small>}</div>}</div>;
}
export function Tree({ d, h = 260 }: { d: { asset: string; usd: number; qty?: number }[]; h?: number }) {
  const [r, w] = useWidth<HTMLDivElement>(); if (!d.length) return null; const tot = d.reduce((s, q) => s + q.usd, 0), big = d.filter((q, i) => i < 14 && q.usd / tot > 0.004), rest = tot - big.reduce((s, q) => s + q.usd, 0), all = rest > tot * 0.002 ? [...big, { asset: 'Other', usd: rest }] : big;
  const root = treemap<any>().size([w, h]).paddingInner(2)(hierarchy<any>({ children: all }).sum((q) => q.usd ?? 0).sort((a, b) => b.value! - a.value!));
  return <div ref={r} className="tree" style={{ height: h }}>{w > 0 && root.leaves().map((l) => { const bw = l.x1 - l.x0, bh = l.y1 - l.y0, p = l.value! / tot; return <div key={l.data.asset} title={`${l.data.asset}: ${usd(l.value)} (${(p * 100).toFixed(1)}%)`} style={{ left: l.x0, top: l.y0, width: bw, height: bh, background: `color-mix(in oklab, var(--c1) ${22 + 62 * Math.sqrt(p)}%, var(--treeb))` }}>{bw > 46 && bh > 24 && <b>{l.data.asset}</b>}{bw > 74 && bh > 44 && <span>{usd(l.value)}, {(p * 100).toFixed(p < 0.1 ? 1 : 0)}%</span>}</div>; })}</div>;
}
export const heat = (s: number) => s <= 20 ? 'var(--g)' : s <= 40 ? 'var(--yg)' : s <= 60 ? 'var(--y)' : s <= 80 ? 'var(--o)' : 'var(--r)';
export function Gauge({ v, size = 170, label }: { v: number | null; size?: number; label: string }) {
  const n = 60, R = size / 2 - 4;
  return <div className="gauge" style={{ width: size, height: size }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v ?? undefined} aria-label={label}><svg width={size} height={size}>{Array.from({ length: n }, (_, i) => { const a = (135 + 270 * i / (n - 1)) * Math.PI / 180, on = v != null && i / (n - 1) * 100 <= v, l = on ? 14 : 9; return <line key={i} x1={(size / 2 + Math.cos(a) * R).toFixed(2)} y1={(size / 2 + Math.sin(a) * R).toFixed(2)} x2={(size / 2 + Math.cos(a) * (R - l)).toFixed(2)} y2={(size / 2 + Math.sin(a) * (R - l)).toFixed(2)} stroke={on ? heat(i / (n - 1) * 100) : 'var(--ln2)'} strokeWidth={2} />; })}</svg><div><strong>{v == null ? '–' : <Count v={v} />}</strong><span>{label}</span></div></div>;
}
export function Spark({ v, w = 96, h = 24, color = 'var(--t3)' }: { v: number[]; w?: number; h?: number; color?: string }) { if (v.length < 2) return null; const m = Math.max(...v, 1); return <svg width={w} height={h} aria-hidden><path d={v.map((q, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * (w - 2) + 1).toFixed(1)},${(h - 2 - q / m * (h - 4)).toFixed(1)}`).join('')} fill="none" stroke={color} strokeWidth={1.5} /></svg>; }
