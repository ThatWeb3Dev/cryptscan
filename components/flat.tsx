'use client';
import { C, theme } from '@/components/theme';
import { useEffect, useRef } from 'react';
import { feature, mesh } from 'topojson-client';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { drawMarkers, fit, hitAt, type Hit, type Placed } from './overlay';
import { loadWorld, type GeoProps } from './globe';
import { DAY } from '@/lib/config';
import type { Incident } from '@/lib/types';

/** Flat map and radar share one canvas component; only the projection and backdrop differ. */
export function Flat({ points, motion, onPick, mode, incidents, at }: GeoProps & { mode: 'map' | 'radar'; incidents: Incident[]; at: number | null }) {
  const ref = useRef<HTMLCanvasElement>(null), S = useRef({ points, motion, onPick, incidents, at, k: 1, px: 0, py: 0, hits: [] as Hit[], hover: null as string | null });
  Object.assign(S.current, { points, motion, onPick, incidents, at });
  useEffect(() => {
    const s = S.current, cv = ref.current!; let raf = 0, dead = false, land: any, lines: any, bg: HTMLCanvasElement | null = null, key = '';
    if (mode === 'map') loadWorld().then((w) => { if (!dead) { land = feature(w, w.objects.land); lines = mesh(w, w.objects.countries, (a, b) => a !== b); } });
    const last = new Map<string, number>();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); if (document.hidden || !cv.clientWidth) return; const { c, w, h } = fit(cv), out: Placed[] = [];
      if (mode === 'map') {
        const pr = geoNaturalEarth1().fitExtent([[10, 10], [w - 10, h - 10]], { type: 'Sphere' }), k = `${w}|${h}|${s.k.toFixed(3)}|${s.px | 0}|${s.py | 0}|${!!land}|${theme.light}`;
        pr.scale(pr.scale() * s.k).translate([pr.translate()[0] + s.px, pr.translate()[1] + s.py]);
        if (k !== key || !bg) { key = k; bg ??= document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d')!, d = cv.width / w; b.setTransform(d, 0, 0, d, 0, 0); b.clearRect(0, 0, w, h); const p = geoPath(pr, b); b.beginPath(); p(geoGraticule10()); b.strokeStyle = C('rgba(160,190,200,.07)'); b.stroke(); if (land) { b.beginPath(); p(land); b.fillStyle = C('#12171a'); b.fill(); b.strokeStyle = C('rgba(190,205,210,.3)'); b.lineWidth = 0.7; b.stroke(); b.beginPath(); p(lines); b.strokeStyle = C('rgba(190,205,210,.13)'); b.stroke(); } }
        c.drawImage(bg, 0, 0, w, h); for (const p of s.points) { const q = pr([p.ex.lon!, p.ex.lat!]); if (q) out.push({ p, x: q[0], y: q[1], a: 1 }); }
      } else {
        const R = Math.min(w, h - 40) / 2 - 24, cx = w / 2, cy = h / 2 + 22, now = s.at ?? Date.now(), rings: [number, string][] = [[30, '30 days'], [180, '6 months'], [730, '2 years'], [3650, '10 years']], rad = (d: number) => R * (0.12 + 0.88 * Math.min(1, Math.log10(1 + d) / Math.log10(1 + 5500)));
        const a = (t / 5200 * Math.PI * 2) % (Math.PI * 2); if (s.motion) { const g = c.createConicGradient(a - Math.PI / 2, cx, cy); g.addColorStop(0, C('rgba(53,213,131,0)')); g.addColorStop(0.82, C('rgba(53,213,131,0)')); g.addColorStop(1, C('rgba(53,213,131,.2)')); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill(); }
        c.strokeStyle = C('rgba(200,215,220,.13)'); c.fillStyle = C('#8f9498'); c.font = '10.5px "JetBrains Mono Variable", monospace'; c.textAlign = 'left'; for (const [d, l] of rings) { c.beginPath(); c.arc(cx, cy, rad(d), 0, 7); c.stroke(); c.fillText(l, cx + 5, cy - rad(d) + 12); } c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
        c.textAlign = 'center'; for (let i = 0; i < 12; i++) { const lon = i * 30 - 180, th = (lon / 180) * Math.PI - Math.PI / 2; c.beginPath(); c.moveTo(cx + Math.cos(th) * R * 0.12, cy + Math.sin(th) * R * 0.12); c.lineTo(cx + Math.cos(th) * R, cy + Math.sin(th) * R); c.strokeStyle = C('rgba(200,215,220,.06)'); c.stroke(); if (i % 3 === 0) c.fillText(lon === -180 ? '180°' : lon ? `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}` : '0°', cx + Math.cos(th) * (R + 14), cy + Math.sin(th) * (R + 14) + 3); }
        last.clear(); for (const i of s.incidents) if (i.group === 'security' && i.occurred <= now && (last.get(i.exchangeId) ?? 0) < i.occurred) last.set(i.exchangeId, i.occurred);
        for (const p of s.points) { const l = last.get(p.ex.id); if (!l) continue; const r = rad((now - l) / DAY), th = (p.ex.lon! / 180) * Math.PI - Math.PI / 2; out.push({ p, x: cx + Math.cos(th) * r, y: cy + Math.sin(th) * r, a: 1 }); }
      }
      s.hits = drawMarkers(c, out, t, { motion: s.motion, hover: s.hover, gap: mode === 'map' ? 13 : 8 });
    };
    raf = requestAnimationFrame(frame); let d: { x: number; y: number } | null = null, moved = 0;
    const xy = (e: MouseEvent) => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { d = xy(e); moved = 0; cv.setPointerCapture(e.pointerId); }, move = (e: PointerEvent) => { const q = xy(e); if (d) { moved += Math.abs(q.x - d.x) + Math.abs(q.y - d.y); if (mode === 'map') { s.px += q.x - d.x; s.py += q.y - d.y; } d = q; } else { const h = hitAt(s.hits, q.x, q.y); s.hover = h?.pts[0].ex.id ?? null; cv.style.cursor = h ? 'pointer' : 'default'; } }, up = (e: PointerEvent) => { if (d && moved < 6) { const q = xy(e), h = hitAt(s.hits, q.x, q.y); if (h) s.onPick(h.pts); } d = null; };
    const wheel = (e: WheelEvent) => { if (mode !== 'map') return; e.preventDefault(); const k = Math.max(1, Math.min(10, s.k * Math.exp(-e.deltaY * 0.0015))), q = xy(e), f = k / s.k, w = cv.clientWidth / 2, h = cv.clientHeight / 2; s.px = q.x - w - (q.x - w - s.px) * f; s.py = q.y - h - (q.y - h - s.py) * f; s.k = k; if (k === 1) s.px = s.py = 0; };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('wheel', wheel, { passive: false });
    return () => { dead = true; cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('wheel', wheel); };
  }, [mode]);
  return <div className="geo in"><canvas ref={ref} className="fill" role="img" aria-label={mode === 'map' ? 'World map of exchanges by jurisdiction' : 'Radar: distance from centre is time since the last recorded security incident, bearing is longitude'} /></div>;
}
