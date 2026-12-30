'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Exchange, Incident, Intel } from '@/lib/types';
import { DAY } from '@/lib/config';
import { C as tone, theme } from './theme';

export interface Settings { motion: boolean; sound: boolean; boot: boolean; notify: boolean; cats: string[]; theme: 'dark' | 'light' }
const DEF: Settings = { motion: true, sound: false, boot: true, notify: false, cats: ['security', 'operational', 'regulatory', 'recovery'], theme: 'dark' };
interface Ctx { x: Intel | null; error: string | null; loading: boolean; refresh: () => void; watch: string[]; toggleWatch: (id: string) => void; settings: Settings; set: (p: Partial<Settings>) => void; fresh: Set<string>; toasts: { id: string; text: string; href: string }[]; dismiss: (id: string) => void }
const C = createContext<Ctx>(null!);
export const useData = () => useContext(C);
export const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? { ...(Array.isArray(d) ? {} : d), ...JSON.parse(v) } as T : d; } catch { return d; } };
const loadList = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
export const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
function ping() { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.05, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.5); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.5); } catch {} }

export function DataProvider({ children }: { children: ReactNode }) {
  const [x, setX] = useState<Intel | null>(null), [error, setError] = useState<string | null>(null), [loading, setLoading] = useState(true);
  const [watch, setWatch] = useState<string[]>([]), [settings, setS] = useState<Settings>(DEF), [fresh, setFresh] = useState<Set<string>>(new Set()), [toasts, setToasts] = useState<Ctx['toasts']>([]);
  const [ready, setReady] = useState(false); theme.light = settings.theme === 'light';
  const live = useRef({ watch, settings }); live.current = { watch, settings };
  useEffect(() => {
    setWatch(loadList('ut-watch')); const s = load('ut-settings', DEF);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem('ut-settings')) s.motion = false; setS(s); setReady(true);
  }, []);
  useEffect(() => { if (!ready) return; document.documentElement.dataset.theme = settings.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', settings.theme === 'light' ? '#eceff0' : '#060708'); }, [ready, settings.theme]);
  useEffect(() => { document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'; }, [settings.motion]);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/intel'); if (!r.ok) throw new Error(`Server answered ${r.status}`);
      const d: Intel = await r.json(), seen = loadList('ut-seen'), keys = [...d.incidents.slice(0, 80).map((i) => 'i:' + i.id), ...d.news.slice(0, 200).map((n) => 'n:' + n.id)];
      setX(d); setError(null);
      if (seen.length) {
        const s = new Set(seen), nu = d.incidents.filter((i) => !s.has('i:' + i.id) && Date.now() - i.occurred < 30 * DAY);
        if (nu.length) setFresh(new Set(nu.map((i) => i.exchangeId)));
        const { watch: w, settings: st } = live.current;
        const mine = [
          ...nu.filter((i) => w.includes(i.exchangeId) && st.cats.includes(i.group)).map((i) => ({ id: i.id, text: `${i.title}. ${i.verification}.`, href: `/incidents/${i.id}` })),
          ...d.news.filter((n) => !s.has('n:' + n.id) && Date.now() - n.t < DAY && st.cats.includes(n.group) && n.exchangeIds.some((e) => w.includes(e))).slice(0, 3).map((n) => ({ id: n.id, text: `${n.title} (${n.source}, ${n.verification.toLowerCase()})`, href: '/newsroom' })),
        ];
        if (mine.length) {
          setToasts((t) => [...mine, ...t].slice(0, 4)); if (st.sound) ping();
          if (st.notify && 'Notification' in window && Notification.permission === 'granted') for (const m of mine.slice(0, 3)) try { new Notification('CryptScan', { body: m.text, tag: m.id }); } catch {}
        }
      }
      save('ut-seen', [...new Set([...keys, ...seen])].slice(0, 900));
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); const t = setInterval(() => { if (!document.hidden || live.current.settings.notify) refresh(); }, 120_000); return () => clearInterval(t); }, [refresh]);
  const v: Ctx = { x, error, loading, refresh, watch, settings, fresh, toasts, dismiss: (id) => setToasts((t) => t.filter((q) => q.id !== id)), toggleWatch: (id) => setWatch((w) => { const n = w.includes(id) ? w.filter((q) => q !== id) : [...w, id]; save('ut-watch', n); return n; }), set: (p) => setS((s) => { const n = { ...s, ...p }; save('ut-settings', n); return n; }) };
  return <C.Provider value={v}>{children}</C.Provider>;
}

/* ---------- formatting ---------- */
export const usd = (n: number | null | undefined, sign = false) => { if (n == null) return 'Not available'; const a = Math.abs(n), s = n < 0 ? '−' : sign && n > 0 ? '+' : ''; return s + '$' + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(0) + 'K' : a.toFixed(0)); };
export const num = (n: number) => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 });
export const date = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const stamp = (t: number) => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
export const ago = (t: number) => { const m = Math.max(0, (Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${Math.floor(m)}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : m < 43200 ? `${Math.floor(m / 1440)}d ago` : date(t); };

/* ---------- marker state, shared by every geographic view ---------- */
export type Mark = 'critical' | 'high' | 'watch' | 'info' | 'resolved' | 'none';
const mk = (hex: string, label: string) => ({ get color() { return tone(hex); }, label });
export const MARK: Record<Mark, { readonly color: string; label: string }> = {
  critical: mk('#ff4a4a', 'Confirmed critical incident'), high: mk('#ff8a3c', 'High-impact or ongoing incident'), watch: mk('#f5c542', 'Under investigation or newly reported'),
  info: mk('#4d9bff', 'Regulatory or operational development'), resolved: mk('#35d583', 'Resolved incident'), none: mk('#7c8185', 'No recent reported incident'),
};
export function markOf(inc: Incident[], at: number): Mark {
  const past = inc.filter((i) => i.occurred <= at), rec = past.filter((i) => at - i.occurred < 120 * DAY), then = at < Date.now() - DAY;
  const open = rec.filter((i) => i.group === 'security' && (then ? at - i.occurred < 60 * DAY : i.status !== 'Resolved'));
  if (open.some((i) => i.severity === 'Critical' && i.verification === 'Officially confirmed')) return 'critical';
  if (open.some((i) => i.severity === 'Critical' || i.severity === 'High' || (i.status === 'Ongoing' && i.verification === 'Officially confirmed'))) return 'high';
  if (open.length) return 'watch';
  if (rec.some((i) => i.group === 'regulatory' || i.group === 'operational')) return 'info';
  return past.some((i) => i.status === 'Resolved' && at - i.occurred < 730 * DAY) ? 'resolved' : 'none';
}
export interface Pt { ex: Exchange; mark: Mark; pulse: boolean }
export function useMarkers(at: number | null, country: string, cats?: string[]): Pt[] {
  const { x, fresh } = useData();
  return useMemo(() => {
    if (!x) return []; const t = at ?? Date.now(), by = new Map<string, Incident[]>();
    for (const i of x.incidents) if (!cats || cats.includes(i.group)) by.set(i.exchangeId, [...(by.get(i.exchangeId) ?? []), i]);
    return x.exchanges.filter((e) => e.lat != null && (!country || e.country === country)).map((ex) => {
      const inc = by.get(ex.id) ?? [], mark = markOf(inc, t);
      return { ex, mark, pulse: fresh.has(ex.id) || inc.some((i) => t - i.occurred >= 0 && t - i.occurred < (at ? 30 : 7) * DAY) };
    }).filter((p) => !p.ex.defunct || p.mark !== 'none' || (at != null && (by.get(p.ex.id) ?? []).some((i) => i.occurred > t)));
  }, [x, at, country, fresh, cats]);
}
