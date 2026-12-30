'use client';
import { useMemo, useState } from 'react';
import { report } from '@/lib/report';
import { useData } from '@/components/data';
import { Out, Page } from '@/components/ui';
const line = (l: string, i: number) => { const t = (s: string) => s.split(/(https?:\/\/[^\s,)]+)/).map((p, k) => /^https?:/.test(p) ? <Out key={k} url={p}>{new URL(p).hostname.replace(/^www\./, '')}</Out> : p); return l.startsWith('# ') ? <h2 key={i} className="rt">{l.slice(2)}</h2> : l.startsWith('## ') ? <h2 key={i}>{l.slice(3)}</h2> : l.startsWith('### ') ? <h3 key={i}>{l.slice(4)}</h3> : l.startsWith('- ') ? <p key={i} className="li">{t(l.slice(2))}</p> : l ? <p key={i}>{t(l)}</p> : null; };
export default function P() {
  const { x } = useData(), [d, setD] = useState<1 | 7>(7), md = useMemo(() => x ? report(x, d) : '', [x, d]);
  const dl = () => { const u = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })), a = document.createElement('a'); a.href = u; a.download = `cryptscan-${d === 1 ? 'daily' : 'weekly'}-${new Date().toISOString().slice(0, 10)}.md`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  return <Page title="Reports" lead="Built from the current index with sources attached." actions={<><div className="seg"><button aria-pressed={d === 1} onClick={() => setD(1)}>Daily</button><button aria-pressed={d === 7} onClick={() => setD(7)}>Weekly</button></div><button className="btn" onClick={() => print()}>Print or save PDF</button><button className="btn solid" onClick={dl}>Download</button></>}><article className="report">{md.split('\n').map(line)}</article></Page>;
}
