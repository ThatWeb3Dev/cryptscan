'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { feature, mesh } from 'topojson-client';
import { geoEquirectangular, geoPath } from 'd3-geo';
import { drawMarkers, fit, hitAt, type Hit, type Placed } from './overlay';
import type { Pt } from './data';
import { theme } from './theme';

export interface GeoProps { points: Pt[]; motion: boolean; onPick: (p: Pt[]) => void; focus?: { lat: number; lon: number; key: number } | null; shift?: number }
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
float l=texture2D(night,u).r;c+=vec3(1.,.86,.62)*smoothstep(.2,.85,l)*.85*g.r;
c+=vec3(.42,.5,.52)*g.g*.55;c+=vec3(.3,.4,.42)*g.b*.16*(1.-g.r);
c+=vec3(.2,.85,.52)*sw;
c*=.42+.72*smoothstep(0.,.75,f);c+=vec3(.36,.52,.56)*pow(1.-max(f,0.),3.6)*.62;gl_FragColor=vec4(pow(c,vec3(.8)),1.);}`;
const AFS = 'uniform float lt;varying vec3 n;varying vec3 p;void main(){vec3 v=normalize(cameraPosition-p);float f=max(0.,-dot(n,v));gl_FragColor=lt>.5?vec4(vec3(.42,.58,.66),pow(f,2.4)*.75):vec4(vec3(.42,.62,.66),pow(f,2.6)*1.25);}';

export default function Globe({ points, motion, onPick, focus, shift = 0, onFail }: GeoProps & { onFail: () => void }) {
  const gl = useRef<HTMLCanvasElement>(null), ov = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  const S = useRef({ points, motion, onPick, shift, lon: 40, lat: 18, d: 3.15, tlon: null as number | null, tlat: 0, td: 3.15, vx: 0, vy: 0, drag: false, idle: 0, hover: null as string | null, hits: [] as Hit[], intro: 0 });
  Object.assign(S.current, { points, motion, onPick, shift });
  useEffect(() => { if (focus) { const s = S.current; s.tlon = focus.lon; s.tlat = focus.lat; s.td = 2.1; s.idle = performance.now() + 9000; } }, [focus]);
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
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); if (document.hidden) return;
      const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      R.setPixelRatio(Math.min(2, devicePixelRatio)); const z = R.getSize(new THREE.Vector2()); if (z.x !== w || z.y !== h) R.setSize(w, h, false);
      cam.aspect = w / h; const far = Math.max(1, 1.02 / Math.min(1, cam.aspect));
      if (s.tlon != null) { let dl = ((s.tlon - s.lon + 540) % 360) - 180; const k = s.motion ? 0.07 : 1; s.lon += dl * k; s.lat += (s.tlat - s.lat) * k; if (Math.abs(dl) < 0.05) s.tlon = null; }
      else if (!s.drag) { s.lon += s.vx; s.lat += s.vy; s.vx *= 0.93; s.vy *= 0.93; if (s.motion && t > s.idle) s.lon += 0.028; }
      s.lat = Math.max(-80, Math.min(80, s.lat)); s.d += (s.td - s.d) * (s.motion ? 0.1 : 1);
      cam.position.copy(vec(s.lat, s.lon, s.d * far)); cam.lookAt(0, 0, 0);
      if (s.shift) cam.setViewOffset(w, h, 0, s.shift, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const L = theme.light ? 1 : 0; if (uni.lt.value !== L) { uni.lt.value = L; atm.blending = L ? THREE.NormalBlending : THREE.AdditiveBlending; atm.needsUpdate = true; } uni.on.value = s.motion ? 1 : 0; uni.sweep.value = (t / 14000) % 1; R.render(scene, cam);
      const { c } = fit(o), cp = cam.position.clone().normalize(), lim = 1 / cam.position.length(), out: Placed[] = [];
      for (const p of s.points) { const v = vec(p.ex.lat!, p.ex.lon!, 1.004), dt = v.clone().normalize().dot(cp); if (dt < lim + 0.02) continue; const q = v.project(cam); out.push({ p, x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h, a: Math.min(1, (dt - lim) * 6) }); }
      s.hits = drawMarkers(c, out, t, { motion: s.motion, hover: s.hover });
    };
    raf = requestAnimationFrame(frame);
    const ptr = new Map<number, { x: number; y: number }>(); let moved = 0, pinch = 0;
    const at = (e: PointerEvent | MouseEvent) => { const b = o.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    const down = (e: PointerEvent) => { o.setPointerCapture(e.pointerId); ptr.set(e.pointerId, at(e)); moved = 0; s.drag = true; s.tlon = null; s.vx = s.vy = 0; pinch = 0; };
    const move = (e: PointerEvent) => {
      const q = at(e), l = ptr.get(e.pointerId);
      if (!l) { const h = hitAt(s.hits, q.x, q.y); s.hover = h?.pts[0].ex.id ?? null; o.style.cursor = h ? 'pointer' : 'grab'; if (h) s.idle = performance.now() + 2500; return; }
      ptr.set(e.pointerId, q); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) s.td = Math.max(1.35, Math.min(4.2, s.td * pinch / d)); pinch = d; moved = 99; return; }
      const k = 0.11 * (s.d - 1) * 1.15, dx = q.x - l.x, dy = q.y - l.y; moved += Math.abs(dx) + Math.abs(dy); s.vx = -dx * k; s.vy = dy * k; s.lon += s.vx; s.lat += s.vy; s.idle = performance.now() + 6000;
    };
    const up = (e: PointerEvent) => { const had = ptr.delete(e.pointerId); if (ptr.size) return; s.drag = false; if (had && moved < 6) { const q = at(e), h = hitAt(s.hits, q.x, q.y); if (h) { s.idle = performance.now() + 9000; if (h.pts.length > 1 && s.td > 1.9) { s.tlon = h.pts[0].ex.lon!; s.tlat = h.pts[0].ex.lat!; s.td = Math.max(1.5, s.td * 0.6); } s.onPick(h.pts); } } };
    const wheel = (e: WheelEvent) => { e.preventDefault(); s.td = Math.max(1.35, Math.min(4.2, s.td * Math.exp(e.deltaY * 0.0011))); s.idle = performance.now() + 5000; };
    const key = (e: KeyboardEvent) => { const m: Record<string, () => void> = { ArrowLeft: () => (s.lon -= 8), ArrowRight: () => (s.lon += 8), ArrowUp: () => (s.lat += 6), ArrowDown: () => (s.lat -= 6), '+': () => (s.td = Math.max(1.35, s.td * 0.85)), '=': () => (s.td = Math.max(1.35, s.td * 0.85)), '-': () => (s.td = Math.min(4.2, s.td * 1.18)) }; if (m[e.key]) { e.preventDefault(); m[e.key](); s.idle = performance.now() + 8000; } };
    const lost = (e: Event) => { e.preventDefault(); onFail(); };
    o.addEventListener('pointerdown', down); o.addEventListener('pointermove', move); o.addEventListener('pointerup', up); o.addEventListener('pointercancel', up); o.addEventListener('wheel', wheel, { passive: false }); o.addEventListener('keydown', key); cv.addEventListener('webglcontextlost', lost);
    return () => { dead = true; cancelAnimationFrame(raf); o.removeEventListener('pointerdown', down); o.removeEventListener('pointermove', move); o.removeEventListener('pointerup', up); o.removeEventListener('pointercancel', up); o.removeEventListener('wheel', wheel); o.removeEventListener('keydown', key); cv.removeEventListener('webglcontextlost', lost); sg.dispose(); halo.geometry.dispose(); mat.dispose(); atm.dispose(); uni.topo.value.dispose(); uni.night.value.dispose(); gt.dispose(); R.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className={`geo ${ready ? 'in' : ''}`}><canvas ref={gl} className="fill" aria-hidden /><canvas ref={ov} className="fill grab" tabIndex={0} role="application" aria-label="Interactive globe of exchanges. Arrow keys rotate, plus and minus zoom. Every exchange is also listed on the Exchanges page." /></div>;
}
