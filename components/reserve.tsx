'use client';
import { useEffect, useState } from 'react';
import type { Reserves } from '@/lib/types';
import { date, num, usd } from './data';
import { Cols, Legend, OTHER, SERIES, Time, Tree } from './charts';
const memo = new Map<string, Reserves>();
export function useReserves(id: string | null) { const [d, set] = useState<Reserves | null>(id ? memo.get(id) ?? null : null), [err, setE] = useState(''); useEffect(() => { if (!id) return; setE(''); const c = memo.get(id); set(c ?? null); if (c) return; const a = new AbortController(); fetch(`/api/reserves/${id}`, { signal: a.signal }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); memo.set(id, j); set(j); }).catch((e) => { if (e.name !== 'AbortError') setE(e.message); }); return () => a.abort(); }, [id]); return { d, err }; }
export function ReserveView({ id }: { id: string }) {
  const { d, err } = useReserves(id); if (err) return <p className="empty">Reserve history did not load: {err}. Nothing is shown in its place.</p>; if (!d) return <div className="skel"><i /><i /></div>;
  const top = d.latest.slice(0, 5).map((q) => q.asset), names = [...top, 'Other'], tot = d.latest.reduce((s, q) => s + q.usd, 0);
  return <><p className="sumline"><strong className="mono">{usd(tot)}</strong> in attributed wallets on {date(d.asOf)}</p><h3>Composition</h3><Tree d={d.latest} /><h3>Balance history</h3><Time t={d.history.map((h) => h.t)} stack f={usd} h={230} series={names.map((n, i) => ({ name: n, color: i < 5 ? SERIES[i] : OTHER, v: d.history.map((h) => h.byAsset[n] ?? 0) }))} /><Legend s={names.map((n, i) => ({ name: n, color: i < 5 ? SERIES[i] : OTHER }))} /><h3>Daily net flow, 90 days</h3>{d.daily.length ? <Cols d={d.daily.map((q) => ({ k: new Date(q.t).toISOString().slice(5, 10), v: q.net, tip: q.net < 0 ? 'More left than arrived' : 'More arrived than left' }))} colorOf={(v) => v < 0 ? 'var(--c2)' : 'var(--c3)'} /> : <p className="empty">Not enough history.</p>}
    <details><summary>Holdings table</summary><table className="tbl"><thead><tr><th>Asset</th><th className="n">Quantity</th><th className="n">Value</th><th className="n">Share</th></tr></thead><tbody>{d.latest.slice(0, 20).map((q) => <tr key={q.asset}><td>{q.asset}</td><td className="n mono">{num(q.qty)}</td><td className="n mono">{usd(q.usd)}</td><td className="n mono">{(q.usd / tot * 100).toFixed(1)}%</td></tr>)}</tbody></table></details>{d.methodology && <p className="note">DefiLlama method: {d.methodology}</p>}</>;
}
