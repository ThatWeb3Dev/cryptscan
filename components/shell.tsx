'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { APP } from '@/lib/config';
import { ago, date, save, useData } from './data';
export const NAV: [string, string][] = [['/', 'Overview'], ['/radar', 'Global radar'], ['/exchanges', 'Exchanges'], ['/incidents', 'Incidents'], ['/reserves', 'Proof of reserves'], ['/flows', 'Exchange flows'], ['/status', 'Status centre'], ['/history', 'Hack history'], ['/graph', 'Intelligence graph'], ['/newsroom', 'Newsroom'], ['/analyst', 'AI analyst'], ['/watchlist', 'Watchlist'], ['/reports', 'Reports'], ['/settings', 'Settings']];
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
  const ok = x?.health.filter((h) => h.ok).length ?? 0, tot = x?.health.length ?? 0, on = (h: string) => h === '/' ? p === '/' : p.startsWith(h);
  return <div className={`app ${slim ? 'slim' : ''} ${menu ? 'menu' : ''}`}><a className="skip" href="#main">Skip to content</a>
    <nav className="nav" aria-label="Sections"><Link href="/" className="brand" aria-label={`${APP} home`}><img className="mark" src="/logo.svg" width={28} height={28} alt="" /><b>{APP}</b></Link>
      <ol>{NAV.map(([h, l], i) => <li key={h}><Link href={h} aria-current={on(h) ? 'page' : undefined} title={l}><em className="mono">{String(i + 1).padStart(2, '0')}</em><span>{l}</span></Link></li>)}</ol><button className="fold" onClick={() => { setSlim(!slim); save('ut-slim', !slim); }}>{slim ? '»' : 'Collapse menu'}</button></nav>
    <div className="col"><header className="top"><button className="burger" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu">☰</button><button className="search" onClick={() => setPal(true)}><span>Search exchanges, incidents, headlines</span><kbd>⌘K</kbd></button>
      <Link href="/settings#sources" className="live" title="Source health"><i className={`dot ${error ? 'bad' : ok < tot * 0.5 ? 'warn' : 'ok'} ${loading ? 'spin' : ''}`} />{error ? 'Not connected' : x ? <><span className="mono">{ok}/{tot}</span><span className="sw1">sources</span></> : 'Connecting'}</Link><button className="sync" onClick={refresh} title="Refresh now">{x ? `Synced ${ago(x.generated)}` : ''}</button><Clock /><button className="mode" onClick={() => set({ theme: settings.theme === 'light' ? 'dark' : 'light' })} aria-label={settings.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={settings.theme === 'light' ? 'Dark mode' : 'Light mode'}><svg width="17" height="17" viewBox="0 0 17 17" aria-hidden><circle cx="8.5" cy="8.5" r="6.7" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8.5 1.8a6.7 6.7 0 0 1 0 13.4z" fill="currentColor" /></svg></button><button className="btn fsb" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})}>Full screen</button></header>
      <main id="main" key={p} className={p === '/' || p === '/radar' ? 'bleed' : ''}>{children}</main></div>
    {menu && <div className="cover" onClick={() => setMenu(false)} />}{pal && <Palette onClose={() => setPal(false)} />}{boot && settings.boot && settings.motion && <Boot onDone={() => { setBoot(false); save('ut-booted', true); }} />}
    <div className="toasts" role="status">{toasts.map((t) => <div key={t.id}><Link href={t.href}>{t.text}</Link><button onClick={() => dismiss(t.id)} aria-label="Dismiss">×</button></div>)}</div></div>;
}
