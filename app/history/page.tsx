'use client';
import { IncidentBrowser } from '@/components/browser';
import { Cols } from '@/components/charts';
import { usd } from '@/components/data';
import { Sec } from '@/components/ui';
import { Iris } from '@/components/viz';
export default function P() { return <IncidentBrowser only="security" title="Hack history" lead="Every ray is one documented exchange theft. It points to its date, its length is the loss, and its colour is the severity. Hover to read one, click to open it." viz={(all) => <Iris rows={all} from={Date.UTC(2011, 0, 1)} />} top={(r) => { const y0 = 2011, y1 = new Date().getUTCFullYear(), ys = Array.from({ length: y1 - y0 + 1 }, (_, k) => y0 + k), by = (y: number) => r.filter((i) => new Date(i.occurred).getUTCFullYear() === y), big = [...r].sort((a, b) => (b.lossUsd ?? 0) - (a.lossUsd ?? 0)).slice(0, 8), m = big[0]?.lossUsd ?? 1; return <div className="two"><Sec t="Recorded losses by year"><Cols h={240} colorOf={() => 'var(--hot)'} d={ys.map((y) => ({ k: String(y), v: by(y).reduce((s, i) => s + (i.lossUsd ?? 0), 0), tip: `${by(y).length} incidents` }))} /></Sec><Sec t="Largest incidents"><ul className="dist lg">{big.map((i) => <li key={i.id}><span>{i.exchange}, {new Date(i.occurred).getUTCFullYear()}</span><em className="mono">{usd(i.lossUsd)}</em><i style={{ width: `${(i.lossUsd ?? 0) / m * 100}%` }} /></li>)}</ul></Sec></div>; }} />; }
