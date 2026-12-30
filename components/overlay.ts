import { C } from '@/components/theme';
import { MARK, type Mark, type Pt } from './data';
export interface Placed { p: Pt; x: number; y: number; a: number }
export interface Hit { x: number; y: number; r: number; pts: Pt[] }
const RANK: Mark[] = ['critical', 'high', 'watch', 'info', 'resolved', 'none'];
/** Draws clustered markers and returns the hit areas. Used by the globe, flat map and radar so they always agree. */
export function drawMarkers(c: CanvasRenderingContext2D, pts: Placed[], t: number, o: { motion: boolean; hover?: string | null; gap?: number; labels?: boolean }): Hit[] {
  const gap = o.gap ?? 15, groups: { x: number; y: number; a: number; m: Placed[] }[] = [];
  for (const q of [...pts].sort((a, b) => RANK.indexOf(a.p.mark) - RANK.indexOf(b.p.mark))) {
    const g = groups.find((g) => Math.hypot(g.x - q.x, g.y - q.y) < gap);
    if (g) g.m.push(q); else groups.push({ x: q.x, y: q.y, a: q.a, m: [q] });
  }
  const boxes: [number, number, number, number][] = [], hits: Hit[] = [];
  for (const g of groups) {
    const mark = g.m[0].p.mark, col = MARK[mark].color, hot = mark !== 'none' && mark !== 'resolved', n = g.m.length, r = (hot ? 4.2 : 2.6) + Math.min(5, Math.sqrt(n - 1) * 1.5);
    c.globalAlpha = g.a;
    if (g.m.some((m) => m.p.pulse) || mark === 'critical') for (let k = 0; k < 2; k++) {
      const f = o.motion ? ((t / 2600 + k / 2 + g.x * 0.003) % 1) : 0.45 + k * 0.3;
      c.beginPath(); c.arc(g.x, g.y, r + f * 24, 0, 7); c.strokeStyle = col; c.globalAlpha = g.a * (1 - f) * 0.65; c.lineWidth = 1.2; c.stroke();
    }
    c.globalAlpha = g.a * 0.16; c.fillStyle = col; if (hot) { c.beginPath(); c.arc(g.x, g.y, r * 2.4, 0, 7); c.fill(); }
    c.globalAlpha = g.a; c.beginPath(); c.arc(g.x, g.y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1.5; c.strokeStyle = C('#060708'); c.stroke();
    if (n > 1) { c.font = '600 9px "JetBrains Mono Variable", monospace'; c.fillStyle = C('#060708'); c.textAlign = 'center'; c.textBaseline = 'middle'; if (r > 5) c.fillText(String(n), g.x, g.y + 0.5); }
    const hov = g.m.some((m) => m.p.ex.id === o.hover);
    if ((o.labels !== false && hot) || hov) {
      const text = g.m[0].p.ex.name + (n > 1 ? ` +${n - 1}` : ''); c.font = '500 11.5px "Geist Variable", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      const w = c.measureText(text).width; let ly = g.y; const lx = g.x + r + 9;
      const bump = (y: number) => boxes.some(([a, b, d, e]) => lx < a + d && lx + w > a && y - 8 < b + e && y + 8 > b);
      for (const dy of [0, -15, 15, -30, 30, 45]) if (!bump(g.y + dy)) { ly = g.y + dy; break; }
      boxes.push([lx, ly - 8, w, 16]); c.globalAlpha = g.a * 0.75; c.fillStyle = C('#060708'); c.fillRect(lx - 4, ly - 8.5, w + 8, 17); c.globalAlpha = g.a; c.fillStyle = C('#ebe8e1'); c.fillText(text, lx, ly + 0.5);
    }
    hits.push({ x: g.x, y: g.y, r: Math.max(13, r + 6), pts: g.m.map((m) => m.p) });
  }
  c.globalAlpha = 1; return hits;
}
export const hitAt = (h: Hit[], x: number, y: number) => h.filter((q) => Math.hypot(q.x - x, q.y - y) < q.r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
export function fit(cv: HTMLCanvasElement) { const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const c = cv.getContext('2d')!; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return { c, w, h }; }
