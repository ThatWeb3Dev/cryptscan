'use client';
import { useState } from 'react';
import { useData } from '@/components/data';
import { NewsCard, Page } from '@/components/ui';
import type { NewsItem } from '@/lib/types';
const F: [string, (n: NewsItem) => boolean][] = [['All', () => true], ['Hacks and breaches', (n) => n.group === 'security'], ['Withdrawals', (n) => /withdraw|deposit/i.test(n.category)], ['Regulation', (n) => n.group === 'regulatory'], ['Reserves', (n) => /reserve/i.test(n.category)], ['Outages', (n) => /downtime|outage/i.test(n.category)], ['Financial', (n) => n.group === 'general' || /insolv|bankrupt/i.test(n.category)], ['Recovery', (n) => n.group === 'recovery'], ['Official only', (n) => n.official]];
export default function P() {
  const { x } = useData(), [k, setK] = useState(0), [q, setQ] = useState(''), [lim, setLim] = useState(40), r = x?.news.filter((n) => F[k][1](n) && n.title.toLowerCase().includes(q.toLowerCase())) ?? [];
  return <Page title="Newsroom" lead="Headlines from publishers, regulators and exchange blogs. Repeats of the same story are folded into one card." actions={<a className="btn" href="/feed.xml">Incident RSS</a>}><div className="filters"><div className="chips">{F.map(([l], i) => <button key={l} className="chip" aria-pressed={i === k} onClick={() => { setK(i); setLim(40); }}>{l}</button>)}</div><input type="search" placeholder="Filter headlines" aria-label="Filter headlines" value={q} onChange={(e) => setQ(e.target.value)} /></div><div className="nlist">{r.slice(0, lim).map((n) => <NewsCard key={n.id} n={n} />)}</div>{!r.length && <p className="empty">{x?.news.length ? 'No headline matches. Try another filter.' : 'No news source answered in the last sync. The app retries every few minutes.'}</p>}{r.length > lim && <button className="btn" onClick={() => setLim(lim + 40)}>Show more</button>}</Page>;
}
