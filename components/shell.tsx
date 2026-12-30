'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP } from '@/lib/config';
import { ago, date, save, useData } from './data';
export const NAV: [string, string][] = [['/', 'Overview'], ['/radar', 'Global radar'], ['/exchanges', 'Exchanges'], ['/incidents', 'Incidents'], ['/reserves', 'Proof of reserves'], ['/flows', 'Exchange flows'], ['/status', 'Status centre'], ['/history', 'Hack history'], ['/graph', 'Intelligence graph'], ['/newsroom', 'Newsroom'], ['/analyst', 'AI analyst'], ['/watchlist', 'Watchlist'], ['/reports', 'Reports'], ['/settings', 'Settings']];
const ICON: Record<string, string> = {
  '/': 'M2 2h5v7H2zM9 2h5v4H9zM9 8h5v6H9zM2 11h5v3H2z', '/radar': 'M8 1.5a6.5 6.5 0 1 0 6.5 6.5M8 4.7A3.3 3.3 0 1 0 11.3 8M8 8l5.2-5.2', '/exchanges': 'M1.5 6 8 2l6.5 4zM3 6v6M6.3 6v6M9.7 6v6M13 6v6M1.5 14h13', '/incidents': 'M8 1.8 15 14H1zM8 6.4v3.8M8 12v.3',
  '/reserves': 'M2 3h12v10H2zM8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8M2 13v1.6M14 13v1.6', '/flows': 'M1.5 5.5h11M9.5 2.5l3 3-3 3M14.5 10.5h-11M6.5 7.5l-3 3 3 3', '/status': 'M1 8h3.4l2-5 3 10 2-5H15', '/history': 'M8 4.4V8l2.6 1.6M2.2 6A6 6 0 1 1 2 8.6M1.6 2.8 2.2 6l3.2-.6',
  '/graph': 'M4 4.2 11.6 3M4 5l3.4 6.4M12 4.3 9 11.4M3.2 2.6a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2M12.8 1.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2M8.2 11.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6', '/newsroom': 'M2 3h12v10H2zM4.5 6h7M4.5 8.5h7M4.5 11h4', '/analyst': 'M1 8c3.7-5.3 10.3-5.3 14 0-3.7 5.3-10.3 5.3-14 0zM8 5.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4',
  '/watchlist': 'M3.5 2h9v12L8 10.6 3.5 14z', '/reports': 'M3 1.5h6.5L13 5v9.5H3zM9.5 1.5V5H13M5.5 8.5h5M5.5 11h5', '/settings': 'M1.5 4.5H9M13 4.5h1.5M11 2.7v3.6M1.5 11.5H3M7 11.5h7.5M5 9.7v3.6',
};
const GROUPS: [string, number, number][] = [['Monitor', 0, 2], ['Investigate', 2, 9], ['Read and ask', 9, 13], ['', 13, 14]];
function Clock() { const [t, set] = useState(''); useEffect(() => { const f = () => set(new Date().toISOString().slice(11, 19)); f(); const i = setInterval(f, 1000); return () => clearInterval(i); }, []); return <time className="mono clock">{t || '--:--:--'} UTC</time>; }
function Palette({ onClose }: { onClose: () => void }) {
  const { x } = useData(), r = useRouter(), [q, setQ] = useState(''), [k, setK] = useState(0), list = useRef<HTMLUListElement>(null);
  const res = useMemo(() => {
    const s = q.toLowerCase().trim(), hit = (t: string) => s.split(/\s+/).every((w) => t.toLowerCase().includes(w)), o: { t: string; k: string; h: string; ext?: boolean }[] = NAV.filter(([, l]) => hit(l)).map(([h, l]) => ({ t: l, k: 'Page', h })); if (!s || !x) return o;
    x.exchanges.filter((e) => hit(`${e.name} ${e.aliases.join(' ')} ${e.country}`)).slice(0, 7).forEach((e) => o.push({ t: e.name, k: e.kind === 'dex' ? 'Protocol' : e.country, h: `/exchanges/${e.id}` }));
    x.incidents.filter((i) => hit(`${i.title} ${i.exchange} ${i.category} ${i.chains.join(' ')} ${date(i.occurred)}`)).slice(0, 8).forEach((i) => o.push({ t: i.title, k: date(i.occurred), h: `/incidents/${i.id}` }));
    x.news.filter((n) => hit(n.title)).slice(0, 6).forEach((n) => o.push({ t: n.title, k: n.source, h: n.url, ext: true }));
    if (s.length > 5) o.push({ t: `Ask the analyst: ${q}`, k: 'AI analyst', h: `/analyst?q=${encodeURIComponent(q)}` }); return o;
  }, [q, x]);
  const go = (o?: typeof res[0]) => { if (!o) return; if (o.ext) open(o.h, '_blank', 'noopener,noreferrer'); else r.push(o.h); onClose(); };
  useEffect(() => { list.current?.children[k]?.scrollIntoView({ block: 'nearest' }); }, [k]);
  return <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="pal" role="dialog" aria-label="Search" aria-modal><input autoFocus value={q} placeholder="Search exchanges, incidents, networks, headlines" aria-label="Search" onChange={(e) => { setQ(e.target.value); setK(0); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); if (e.key === 'Tab') e.preventDefault(); if (e.key === 'ArrowDown') { e.preventDefault(); setK((v) => Math.min(res.length - 1, v + 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setK((v) => Math.max(0, v - 1)); } if (e.key === 'Enter') go(res[k]); }} /><ul ref={list}>{res.map((o, i) => <li key={o.h + i}><button className={i === k ? 'on' : ''} onMouseMove={() => setK(i)} onClick={() => go(o)}><span>{o.t}</span><small>{o.k}</small></button></li>)}{!res.length && <li className="empty">No match. Try an exchange name or a year.</li>}</ul></div></div>;
}
const LINES = ['Initialising global intelligence', 'Connecting public data sources', 'Synchronising exchange network', 'Loading blockchain intelligence'];
function Boot({ onDone }: { onDone: () => void }) {
  const { x, error } = useData(), [n, set] = useState(1), done = useRef(onDone); done.current = onDone;
  useEffect(() => { const i = setInterval(() => set((v) => v + 1), 420); return () => clearInterval(i); }, []);
  useEffect(() => { if (n > 5 && (x || error || n > 12)) { const t = setTimeout(() => done.current(), 380); return () => clearTimeout(t); } }, [n, x, error]);
  useEffect(() => { const k = () => done.current(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const ok = x?.health.filter((h) => h.ok).length;
  return <div className="boot" onClick={onDone}><img className="bootmark" src="/logo.svg" width={104} height={104} alt="" /><div className="mono">{LINES.slice(0, n).map((l, i) => <p key={l}>{l}{i < n - 1 || n > 4 ? <em>done</em> : '…'}</p>)}{n > 4 && <p className="on">{x ? `Global radar online. ${ok} of ${x.health.length} sources answering.` : error ? 'Data did not load. Opening anyway.' : 'Waiting for sources…'}</p>}</div><button>Skip</button></div>;
}
export function Shell({ children }: { children: ReactNode }) {
  const p = usePathname(), { x, loading, error, settings, set, toasts, dismiss, refresh } = useData(), [pal, setPal] = useState(false), [boot, setBoot] = useState(false), [slim, setSlim] = useState(false), [menu, setMenu] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem('ut-booted') && !matchMedia('(prefers-reduced-motion: reduce)').matches) setBoot(true); setSlim(localStorage.getItem('ut-slim') === 'true'); } catch {} }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal((v) => !v); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useEffect(() => setMenu(false), [p]);
  const ok = x?.health.filter((h) => h.ok).length ?? 0, tot = x?.health.length ?? 0, live = x?.incidents.filter((i) => i.status === 'Ongoing').length ?? 0, on = (h: string) => h === '/' ? p === '/' : p.startsWith(h);
  return <div className={`app ${slim ? 'slim' : ''} ${menu ? 'menu' : ''}`}><a className="skip" href="#main">Skip to content</a>
    <nav className="nav" aria-label="Sections"><Link href="/" className="brand" aria-label={`${APP} home`}><img className="mark" src="/logo.svg" width={28} height={28} alt="" /><b>{APP}</b></Link>
      <div className="navs">{GROUPS.map(([g, a, b]) => <div key={a}>{g && <p>{g}</p>}<ul>{NAV.slice(a, b).map(([h, l]) => { const n = h === '/incidents' ? live : 0; return <li key={h}><Link href={h} aria-current={on(h) ? 'page' : undefined} title={l}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d={ICON[h]} fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round" /></svg><span>{l}</span>{n > 0 && <em className="mono" title={`${n} ongoing`}>{n}</em>}</Link></li>; })}</ul></div>)}</div><button className="fold" onClick={() => { setSlim(!slim); save('ut-slim', !slim); }}>{slim ? '»' : 'Collapse menu'}</button></nav>
    <div className="col"><header className="top"><button className="burger" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu">☰</button><button className="search" onClick={() => setPal(true)}><span>Search exchanges, incidents, headlines</span><kbd>⌘K</kbd></button>
      <Link href="/settings#sources" className="live" title="Source health"><i className={`dot ${error ? 'bad' : ok < tot * 0.5 ? 'warn' : 'ok'} ${loading ? 'spin' : ''}`} />{error ? 'Not connected' : x ? <><span className="mono">{ok}/{tot}</span><span className="sw1">sources</span></> : 'Connecting'}</Link><button className="sync" onClick={refresh} title="Refresh now">{x ? `Synced ${ago(x.generated)}` : ''}</button><Clock /><button className="mode" onClick={() => set({ theme: settings.theme === 'light' ? 'dark' : 'light' })} aria-label={settings.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={settings.theme === 'light' ? 'Dark mode' : 'Light mode'}><svg width="17" height="17" viewBox="0 0 17 17" aria-hidden><circle cx="8.5" cy="8.5" r="6.7" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8.5 1.8a6.7 6.7 0 0 1 0 13.4z" fill="currentColor" /></svg></button><button className="btn fsb" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})}>Full screen</button></header>
      <main id="main" key={p} className={p === '/' || p === '/radar' ? 'bleed' : ''}>{children}</main></div>
    {menu && <div className="cover" onClick={() => setMenu(false)} />}{pal && <Palette onClose={() => setPal(false)} />}{boot && settings.boot && settings.motion && <Boot onDone={() => { setBoot(false); save('ut-booted', true); }} />}
    <div className="toasts" role="status">{toasts.map((t) => <div key={t.id}><Link href={t.href}>{t.text}</Link><button onClick={() => dismiss(t.id)} aria-label="Dismiss">×</button></div>)}</div></div>;
}
