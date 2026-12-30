'use client';
import { IncidentBrowser } from '@/components/browser';
import { OpenNow } from '@/components/viz';
export default function P() { return <IncidentBrowser title="Incidents" lead="Every record keeps its sources, its own verification label and its own severity. A changed estimate is added beside the original, never on top of it." top={(r) => { const o = r.filter((i) => i.status === 'Ongoing' || (i.status === 'Newly reported' && i.lossUsd && Date.now() - i.occurred < 30 * 864e5)).slice(0, 4); return o.length ? <section className="opw"><h2>Open right now</h2><OpenNow rows={o} /></section> : null; }} />; }
