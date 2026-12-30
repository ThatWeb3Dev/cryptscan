'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { feature, mesh } from 'topojson-client';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { drawMarkers, fit, hitAt, type Hit, type Placed } from './overlay';
import type { Pt } from './data';
import { theme } from './theme';
import { C } from './theme';
import type { Incident } from '@/lib/types';
import { usd } from './data';

export interface GeoProps { points: Pt[]; motion: boolean; onPick: (p: Pt[]) => void; focus?: { lat: number; lon: number; key: number } | null; inset?: { l: number; r: number; t: number; b: number }; rays?: Incident[]; at?: number | null }
const RING = 5 * 365.25 * 864e5, NOI = { l: 0, r: 0, t: 0, b: 0 };
export const loadWorld = (() => { let p: Promise<any> | null = null; return () => (p ??= fetch('/tex/countries-50m.json').then((r) => r.json())); })();
const vec = (lat: number, lon: number, r = 1) => { const p = (90 - lat) * Math.PI / 180, t = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)); };
const VS = 'varying vec2 u;varying vec3 n;varying vec3 p;void main(){u=uv;n=normalize(position);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const FS = `uniform sampler2D topo,night,geo;uniform float sweep,on,lt;varying vec2 u;varying vec3 n;varying vec3 p;
void main(){vec3 v=normalize(cameraPosition-p);float f=dot(n,v);vec3 g=texture2D(geo,u).rgb;vec2 e=vec2(1./2048.,1./1024.);
float h=texture2D(topo,u).r,hx=texture2D(topo,u+vec2(e.x,0.)).r-texture2D(topo,u-vec2(e.x,0.)).r,hy=texture2D(topo,u+vec2(0.,e.y)).r-texture2D(topo,u-vec2(0.,e.y)).r;
float sh=clamp(.5+(-hx*2.6+hy*2.6),0.,1.4);
vec3 sea=vec3(.012,.017,.021)+vec3(.012,.02,.026)*pow(max(f,0.),2.);
float a=fract(u.x-sweep),sw=(pow(a,34.)*.085+smoothstep(.998,1.,a)*.16)*on;
if(lt>.5){vec3 s2=mix(vec3(.70,.77,.80),vec3(.80,.86,.88),max(f,0.)),l2=mix(vec3(.96,.97,.96),vec3(.80,.79,.75),pow(h,.7))*(.62+sh*.74);
vec3 k=mix(s2,min(l2,vec3(1.)),g.r);k=mix(k,vec3(.30,.38,.42),g.g*.6);k=mix(k,vec3(.45,.55,.6),g.b*.3*(1.-g.r));k=mix(k,vec3(.05,.55,.32),clamp(sw*2.2,0.,1.));k*=.80+.2*smoothstep(0.,.6,f);gl_FragColor=vec4(k,1.);return;}
vec3 land=mix(vec3(.052,.064,.068),vec3(.3,.31,.3),pow(h,.8))*(.45+sh*1.15);
vec3 c=mix(sea,land,g.r);
float l=texture2D(night,u).r;c+=vec3(1.,.86,.62)*smoothstep(.1,.62,l)*1.05*g.r;
c+=vec3(.42,.5,.52)*g.g*.55;c+=vec3(.3,.4,.42)*g.b*.16*(1.-g.r);
c+=vec3(.2,.85,.52)*sw;
c*=.42+.72*smoothstep(0.,.75,f);c+=vec3(.36,.52,.56)*pow(1.-max(f,0.),3.6)*.62;gl_FragColor=vec4(pow(c,vec3(.8)),1.);}`;
const AFS = 'uniform float lt;varying vec3 n;varying vec3 p;void main(){vec3 v=normalize(cameraPosition-p);float f=max(0.,-dot(n,v));gl_FragColor=lt>.5?vec4(vec3(.42,.58,.66),pow(f,2.4)*.75):vec4(vec3(.42,.62,.66),pow(f,2.6)*1.25);}';

export default function Globe({ points, motion, onPick, focus, inset = NOI, rays = [], at = null, onFail }: GeoProps & { onFail: () => void }) {
  const gl = useRef<HTMLCanvasElement>(null), ov = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  const S = useRef({ points, motion, onPick, inset, rays, at, ray: null as Incident | null, rhits: [] as { i: Incident; a: number; q: number }[], cx: 0, cy: 0, R: 1, lon: 40, lat: 18, d: 1, tlon: null as number | null, tlat: 0, td: 1, vx: 0, vy: 0, drag: false, idle: 0, hover: null as string | null, hits: [] as Hit[], intro: 0 });
  Object.assign(S.current, { points, motion, onPick, inset, rays, at });
  useEffect(() => { if (focus) { const s = S.current; s.tlon = focus.lon; s.tlat = focus.lat; s.td = 1.9; s.idle = performance.now() + 9000; } }, [focus]);
  useEffect(() => {
    const s = S.current, cv = gl.current!, o = ov.current!; let R: THREE.WebGLRenderer;
    try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { onFail(); return; }
    let dead = false, raf = 0; const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 50), T = new THREE.TextureLoader();
    const geo = document.createElement('canvas'); geo.width = 4096; geo.height = 2048; const gt = new THREE.CanvasTexture(geo);
    const prep = (t: THREE.Texture) => { t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }; prep(gt);
    const uni = { topo: { value: prep(T.load('/tex/earth-topology.png')) }, night: { value: prep(T.load('/tex/earth-night.jpg')) }, geo: { value: gt }, sweep: { value: 0 }, on: { value: 1 }, lt: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VS, fragmentShader: FS }), atm = new THREE.ShaderMaterial({ uniforms: { lt: uni.lt }, vertexShader: VS, fragmentShader: AFS, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const sg = new THREE.SphereGeometry(1, 128, 96), globe = new THREE.Mesh(sg, mat), halo = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 48), atm); scene.add(halo, globe);
    loadWorld().then((w) => {
      if (dead) return; const c = geo.getContext('2d')!, path = geoPath(geoEquirectangular().scale(4096 / (2 * Math.PI)).translate([2048, 1024]), c);
      c.fillStyle = '#000'; c.fillRect(0, 0, 4096, 2048); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = '#00f'; c.lineWidth = 1.5; for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(i * 4096 / 24, 0); c.lineTo(i * 4096 / 24, 2048); c.stroke(); } for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(0, i * 2048 / 12); c.lineTo(4096, i * 2048 / 12); c.stroke(); }
      c.beginPath(); path(feature(w, w.objects.land) as any); c.fillStyle = '#f00'; c.fill();
      c.beginPath(); path(mesh(w, w.objects.countries) as any); c.strokeStyle = '#0f0'; c.lineWidth = 1.7; c.stroke(); gt.needsUpdate = true; setReady(true);
    }).catch(() => setReady(true));
    /* The iris: five years of incidents run clockwise around the globe and end at twelve o'clock. */
    const ring = (c: CanvasRenderingContext2D, t: number) => {
      const fade = Math.max(0, Math.min(1, (1.45 - s.d) * 3)); s.rhits = []; if (!fade) return;
      const now = s.at ?? Date.now(), r0 = s.R * 1.075, len = s.R * 0.27, ang = (q: number) => -Math.PI / 2 - (now - q) / RING * Math.PI * 2 * 0.985 - 0.02, line = (a: number, p: number, q: number) => { c.beginPath(); c.moveTo(s.cx + Math.cos(a) * p, s.cy + Math.sin(a) * p); c.lineTo(s.cx + Math.cos(a) * q, s.cy + Math.sin(a) * q); c.stroke(); };
      c.lineCap = 'butt'; c.strokeStyle = C('#7c8185'); c.lineWidth = 1; const d0 = new Date(now); c.font = '10.5px "JetBrains Mono Variable", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 0; k < 60; k++) { const m = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - k, 1), jan = new Date(m).getUTCMonth() === 0, a = ang(m); c.globalAlpha = fade * (jan ? 0.9 : 0.35); line(a, r0, r0 + (jan ? 9 : 4)); if (jan) { c.fillStyle = C('#8f9498'); c.fillText(String(new Date(m).getUTCFullYear()), s.cx + Math.cos(a) * (r0 + 28), s.cy + Math.sin(a) * (r0 + 20)); } }
      c.globalAlpha = fade * 0.4; c.beginPath(); c.arc(s.cx, s.cy, r0, 0, 7); c.stroke();
      const seen = s.rays.filter((i) => i.occurred <= now && now - i.occurred < RING * 0.995);
      for (const i of seen) { const a = ang(i.occurred), m = i.lossUsd ? Math.max(0.1, Math.min(1, (Math.log10(i.lossUsd) - 5.6) / 4)) : 0.08, on = s.ray?.id === i.id, age = now - i.occurred, live = age < 45 * 864e5 && s.motion ? 0.72 + 0.28 * Math.sin(t / 420 + i.occurred) : 1, q = r0 + 7 + len * m; c.strokeStyle = C(i.severity === 'Critical' ? '#ff4a4a' : i.severity === 'High' ? '#ff8a3c' : i.severity === 'Moderate' ? '#f5c542' : '#7c8185'); c.globalAlpha = fade * (s.ray && !on ? 0.35 : 0.95) * live; c.lineWidth = on ? 5 : Math.max(2.6, s.R * 0.017); line(a, r0 + 7, q); s.rhits.push({ i, a, q }); }
      if (s.ray) { const i = s.ray, a = ang(i.occurred), q = r0 + len + 14, right = Math.cos(a) >= 0, x0 = s.cx + Math.cos(a) * q, y = s.cy + Math.sin(a) * q, tx = `${i.exchange}  ${i.lossUsd ? usd(i.lossUsd) : 'no figure'}  ${new Date(i.occurred).toISOString().slice(0, 7)}`; c.globalAlpha = 1; c.font = '500 12.5px "Geist Variable", sans-serif'; const tw = c.measureText(tx).width, lo = s.inset.l + 14, hi = c.canvas.clientWidth - s.inset.r - 14, x = right ? Math.min(x0, hi - tw) : Math.max(x0, lo + tw); c.fillStyle = C('#060708'); c.fillRect(right ? x - 6 : x - tw - 6, y - 12, tw + 12, 24); c.fillStyle = C('#ebe8e1'); c.textAlign = right ? 'left' : 'right'; c.fillText(tx, x, y); }
      c.globalAlpha = 1;
    };
    const rayAt = (x: number, y: number) => { const q = Math.hypot(x - s.cx, y - s.cy); if (q < s.R * 1.05 || q > s.R * 1.42) return null; const a = Math.atan2(y - s.cy, x - s.cx); let b: Incident | null = null, d = 0.028; for (const h of s.rhits) { const e = Math.abs(Math.atan2(Math.sin(a - h.a), Math.cos(a - h.a))); if (e < d) { d = e; b = h.i; } } return b; };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); if (document.hidden) return;
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      R.setPixelRatio(Math.min(2, devicePixelRatio)); const z = R.getSize(new THREE.Vector2()); if (z.x !== w || z.y !== h) R.setSize(w, h, false);
      cam.aspect = w / h; const I = s.inset, fw = Math.max(200, w - I.l - I.r), fh = Math.max(200, h - I.t - I.b), R0 = Math.min(fw * 0.94, fh) * 0.352;
      if (s.tlon != null) { let dl = ((s.tlon - s.lon + 540) % 360) - 180; const k = s.motion ? 0.07 : 1; s.lon += dl * k; s.lat += (s.tlat - s.lat) * k; if (Math.abs(dl) < 0.05) s.tlon = null; }
      else if (!s.drag) { s.lon += s.vx; s.lat += s.vy; s.vx *= 0.93; s.vy *= 0.93; if (s.motion && t > s.idle) s.lon += 0.025; }
      s.lat = Math.max(-80, Math.min(80, s.lat)); s.d += (s.td - s.d) * (s.motion ? 0.1 : 1);
      s.R = R0 * s.d; const D = Math.max(1.22, Math.sqrt(1 + (h / 2 / Math.tan(19 * Math.PI / 180) / s.R) ** 2)); s.cx = I.l + fw / 2; s.cy = I.t + fh / 2; cam.position.copy(vec(s.lat, s.lon, D)); cam.lookAt(0, 0, 0);
      cam.setViewOffset(w, h, w / 2 - s.cx, h / 2 - s.cy, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const L = theme.light ? 1 : 0; if (uni.lt.value !== L) { uni.lt.value = L; atm.blending = L ? THREE.NormalBlending : THREE.AdditiveBlending; atm.needsUpdate = true; } uni.on.value = s.motion ? 1 : 0; uni.sweep.value = (t / 14000) % 1; R.render(scene, cam);
      const { c } = fit(o), cp = cam.position.clone().normalize(), lim = 1 / cam.position.length(), out: Placed[] = [];
      for (const p of s.points) { const v = vec(p.ex.lat!, p.ex.lon!, 1.004), dt = v.clone().normalize().dot(cp); if (dt < lim + 0.02) continue; const q = v.project(cam); out.push({ p, x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h, a: Math.min(1, (dt - lim) * 6) }); }
      ring(c, t); s.hits = drawMarkers(c, out, t, { motion: s.motion, hover: s.hover });
    };
    raf = requestAnimationFrame(frame);
    const ptr = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0;
    const at = (e: PointerEvent | MouseEvent) => { const b = o.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { o.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; s.drag = true; s.tlon = null; s.vx = s.vy = 0; pinch = 0; };
    const move = (e: PointerEvent) => {
      const q = at(e), l = ptr.get(e.pointerId);
      if (!l) { const h = hitAt(s.hits, q.x, q.y); s.hover = h?.pts[0].ex.id ?? null; s.ray = h ? null : rayAt(q.x, q.y); o.style.cursor = h || s.ray ? 'pointer' : 'grab'; if (h) s.idle = performance.now() + 2500; return; }
      ptr.set(e.pointerId, q); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) s.td = Math.max(0.8, Math.min(5, s.td * d / pinch)); pinch = d; moved = 99; return; }
      const k = 62 / s.R, dx = q.x - l.x, dy = q.y - l.y; moved += Math.abs(dx) + Math.abs(dy); s.vx = -dx * k; s.vy = dy * k; s.lon += s.vx; s.lat += s.vy; s.idle = performance.now() + 6000;
    };
    const up = (e: PointerEvent) => { const had = ptr.delete(e.pointerId); if (ptr.size) return; s.drag = false; if (had && moved < 6) { const q = at(e), h = hitAt(s.hits, q.x, q.y); if (h) { s.idle = performance.now() + 9000; if (h.pts.length > 1 && s.td < 1.9) { s.tlon = h.pts[0].ex.lon!; s.tlat = h.pts[0].ex.lat!; s.td = Math.min(2.6, s.td * 1.7); } s.onPick(h.pts); } else { const y = rayAt(q.x, q.y), p = y && s.points.find((z) => z.ex.id === y.exchangeId); if (p) { s.tlon = p.ex.lon!; s.tlat = p.ex.lat!; s.onPick([p]); } } } };
    const wheel = (e: WheelEvent) => { e.preventDefault(); s.td = Math.max(0.8, Math.min(5, s.td * Math.exp(-e.deltaY * 0.0011))); s.idle = performance.now() + 5000; };
    const key = (e: KeyboardEvent) => { const m: Record<string, () => void> = { ArrowLeft: () => (s.lon -= 8), ArrowRight: () => (s.lon += 8), ArrowUp: () => (s.lat += 6), ArrowDown: () => (s.lat -= 6), '+': () => (s.td = Math.min(5, s.td * 1.18)), '=': () => (s.td = Math.min(5, s.td * 1.18)), '-': () => (s.td = Math.max(0.8, s.td * 0.85)) }; if (m[e.key]) { e.preventDefault(); m[e.key](); s.idle = performance.now() + 8000; } };
    const lost = (e: Event) => { e.preventDefault(); onFail(); };
    o.addEventListener('pointerdown', down); o.addEventListener('pointermove', move); o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up); o.addEventListener('wheel', wheel, { passive: false }); o.addEventListener('keydown', key); cv.addEventListener('webglcontextlost', lost);
    return () => { dead = true; cancelAnimationFrame(raf); o.removeEventListener('pointerdown', down); o.removeEventListener('pointermove', move); o.removeEventListener('pointerup', up); o.removeEventListener('pointercancel', up); o.removeEventListener('wheel', wheel); o.removeEventListener('keydown', key); cv.removeEventListener('webglcontextlost', lost); sg.dispose(); halo.geometry.dispose(); mat.dispose(); atm.dispose(); uni.topo.value.dispose(); uni.night.value.dispose(); gt.dispose(); R.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className={`geo ${ready ? 'in' : ''}`}><canvas ref={gl} className="fill" aria-hidden /><canvas ref={ov} className="fill grab" tabIndex={0} role="application" aria-label="Interactive globe of exchanges. Arrow keys rotate, plus and minus zoom. Every exchange is also listed on the Exchanges page." /></div>;
}
