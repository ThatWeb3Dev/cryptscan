'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import type { Exchange, Incident, Severity } from '@/lib/types';
import { date, usd } from './data';
import { heat } from './charts';
import { Logo } from './ui';

export const SEV: Record<Severity, string> = { Critical: 'var(--r)', High: 'var(--o)', Moderate: 'var(--y)', Low: 'var(--t3)', Unknown: 'var(--t3)' };
/** 0 to 1 on a log scale from $1M to $6.5B, so a $10M and a $1B theft are both visible. */
export const mag = (v: number | null) => v ? Math.max(0.06, Math.min(1, (Math.log10(v) - 5.8) / 4)) : 0.04;

/** The CryptScan iris: one ray per incident, angle is date, length is loss, colour is severity. */
export function Iris({ rows, from, size = 560 }: { rows: Incident[]; from: number; size?: number }) {
  const r = useRouter(), [h, setH] = useState<Incident | null>(null), now = Date.now(), c = size / 2, r0 = size * 0.245, r1 = size * 0.47;
  const ang = (t: number) => ((t - from) / (now - from) * 344 - 172 - 90) * Math.PI / 180, y0 = new Date(from).getUTCFullYear(), y1 = new Date(now).getUTCFullYear();
  const total = rows.reduce((s, i) => s + (i.lossUsd ?? 0), 0), draw = useMemo(() => [...rows].sort((a, b) => (b.lossUsd ?? 0) - (a.lossUsd ?? 0)), [rows]);
  const xy = (a: number, q: number) => [(c + Math.cos(a) * q).toFixed(1), (c + Math.sin(a) * q).toFixed(1)];
  return <div className="iris" style={{ maxWidth: size }}><svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${rows.length} incidents since ${y0}, ${usd(total)} in recorded losses. The list below has the same records.`} onPointerLeave={() => setH(null)}>
    {[0.33, 0.66, 1].map((k) => <circle key={k} cx={c} cy={c} r={r0 + (r1 - r0) * k} className="grid" fill="none" />)}
    {Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i).map((y) => { const t = Date.UTC(y, 0, 1); if (t < from) return null; const a = ang(t), [x1, yy1] = xy(a, r0 - 7), [x2, yy2] = xy(a, r0 - 1), [tx, ty] = xy(ang(Math.min(now, t + 157e8)), r0 - 17); return <g key={y}><line x1={x1} y1={yy1} x2={x2} y2={yy2} stroke="var(--t3)" /><text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle">{String(y).slice(2)}</text></g>; })}
    {draw.map((i) => { const a = ang(i.occurred), q = r0 + 3 + (r1 - r0) * mag(i.lossUsd), [x1, yy1] = xy(a, r0 + 3), [x2, yy2] = xy(a, q), on = h?.id === i.id; return <g key={i.id} className="ray" style={{ opacity: h && !on ? 0.28 : 1 }} onPointerEnter={() => setH(i)} onClick={() => r.push(`/incidents/${i.id}`)}><line x1={x1} y1={yy1} x2={xy(a, r1)[0]} y2={xy(a, r1)[1]} stroke="transparent" strokeWidth={9} /><line x1={x1} y1={yy1} x2={x2} y2={yy2} stroke={SEV[i.severity]} strokeWidth={on ? 6 : 3.4} strokeLinecap="round" /></g>; })}
  </svg><div className="pupil">{h ? <><b>{h.exchange}</b><strong>{h.lossUsd ? usd(h.lossUsd) : 'No figure'}</strong><span>{date(h.occurred)}</span></> : <><b>Recorded losses</b><strong>{usd(total)}</strong><span>{rows.length} incidents since {y0}</span></>}</div></div>;
}
/** Every exchange's share of publicly tracked balances. */
export function Belt({ rows, onPick, cur }: { rows: { e: Exchange; v: number }[]; onPick?: (id: string) => void; cur?: string }) {
  const tot = rows.reduce((s, r) => s + r.v, 0); if (!tot) return null;
  return <div className="belt" role="group" aria-label="Share of tracked balances">{rows.map((r, i) => { const p = r.v / tot, body = <>{p > 0.035 && <Logo e={r.e} size={p > 0.08 ? 28 : 20} />}{p > 0.1 && <span><b>{r.e.name}</b><em className="mono">{usd(r.v)}</em></span>}</>, st = { flexGrow: r.v, background: `color-mix(in oklab, var(--c1) ${Math.max(16, 74 - i * 8)}%, var(--beltb))` }, tt = `${r.e.name}: ${usd(r.v)}, ${(p * 100).toFixed(1)}%`; return onPick ? <button key={r.e.id} style={st} title={tt} aria-label={tt} aria-pressed={cur === r.e.id} onClick={() => onPick(r.e.id)}>{body}</button> : <Link key={r.e.id} href={`/exchanges/${r.e.id}`} style={st} title={tt} aria-label={tt}>{body}</Link>; })}</div>;
}
/** Area-true circles: this incident next to the largest on record. */
export function Scale({ i, all }: { i: Incident; all: Incident[] }) {
  if (!i.lossUsd) return null; const top = all.filter((q) => q.id !== i.id && q.lossUsd && q.group === 'security').sort((a, b) => b.lossUsd! - a.lossUsd!), pick = [i, ...top.slice(0, 5)].sort((a, b) => b.lossUsd! - a.lossUsd!), m = pick[0].lossUsd!;
  return <div className="scale">{pick.map((q) => { const d = Math.max(7, Math.sqrt(q.lossUsd! / m) * 188); return <Link key={q.id} href={`/incidents/${q.id}`} className={q.id === i.id ? 'me' : ''}><i style={{ width: d, height: d }} /><b>{q.exchange}</b><small className="mono">{usd(q.lossUsd)}, {new Date(q.occurred).getUTCFullYear()}</small></Link>; })}</div>;
}
export function Ring({ v, size = 46 }: { v: number | null; size?: number }) { const r = size / 2 - 3, c = 2 * Math.PI * r; return <span className="ring" style={{ width: size, height: size }} title={v == null ? 'Risk signals: insufficient data' : `Risk signals: ${v} of 100`}><svg width={size} height={size}><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ln)" strokeWidth={3} />{v != null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={heat(v)} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${Math.max(0.5, v / 100 * c)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}</svg><b className="mono">{v ?? '–'}</b></span>; }
export const Tile = ({ k, v, sub, tone }: { k: string; v: React.ReactNode; sub?: React.ReactNode; tone?: string }) => <div className="tile"><dt>{k}</dt><dd style={tone ? { color: tone } : undefined}>{v}</dd>{sub && <small>{sub}</small>}</div>;
export function OpenNow({ rows }: { rows: Incident[] }) { return <div className="opens">{rows.map((i) => <Link key={i.id} href={`/incidents/${i.id}`} style={{ ['--k' as any]: SEV[i.severity] }}><header><Logo e={{ id: i.exchangeId, name: i.exchange }} size={34} /><span><b>{i.exchange}</b><small>{date(i.occurred)}</small></span></header><strong className={i.lossUsd ? 'mono' : 'txt'}>{i.lossUsd ? usd(i.lossUsd) : i.withdrawalsHalted ? 'Withdrawals paused' : 'No figure'}</strong><p>{i.title}</p><footer>{i.status}, {i.verification.toLowerCase()}</footer></Link>)}</div>; }
