'use client';
import { use } from 'react';
import Link from 'next/link';
import { MARK, markOf, useData, usd } from '@/components/data';
import { IncRow, Logo, NewsCard, Out, Page, RiskBlock, Sec, Tag, Watch } from '@/components/ui';
import { Time } from '@/components/charts';
import { Ring, Tile } from '@/components/viz';
import { ReserveView } from '@/components/reserve';
export default function P({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params), { x } = useData(), e = x?.exchanges.find((q) => q.id === id);
  if (x && !e) return <Page title="Not in the directory" lead="This exchange appears in incident records but has no profile yet."><div className="ilist">{x.incidents.filter((i) => i.exchangeId === id).map((i) => <IncRow key={i.id} i={i} />)}</div><Link className="btn" href="/exchanges">All exchanges</Link></Page>;
  if (!x || !e) return <Page title="Exchange">{null}</Page>;
  const inc = x.incidents.filter((i) => i.exchangeId === id), m = x.markets[id] ?? {}, st = x.status.find((s) => s.exchangeId === id), nw = x.news.filter((n) => n.exchangeIds.includes(id)), r = x.risk[id], loss = inc.reduce((s, i) => s + (i.lossUsd ?? 0), 0), rec = inc.reduce((s, i) => s + (i.recoveredUsd ?? 0), 0);
  return <Page cls="prof" title={<><Logo e={e} size={72} />{e.name}</>} lead={e.defunct ? 'No longer operating. Kept for the historical record.' : `${e.country}${m.year ? `, since ${m.year}` : ''}. ${MARK[markOf(inc, Date.now())].label}.`} viz={<div className="hring"><Ring v={r.score} size={132} /><span><b>{r.level}</b><small>Risk signals, {r.confidence.toLowerCase()} confidence</small></span></div>} actions={<><Watch id={id} /><Out url={e.site}><span className="btn">Official website</span></Out></>}>
    <dl className="tiles"><Tile k="Reported 24h volume" v={m.volumeUsd ? usd(m.volumeUsd) : 'n/a'} /><Tile k={e.kind === 'cex' ? 'Tracked balances' : 'Value locked'} v={m.tvl ? usd(m.tvl) : 'n/a'} sub={m.change7d != null ? `${m.change7d > 0 ? '+' : ''}${m.change7d.toFixed(1)}% in 7 days` : undefined} /><Tile k="Recorded losses" v={loss ? usd(loss) : 'None'} tone={loss ? 'var(--hot)' : undefined} sub={rec ? `${usd(rec)} recovered` : loss ? 'No recovery from attackers published' : 'Not proof of safety'} /><Tile k="Withdrawals" v={inc.some((i) => i.withdrawalsHalted && i.status === 'Ongoing') ? 'Suspended' : st?.components.find((c) => /withdraw/i.test(c.name))?.level ?? 'Not published'} sub={m.chains?.length ? `On ${m.chains.slice(0, 4).join(', ')}` : undefined} /></dl>
    <div className="split"><div>
      <Sec t="Incident history" note={inc.length ? undefined : 'Absence of public reports is not evidence that an exchange is safe.'}>{inc.length ? <div className="ilist">{inc.map((i) => <IncRow key={i.id} i={i} />)}</div> : <p className="empty">No incident on record.</p>}</Sec>
      {inc.some((i) => i.group === 'security') && <Sec t="Incident pressure over two years" note="Severity and confidence of recorded incidents, halving every 180 days. This is the only score component with reliable dated history."><Time t={r.history.map((h) => h.t)} series={[{ name: 'Pressure', color: 'var(--hot)', v: r.history.map((h) => h.v) }]} max={100} h={170} /></Sec>}
      {e.llama && <Sec t="Reserves and flows"><ReserveView id={id} /></Sec>}
      <Sec t="Latest coverage">{nw.length ? nw.slice(0, 12).map((n) => <NewsCard key={n.id} n={n} />) : <p className="empty">No recent headline mentions {e.name}{x.news.length ? '' : ', because no news source answered in the last sync'}.</p>}</Sec>
    </div><aside><Sec t="Risk signals" note={<>Public-data indicator. It does not measure solvency or security and is not investment advice. <Link href="/settings#method">Method</Link></>}><RiskBlock r={r} /></Sec>
      <Sec t="Status now">{st ? <><p className="stl"><Tag v={st.overall} /><Out url={st.url}>{st.basis}</Out></p>{st.error && <p className="note">Could not be read: {st.error}.</p>}<ul className="svc">{st.components.map((c) => <li key={c.name}><span>{c.name}</span><Tag v={c.level} /></li>)}</ul></> : <p className="empty">No public status source is connected for this exchange.</p>}</Sec></aside></div></Page>;
}
