'use client';
import { use } from 'react';
import Link from 'next/link';
import { date, stamp, useData, usd } from '@/components/data';
import { Logo, Out, Page, Sec, Tag } from '@/components/ui';
import { SEV, Scale } from '@/components/viz';
export default function P({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent(use(params).id), { x } = useData(), i = x?.incidents.find((q) => q.id === id);
  if (x && !i) return <Page title="Record not found" lead="Automatically detected records can be merged once a sourced record exists."><Link className="btn" href="/incidents">All incidents</Link></Page>;
  if (!i) return <Page title="Incident">{null}</Page>;
  return <Page cls="incd" title={i.title} lead={i.summary} viz={<div className="hloss" style={{ ['--k' as any]: SEV[i.severity] }}><Link href={`/exchanges/${i.exchangeId}`}><Logo e={{ id: i.exchangeId, name: i.exchange }} size={40} /><b>{i.exchange}</b></Link><strong className="mono">{i.lossUsd ? usd(i.lossUsd) : 'No figure'}</strong><small>{i.lossUsd ? 'Loss on record' : 'No loss published'}, {date(i.occurred)}</small></div>}><div className="tags big"><Tag v={i.verification} k="Verification" /><Tag v={i.severity} k="Severity" /><Tag v={i.status} k="Status" /></div>{i.origin === 'headlines' && <p className="warnbox">Opened automatically because several outlets report the same event. No person has reviewed it.</p>}
    {i.lossUsd && x && i.group === 'security' && <Sec t="Next to the largest on record" note="Circle area is proportional to the recorded loss."><Scale i={i} all={x.incidents} /></Sec>}
    <div className="split"><div><Sec t="Timeline"><ol className="tl">{i.timeline.map((t, k) => <li key={k}><time>{date(t.t)}</time><p>{t.text}</p>{t.source && <small><Out url={t.source.url}>{t.source.label}</Out></small>}</li>)}</ol></Sec></div>
      <aside><Sec t="About the figure">{i.lossNote && <p className="note">{i.lossNote}</p>}{i.otherEstimates.length > 0 && <><h3>Other published figures</h3><ul className="rows">{i.otherEstimates.map((e, k) => <li key={k}><span className="mono">{usd(e.usd)}</span> <Out url={e.source.url}>{e.source.label}</Out></li>)}</ul></>}<p className="note">USD value as reported at the time of the incident.</p></Sec>
        <dl className="kv"><dt>Exchange</dt><dd><Link href={`/exchanges/${i.exchangeId}`}>{i.exchange}</Link></dd><dt>Category</dt><dd>{i.category}</dd><dt>Occurred</dt><dd>{date(i.occurred)}</dd><dt>Added to platform</dt><dd>{stamp(i.ingested)}</dd><dt>Recovered from attacker</dt><dd>{i.recoveredUsd ? usd(i.recoveredUsd) : 'Not published'}</dd><dt>Customers</dt><dd>{i.customers}</dd><dt>Networks</dt><dd>{i.chains.join(', ') || 'Not listed'}</dd><dt>Record ID</dt><dd className="mono">{i.id}</dd></dl>
        <Sec t="Sources"><ul className="rows">{i.sources.map((s) => <li key={s.url}><Out url={s.url}>{s.label}</Out></li>)}</ul></Sec></aside></div></Page>;
}
