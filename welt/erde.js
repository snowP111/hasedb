/* HaseBau – der Hang: Schnittfläche mit ausgehobenem Bau, Wiese mit Erdhügeln, Halme, Steine, Wurzeln, Einrichtung.
 * Das Lampenlicht der Kammern und die Schattierung in den Höhlen werden einmal beim Bauen in die Eckpunkte gerechnet.
 * So kosten beliebig viele Laternen beim Zeichnen nichts. */
import * as T from '../vendor/three/three.module.min.js';
import { zufall, rausch, fbm, stufe, erdTextur } from './rauschen.js';

const F = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const misch = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const FARBEN = {
  humus: F('#34271e'), lehm: F('#745946'), lehm2: F('#8d7059'), ton: F('#77695f'), tief: F('#46382f'),
  frisch: F('#93715a'), frisch2: F('#63493a'), wiese: F('#3b4129'), stein: F('#8d8177'), stein2: F('#6a6766'), wurzel: F('#94785f'),
  halm: F('#667149'), halm2: F('#98996b'), halm3: F('#4c6458'), creme: F('#f3e7d3'), holz: F('#7e624c'), holz2: F('#5d4839'), stroh: F('#d3a95f'),
  moehre: F('#d98344'), blau: F('#8fb7cc'), glas: F('#ffe2ad'), dunkel: F('#2b1f18'),
};
const LAMPE = new T.Color('#ffc67e');

// ------------------------------------------------------------------ Gelände
const huegel = (x, z) => 0.13 * Math.sin(x * 0.72 + 0.7) - 0.05 * x + 0.06 * Math.sin(z * 0.9 + x * 0.4) - z * 0.045 - Math.max(0, -z - 5.4) ** 2 * 0.09;
/** Höhe eines Erdhügels: n Würfe Erde, die ineinanderlaufen. */
function wurf(orte) {
  const kegel = [];
  for (const o of orte) {
    if (o.art !== 'geraucht') continue;
    const n = Math.min(9, o.anzahl), r = zufall(o.i * 97 + 5), dreh = r() * 6;
    for (let k = 0; k < n; k++) {
      const a = dreh + k * 2.39996, ab = n === 1 ? 0 : Math.min(0.27, 0.155 * Math.sqrt(k + 0.25));
      kegel.push({ x: o.wx + Math.cos(a) * ab * 1.15, z: o.wz + Math.sin(a) * ab * 0.8, h: (0.25 + r() * 0.08) * (1 + 0.07 * n), r: 0.3 + r() * 0.05 });
    }
  }
  return (x, z) => {
    let s = 0;
    for (const k of kegel) {
      const dx = x - k.x, dz = z - k.z, q = dx * dx + dz * dz; if (q > 0.4) continue;
      const d = Math.sqrt(q) / k.r + rausch(x * 5, z * 5, 3) * 0.13, t = Math.max(0, 1 - d);
      const f = k.h * (t * t * (3 - 2 * t) * 0.65 + t * 0.35); s += f * f * f;
    }
    return Math.cbrt(s);
  };
}

// ------------------------------------------------------------------ Bau (Abstandsfunktion in der Schnittebene)
const RX = 0.43, RY = 0.42;
function bau(p) {
  const kammern = p.orte.filter((o) => o.art === 'frei').map((o) => {
    const g = o.gross ? (p.breit ? 2.1 : 1.95) : 1;
    return { o, x: o.x, y: o.y, rx: RX * g, ry: RY * (o.gross ? 1.75 : 1), boden: o.y - 0.3 * (o.gross ? 1.75 : 1), gross: o.gross, aktuell: o.aktuell, lauf: o.lauf };
  });
  const W = p.breit ? 8.6 : 4.2, linien = [];
  const k = (i) => kammern.find((c) => c.o.i === i);
  const linie = (pts, r) => { for (let i = 1; i < pts.length; i++) linien.push({ a: pts[i - 1], b: pts[i], r }); };
  for (const [a, b] of p.gaenge) {
    const A = k(a), B = k(b);
    if (Math.abs(A.y - B.y) > 0.8) { const s = Math.sign(A.x) || 1, x = (Math.abs(A.x) > Math.abs(B.x) ? A.x : B.x) + s * 0.36; linie([[A.x, A.boden + 0.18], [x, A.boden], [x + s * 0.04, (A.y + B.y) / 2], [x, B.boden + 0.34], [B.x, B.boden + 0.2]], 0.17); }
    else linie([[A.x, A.boden + 0.19], [(A.x + B.x) / 2, (A.boden + B.boden) / 2 + 0.2 + rausch(a * 3.1, 2) * 0.06], [B.x, B.boden + 0.19]], 0.18);
  }
  if (p.eingang >= 0) {
    const E = k(p.eingang), eng = (x) => kammern.reduce((a, c) => a + (c !== E && c.y > E.y + 0.5 ? Math.max(0, 1 - Math.abs(c.x - x) / 0.8) : 0), 0) + (Math.abs(x) > W - 1.6 ? 2 : 0);
    const s = eng(E.x + 0.54) <= eng(E.x - 0.54) ? 1 : -1, x = E.gross ? E.x - 1.02 : E.x + s * 0.54;
    linie([[E.x + (E.gross ? -0.6 : 0), E.boden + 0.24], [x, E.boden + 0.5], [x - s * 0.07, E.y / 2], [x - s * 0.02, -0.1], [x, 0.5]], 0.19);
  }
  // Serie begann vor dem Fenster: der Gang führt aus dem Bild; lange Serien haben tiefe Hallen
  const seite = p.breit ? 1 : -1, tiefY = p.breit ? -4.55 : -5.5;
  if (p.eingang === 0 && p.orte[0].lauf > 1) { const E = k(0); linie([[E.x, E.boden + 0.19], [seite * W, E.boden + 0.25]], 0.18); }
  const hallen = p.hallen.map((n, i) => {
    const m = p.hallen.length, x = p.breit ? 2.6 - i * 2.5 : -1.75 + i * 1.75;
    return { x, y: tiefY + (i % 2) * 0.06, rx: 0.66, ry: 0.47, boden: tiefY - 0.32, halle: n, aktuell: true, lauf: n, m };
  });
  if (hallen.length) { linie([[seite * W, tiefY + 0.2], [hallen[0].x, tiefY - 0.12], ...hallen.slice(1).map((h) => [h.x, h.boden + 0.2])], 0.19); }
  const alle = [...kammern, ...hallen];
  const dK = (x, y) => {
    let m = 9;
    for (const c of alle) {
      if (Math.abs(x - c.x) > c.rx + 0.5) continue;
      const dx = (x - c.x) / c.rx, dy = (y - c.y) / c.ry, q = Math.pow(Math.abs(dx) ** 2.3 + Math.abs(dy) ** 2.3, 1 / 2.3);
      let d = (q - 1) * Math.min(c.rx, c.ry); d = Math.max(d, c.boden + rausch(x * 6, c.x) * 0.02 - y); if (d < m) m = d;
    }
    return m;
  };
  const dG = (x, y) => {
    let m = 9;
    for (const l of linien) {
      const [ax, ay] = l.a, [bx, by] = l.b, vx = bx - ax, vy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
      const d = Math.hypot(x - ax - vx * t, y - ay - vy * t) - l.r; if (d < m) m = d;
    }
    return m;
  };
  return { alle, kammern, hallen, linien, dK, dG, d: (x, y) => Math.min(dK(x, y), dG(x, y)) };
}

// ------------------------------------------------------------------ Material
let detail;
function detailTextur() {
  if (detail) return detail;
  const { daten, N } = erdTextur(512);
  detail = new T.DataTexture(daten, N, N, T.RGBAFormat); detail.wrapS = detail.wrapT = T.RepeatWrapping;
  detail.magFilter = T.LinearFilter; detail.minFilter = T.LinearMipmapLinearFilter; detail.generateMipmaps = true; detail.anisotropy = 4; detail.needsUpdate = true;
  return detail;
}
/** Standardmaterial mit Eckpunktfarbe, eingebackenem Lampenlicht (aLicht) und Verschattung (aAo); textur = Erdkorn dreiseitig aufgelegt. */
export function erdMaterial(flacker, textur) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: textur ? T.FrontSide : T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlacker = flacker; s.uniforms.uLampe = { value: LAMPE };
    if (textur) s.uniforms.uDetail = { value: detailTextur() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLicht; attribute float aAo; varying float vLicht; varying float vAo; varying vec3 vOrt; varying vec3 vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLicht=aLicht; vAo=aAo; vOrt=position; vNo=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlacker; uniform vec3 uLampe; uniform sampler2D uDetail; varying float vLicht; varying float vAo; varying vec3 vOrt; varying vec3 vNo; vec4 erdkorn; vec3 erdneig;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uLampe * vLicht * uFlacker;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=vAo; reflectedLight.directDiffuse*=mix(1.0,vAo,0.6);');
    if (textur) s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gw=pow(abs(normalize(vNo)),vec3(4.0)); gw/=gw.x+gw.y+gw.z;
        vec4 k1=texture2D(uDetail,vOrt.xy*0.62), k2=texture2D(uDetail,vOrt.zy*0.62), k3=texture2D(uDetail,vOrt.xz*0.62);
        vec4 g1=texture2D(uDetail,vOrt.xy*0.17+0.3), g3=texture2D(uDetail,vOrt.xz*0.17+0.3);
        erdkorn=k1*gw.z+k2*gw.x+k3*gw.y; vec4 gk=g1*(gw.z+gw.x)+g3*gw.y;
        erdneig=vec3(k1.g-.5,k1.b-.5,0.)*gw.z+vec3(0.,k2.b-.5,k2.g-.5)*gw.x+vec3(k3.g-.5,0.,k3.b-.5)*gw.y;
        erdneig+=0.7*(vec3(g1.g-.5,g1.b-.5,0.)*(gw.z+gw.x)+vec3(g3.g-.5,0.,g3.b-.5)*gw.y);
        diffuseColor.rgb*=(0.28+erdkorn.r*1.42)*(0.62+gk.r*0.76);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(erdkorn.a+0.12,0.6,1.0);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(erdneig*2.6,0.0)).xyz);')
      .replace('totalEmissiveRadiance += diffuseColor.rgb * uLampe * vLicht * uFlacker;', 'totalEmissiveRadiance += diffuseColor.rgb*uLampe*vLicht*uFlacker*clamp(1.0+dot(erdneig,vec3(-.6,1.6,.8))*1.4,0.35,1.8);');
  };
  m.customProgramCacheKey = () => 'erde' + (textur ? 1 : 0);
  return m;
}

/** Sammelt kleine Teile zu einem Netz und backt das Licht hinein. */
export class Sammler {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.e = []; }
  dazu(geo, farbe, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx, sy, sz, leucht = 0, rau = 0, m4 } = {}) {
    const m = m4 || new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx ?? s, sy ?? s, sz ?? s));
    const g = geo.clone().applyMatrix4(m); const P = g.attributes.position, N = g.attributes.normal, o = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k));
      const v = 1 + (rau ? rausch(P.getX(k) * 9, P.getY(k) * 9, P.getZ(k) * 9) * rau : 0); this.c.push(farbe[0] * v, farbe[1] * v, farbe[2] * v); this.e.push(leucht);
    }
    if (g.index) for (const q of g.index.array) this.i.push(q + o); else for (let k = 0; k < P.count; k++) this.i.push(k + o);
    g.dispose(); return this;
  }
  netz(material, licht) {
    const g = new T.BufferGeometry(), n = this.p.length / 3, L = new Float32Array(n), A = new Float32Array(n);
    for (let k = 0; k < n; k++) { const [l, a] = licht(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2], this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]); L[k] = l + this.e[k]; A[k] = a; }
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aLicht', new T.BufferAttribute(L, 1)); g.setAttribute('aAo', new T.BufferAttribute(A, 1)); g.setIndex(this.i);
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }
}
const kugel = new T.SphereGeometry(1, 18, 12), stab = new T.CylinderGeometry(1, 1, 1, 12), kegel = new T.CylinderGeometry(0.1, 1, 1, 12), kiste = new T.BoxGeometry(1, 1, 1);
export function brocken(seed, fein = 3, glatt = true) {
  const g = new T.IcosahedronGeometry(1, fein), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1 + fbm(x * 1.1 + seed * 7, y * 1.1, z * 1.1, 3) * 0.75; P.setXYZ(i, x * f, y * f * 0.78, z * f * 0.8); }
  g.computeVertexNormals(); if (!glatt) return g;                    // Ecken gemeinsam glätten: Stein, kein Kristall
  const N = g.attributes.normal, m = new Map(), key = (i) => `${Math.round(P.getX(i) * 1e3)},${Math.round(P.getY(i) * 1e3)},${Math.round(P.getZ(i) * 1e3)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); m.set(k, v); }
  for (let i = 0; i < P.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; N.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return g;
}
/** Schlauch entlang von Punkten, der dünner wird. */
function schlauch(pts, r0, r1, seg = 24, rund = 7) {
  const k = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(k, seg, 1, rund, false), P = g.attributes.position, c = new T.Vector3();
  for (let i = 0; i <= seg; i++) { k.getPointAt(i / seg, c); const r = (r0 + (r1 - r0) * (i / seg)) * (1 + 0.18 * rausch(i * 0.6, r0 * 90)); for (let j = 0; j <= rund; j++) { const q = i * (rund + 1) + j; P.setXYZ(q, c.x + (P.getX(q) - c.x) * r, c.y + (P.getY(q) - c.y) * r, c.z + (P.getZ(q) - c.z) * r); } }
  g.computeVertexNormals(); return g;
}

// ------------------------------------------------------------------ Einrichtung: wächst mit dem Tag der Serie
function einrichten(s, c, r) {
  const f = c.boden, h = c.rx;
  const stroh = (x, z, b) => { for (let i = 0; i < 34; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * b; s.dazu(stab, misch(FARBEN.stroh, FARBEN.lehm2, r() * 0.5), { x: x + Math.cos(a) * q, y: f + 0.025 + r() * 0.05, z: z + Math.sin(a) * q * 0.5, rz: 1.57 + (r() - 0.5) * 0.7, ry: r() * 6, sx: 0.008, sz: 0.008, sy: 0.13 + r() * 0.1 }); } };
  const moehre = (x, z, dreh, y = 0.05) => { s.dazu(kegel, FARBEN.moehre, { x, y: f + y, z, rz: dreh, ry: 0.4, sx: 0.043, sz: 0.043, sy: -0.2, rau: 0.4 }); const m = Math.sin(dreh), n = Math.cos(dreh); for (let i = 0; i < 3; i++) s.dazu(stab, FARBEN.halm2, { x: x - m * 0.13 + (i - 1) * 0.015, y: f + y + n * 0.13, z, rz: dreh + (i - 1) * 0.35, sx: 0.008, sz: 0.008, sy: 0.09 }); };
  const pilz = (x, z, g) => { s.dazu(stab, FARBEN.creme, { x, y: f + 0.05 * g, z, sx: 0.022 * g, sz: 0.022 * g, sy: 0.1 * g }); s.dazu(new T.SphereGeometry(1, 16, 8, 0, 6.3, 0, 1.7), FARBEN.blau, { x, y: f + 0.09 * g, z, sx: 0.075 * g, sy: 0.06 * g, sz: 0.075 * g }); };
  const krug = (x, z, farbe) => { s.dazu(new T.LatheGeometry([[0, 0], [0.055, 0], [0.085, 0.05], [0.08, 0.11], [0.045, 0.15], [0.05, 0.18]].map((q) => new T.Vector2(...q)), 16), farbe, { x, y: f, z, s: 1.05 }); };
  const teppich = (x, b) => { s.dazu(stab, FARBEN.blau, { x, y: f + 0.012, z: -0.3, sx: b, sz: b * 0.7, sy: 0.012 }); s.dazu(stab, FARBEN.creme, { x, y: f + 0.016, z: -0.3, sx: b * 0.74, sz: b * 0.52, sy: 0.01 }); s.dazu(stab, FARBEN.blau, { x, y: f + 0.019, z: -0.3, sx: b * 0.6, sz: b * 0.42, sy: 0.01 }); };
  const bett = (x) => { s.dazu(kiste, FARBEN.holz, { x, y: f + 0.06, z: -0.34, sx: 0.44, sy: 0.05, sz: 0.24, rau: 0.4 }); s.dazu(kiste, FARBEN.holz2, { x: x - 0.22, y: f + 0.11, z: -0.34, sx: 0.03, sy: 0.2, sz: 0.25, rau: 0.4 }); s.dazu(kiste, FARBEN.holz2, { x: x + 0.22, y: f + 0.07, z: -0.34, sx: 0.03, sy: 0.12, sz: 0.25, rau: 0.4 }); s.dazu(kugel, FARBEN.creme, { x: x - 0.13, y: f + 0.12, z: -0.32, sx: 0.075, sy: 0.04, sz: 0.1 }); s.dazu(kugel, FARBEN.blau, { x: x + 0.06, y: f + 0.1, z: -0.33, sx: 0.16, sy: 0.055, sz: 0.125 }); };
  const bord = (x, y, b) => { s.dazu(kiste, FARBEN.holz, { x, y, z: -0.62, sx: b, sy: 0.03, sz: 0.16, rau: 0.5 }); };
  const buch = (x, y, i) => s.dazu(kiste, [FARBEN.blau, FARBEN.creme, FARBEN.lehm2, FARBEN.stein][i % 4], { x, y: y + 0.075, z: -0.6, sx: 0.035, sy: 0.12 + (i % 3) * 0.018, sz: 0.09, rz: i % 5 === 4 ? 0.2 : 0 });
  const topf = (x, z) => { s.dazu(new T.CylinderGeometry(0.07, 0.05, 0.1, 14), FARBEN.moehre.map((v) => v * 0.55), { x, y: f + 0.05, z }); for (let i = 0; i < 7; i++) { const a = i * 0.9; s.dazu(kugel, misch(FARBEN.halm2, FARBEN.halm3, r()), { x: x + Math.cos(a) * 0.05, y: f + 0.17 + (i % 3) * 0.03, z: z + Math.sin(a) * 0.04, sx: 0.022, sy: 0.06, sz: 0.03, rz: -Math.cos(a) * 0.7 }); } };
  if (c.halle) {
    if (c.halle === 30) { for (let k = 0; k < 7; k++) moehre(-0.32 + c.x + k * 0.075, -0.28 - (k % 2) * 0.1, 1.57 + (k % 2 ? 0.1 : -0.1), 0.05); for (let k = 0; k < 4; k++) moehre(-0.2 + c.x + k * 0.08, -0.33, 1.5, 0.13); krug(c.x + 0.4, -0.3, FARBEN.creme); }
    if (c.halle === 50) { bord(c.x, f + 0.42, 0.8); for (let i = 0; i < 14; i++) buch(c.x - 0.33 + i * 0.05, f + 0.43, i + 1); s.dazu(stab, FARBEN.holz, { x: c.x, y: f + 0.17, z: -0.32, sx: 0.17, sz: 0.13, sy: 0.025 }); s.dazu(stab, FARBEN.holz2, { x: c.x, y: f + 0.08, z: -0.32, sx: 0.03, sz: 0.03, sy: 0.16 }); krug(c.x - 0.4, -0.35, FARBEN.blau); for (const q of [-1, 1]) s.dazu(stab, FARBEN.holz2, { x: c.x + q * 0.27, y: f + 0.05, z: -0.3, sx: 0.055, sz: 0.055, sy: 0.1 }); s.dazu(kiste, FARBEN.creme, { x: c.x + 0.02, y: f + 0.19, z: -0.3, sx: 0.12, sy: 0.018, sz: 0.09, ry: 0.3 }); topf(c.x + 0.44, -0.35); }
    if (c.halle === 100) { for (let i = 0; i < 9; i++) { const a = i / 8 * 3.14, g = 0.8 + Math.sin(a) * 1.2; s.dazu(new T.ConeGeometry(0.05, 0.34, 6), misch(FARBEN.blau, FARBEN.creme, r() * 0.25), { x: c.x - 0.36 + i * 0.09, y: f + 0.12 * g, z: -0.45 + r() * 0.15, sy: g, rz: (0.5 - i / 8) * 0.9, leucht: 0.12 }); } }
    return;
  }
  if (c.gross) { teppich(c.x + 0.02, 0.5); bord(c.x + 0.5, f + 0.72, 0.34); for (let i = 0; i < Math.min(6, c.lauf); i++) buch(c.x + 0.38 + i * 0.045, f + 0.73, i); if (c.lauf > 1) { moehre(c.x + 0.6, -0.25, 1.4); moehre(c.x + 0.62, -0.38, 1.7, 0.12); } if (c.lauf > 5) topf(c.x - 0.66, -0.35); return; }
  // Diese Reihenfolge ist fest: gleicher Serientag, gleiche Einrichtung
  switch ((c.lauf - 1) % 7) {
    case 0: stroh(c.x, -0.3, 0.27); break;
    case 1: stroh(c.x - 0.06, -0.32, 0.2); krug(c.x + 0.23, -0.25, FARBEN.creme); break;
    case 2: moehre(c.x - 0.12, -0.24, 1.45); moehre(c.x + 0.02, -0.34, 1.7); moehre(c.x - 0.05, -0.29, 1.57, 0.12); break;
    case 3: pilz(c.x - 0.18, -0.3, 1.5); pilz(c.x + 0.02, -0.22, 1); pilz(c.x + 0.2, -0.36, 1.9); break;
    case 4: bord(c.x, f + 0.3, 0.46); for (let i = 0; i < 7; i++) buch(c.x - 0.16 + i * 0.05, f + 0.31, i); stroh(c.x, -0.28, 0.16); break;
    case 5: bett(c.x); break;
    default: krug(c.x - 0.2, -0.3, FARBEN.blau); krug(c.x, -0.38, FARBEN.creme); krug(c.x + 0.2, -0.28, FARBEN.lehm2);
  }
}

// ------------------------------------------------------------------ alles zusammen
export function baueHang(p, uniforms) {
  const t0 = performance.now();
  const gruppe = new T.Group(), r = zufall(42), W = p.breit ? 8.4 : 4.0, UNTEN = -10.4;
  const erdhuegel = wurf(p.orte), B = bau(p);
  const mund = p.eingang >= 0 ? B.linien.find((l) => l.b[1] === 0.5) : null, mundX = mund ? mund.b[0] : 99;
  // Einschlupf: Loch in der Wiese, dahinter die Rückwand des Schachts; rundherum festgetretene Erde
  const loch = (x, z) => Math.hypot((x - mundX) / 0.2, z / 0.62), trichter = (x, z) => 1 - stufe(1.05, 1.75, loch(x, z) + rausch(x * 6, z * 6) * 0.25);
  const H = (x, z) => huegel(x, z) + erdhuegel(x, z) ;
  // Lampen
  const lampen = [];
  for (const c of B.alle) lampen.push({ x: c.x + (c.gross ? -0.42 : c.halle ? 0 : 0.13), y: c.y + c.ry * (c.gross ? 0.42 : 0.38), z: c.gross ? -0.3 : -0.2, st: c.aktuell ? (c.gross ? 1.35 : 1.15) : 0.85, w: c.gross ? 1.05 : 0.66, c });
  const licht = (x, y, z, nx, ny, nz) => {
    let l = 0;
    for (const q of lampen) {
      const dx = q.x - x, dy = q.y - y, dz = q.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 3.2 * q.w * q.w * 3) continue;
      const d = Math.sqrt(d2) + 1e-4, k = (dx * nx + dy * ny + dz * nz) / d; if (k < -0.25) continue;
      l += q.st * 2.9 * (0.18 + 0.82 * Math.max(0, k)) / (1 + d2 / (q.w * q.w * 0.22)) * stufe(3 * q.w, 1.2 * q.w, d);
    }
    const inn = stufe(0.03, 0.75, -z) * (y < huegel(x, 0) - 0.05 ? 1 : 0); return [l, 1 - 0.8 * inn];
  };
  const mErde = erdMaterial(uniforms.flacker, true), mTeil = erdMaterial(uniforms.flacker, false);

  // Schnittfläche
  {
    const st = p.breit ? 0.03 : 0.022, OBEN = 0.62, nx = Math.round(2 * W / st), ny = Math.round((p.breit ? 8.2 : 9.4) / st), n = (nx + 1) * (ny + 1);
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3), L = new Float32Array(n), A = new Float32Array(n), I = new Uint32Array(nx * ny * 6);
    let q = 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, q++) {
      const x = -W + i * st, top = H(x, 0), y0 = OBEN - j * st, y = Math.min(top, j === ny ? UNTEN : y0), tief = huegel(x, 0) - y;
      const rauh = fbm(x * 3.2, y * 3.2, 1, 3) * 0.1 + rausch(x * 11, y * 11, 4) * 0.022;
      const dk = B.dK(x, y) + rauh * 0.7, dg = B.dG(x, y) + rauh;
      const gew = (d, R, D) => { if (d >= 0) return 0; const u = Math.min(1, -d / R); return D * Math.pow(1 - (1 - u) * (1 - u), 0.62); };
      let z = -Math.max(gew(dk, 0.24, 1.0), gew(dg, 0.17, 0.66));
      const d = Math.min(dk, dg), wand = stufe(0, 0.3, -z);
      z += fbm(x * 2.1, y * 1.5, 9, 4) * 0.16 * (1 - wand * 0.4) + Math.abs(rausch(x * 1.3 + y * 0.7, y * 3.4, 2)) * 0.05 - 0.02;   // Spatenspuren
      z += stufe(0.13, 0, d) * stufe(-0.05, 0.02, d) * 0.045;                                    // Krümelrand um die Öffnung
      z *= Math.max(stufe(0, 0.07, top - y), stufe(0.05, -0.02, dg));
      P[q * 3] = x; P[q * 3 + 1] = y; P[q * 3 + 2] = z;
      const s1 = tief + fbm(x * 0.8, 3, 0, 3) * 0.34, s2 = tief + fbm(x * 0.5, 8, 0, 3) * 0.7;
      let f = misch(FARBEN.humus, FARBEN.lehm, stufe(0.22, 0.62, s1));
      f = misch(f, FARBEN.lehm2, stufe(0.9, 1.5, s2) * stufe(2.5, 1.7, s2) * 0.9);
      f = misch(f, FARBEN.ton, stufe(2.4, 2.75, s2) * stufe(4.2, 3.5, s2) * 0.85);
      f = misch(f, FARBEN.tief, stufe(3.8, 5.4, s2));
      f = misch(f, FARBEN.frisch, wand * 0.55);
      const fleck = 1 + fbm(x * 1.4, y * 2.6, 5, 3) * 0.45; C[q * 3] = f[0] * fleck; C[q * 3 + 1] = f[1] * fleck; C[q * 3 + 2] = f[2] * fleck;
      A[q] = Math.max(0.16, 1 - stufe(0.02, 0.7, -z) * 0.86) * (1 - 0.35 * stufe(0.35, 0, tief));
      const dunkler = 1 - 0.8 * stufe(4.6, 8.4, tief); C[q * 3] *= dunkler; C[q * 3 + 1] *= dunkler; C[q * 3 + 2] *= dunkler;
    }
    q = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I[q++] = a; I[q++] = b; I[q++] = a + 1; I[q++] = b; I[q++] = b + 1; I[q++] = a + 1; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals();
    const N = g.attributes.normal; if (lampen.length) for (let k = 0; k < n; k++) L[k] = licht(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], N.getX(k), N.getY(k), N.getZ(k))[0];
    g.setAttribute('aLicht', new T.BufferAttribute(L, 1)); g.setAttribute('aAo', new T.BufferAttribute(A, 1));
    const m = new T.Mesh(g, mErde); m.receiveShadow = m.castShadow = true; gruppe.add(m);
  }

  if (mund) { const k = new T.Mesh(new T.PlaneGeometry(0.62, 0.5), new T.MeshBasicMaterial({ color: '#1c1310' })); k.position.set(mundX, huegel(mundX, -0.72) - 0.3, -0.72); gruppe.add(k); }   // dunkler Rücken hinter dem Einschlupf

  // Wiese
  const TIEFE = 9, frischer = (x, z) => Math.max(stufe(0.015, 0.075, erdhuegel(x, z)), stufe(0.0, 0.05, trichter(x, z)));
  {
    const st = 0.045, nx = Math.round(2 * (W + 1.6) / st), nz = Math.round(TIEFE / st), n = (nx + 1) * (nz + 1);
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(nx * nz * 6), A = new Float32Array(n); let q = 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, q++) {
      const x = -W - 1.6 + i * st, z = -j * st, e = erdhuegel(x, z), fr = frischer(x, z);
      P[q * 3] = x; P[q * 3 + 2] = z; P[q * 3 + 1] = H(x, z) + fbm(x * 3, z * 3, 2, 3) * 0.04 + fr * (fbm(x * 8, z * 8, 6, 3) * 0.085) * (j ? 1 : 0);
      let f = misch(FARBEN.wiese, FARBEN.humus, stufe(-0.1, 0.5, fbm(x * 1.6, z * 1.6, 3)) * 0.7);
      f = misch(f, misch(FARBEN.frisch2, FARBEN.frisch, stufe(-0.3, 0.35, fbm(x * 6, z * 6, 1, 3)) * 0.7 + stufe(0, 0.4, e) * 0.3), fr);
      C[q * 3] = f[0]; C[q * 3 + 1] = f[1]; C[q * 3 + 2] = f[2]; A[q] = fr ? 0.7 + 0.3 * stufe(0.0, 0.25, e) : 0.62;
    }
    q = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; if (loch(P[a * 3] + st / 2, P[a * 3 + 2]) < 0.84) continue; I[q++] = a; I[q++] = a + 1; I[q++] = b; I[q++] = b; I[q++] = a + 1; I[q++] = b + 1; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aLicht', new T.BufferAttribute(new Float32Array(n), 1)); g.setAttribute('aAo', new T.BufferAttribute(A, 1)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals();
    g.setDrawRange(0, q); const m = new T.Mesh(g, mErde); m.receiveShadow = m.castShadow = true; gruppe.add(m);
  }

  // Halme (ein Zeichenaufruf)
  {
    const seg = 4, pos = [], idx = [];
    for (let i = 0; i < seg; i++) { const t = i / seg, b = 0.5 * (1 - t * 0.75); pos.push(-b, t, 0, b, t, 0); } pos.push(0, 1, 0);
    for (let i = 0; i < seg - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } idx.push(seg * 2 - 2, seg * 2 - 1, seg * 2);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const ziel = p.breit ? 24000 : 15000, ort = [], form = [], farb = []; let v = 0;
    const setz = (x, z, l, neig, f) => { ort.push(x, H(x, z) - 0.02, z, r() * 6.283); form.push(l, 0.016 + r() * 0.014, neig, r()); farb.push(...f); };
    while (ort.length / 4 < ziel && v++ < ziel * 5) {
      const z = -Math.pow(r(), 1.35) * (TIEFE - 1.4), x = (r() * 2 - 1) * (W + 0.4);
      if (frischer(x, z) > 0.06 || erdhuegel(x, z) > 0.012) continue;
      const bueschel = fbm(x * 1.9, z * 1.9, 8, 3); if (r() > 0.72 + bueschel * 1.4) continue;
      const l = (0.1 + r() * 0.13 + Math.max(0, bueschel) * 0.34) * (z > -0.35 ? 1.15 : 1);
      setz(x, z, l, 0.25 + r() * 0.55, misch(misch(FARBEN.halm, FARBEN.halm3, r() * 0.9), FARBEN.halm2, r() < 0.3 ? 0.9 : bueschel > 0.1 ? 0.45 : 0.1));
    }
    for (let k = 0; k < (p.breit ? 3000 : 1500); k++) { const x = (r() * 2 - 1) * W, d = Math.abs(x - mundX); if (d < 0.19) continue; ort.push(x, H(x, 0) - 0.03, 0.01 + r() * 0.03, (r() - 0.5) * 1.6); form.push((0.05 + r() * 0.2) * (0.7 + 0.9 * stufe(-0.2, 0.4, fbm(x * 2.3, 4))), 0.018 + r() * 0.012, 0.9 + r() * 0.9, r()); farb.push(...misch(FARBEN.halm3, FARBEN.halm2, r() * 0.8).map((v) => v * (0.6 + r() * 0.4))); }
    g.setAttribute('aOrt', new T.InstancedBufferAttribute(new Float32Array(ort), 4)); g.setAttribute('aForm', new T.InstancedBufferAttribute(new Float32Array(form), 4)); g.setAttribute('aFarbe', new T.InstancedBufferAttribute(new Float32Array(farb), 3)); g.instanceCount = ort.length / 4;
    const vs = `attribute vec4 aOrt; attribute vec4 aForm; attribute vec3 aFarbe; varying vec3 vF; uniform float uZeit; uniform float uWind;
      vec3 halm(vec3 p){ float t=p.y, c=cos(aOrt.w), s=sin(aOrt.w); float b=aForm.z*t*t; float wi=uWind*t*t*(sin(uZeit*2.1+aOrt.x*1.6+aOrt.z*.9)+.45*sin(uZeit*5.3+aForm.w*9.))*.22;
        vec3 q=vec3(p.x*aForm.y, t*(1.-.32*b), b*.62)*vec3(1.,aForm.x,aForm.x); q=vec3(q.x*c+q.z*s, q.y, -q.x*s+q.z*c); q.x+=wi*aForm.x; return q+aOrt.xyz; }`;
    const m = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
    m.onBeforeCompile = (s) => { s.uniforms.uZeit = uniforms.zeit; s.uniforms.uWind = uniforms.wind;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(aOrt.w)*.35,1.,.45+cos(aOrt.w)*.3));').replace('#include <begin_vertex>', 'vec3 transformed=halm(position); vF=aFarbe*mix(.32,1.25,position.y);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <color_fragment>', 'diffuseColor.rgb=vF;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); };
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; gruppe.add(mesh);
  }

  // Kleinteile: Steine, Wurzeln, Krümel, Blumen, Laternen, Einrichtung
  const s = new Sammler(), frei = (x, y, a) => B.d(x, y) > a;
  const br = [1, 2, 3, 4, 5].map((q) => brocken(q));
  for (let k = 0, v = 0; k < (p.breit ? 105 : 62) && v < 900; v++) {
    const x = (r() * 2 - 1) * W, y = -0.4 - Math.pow(r(), 0.8) * 6.6, g = (0.035 + Math.pow(r(), 3.2) * 0.25) * (y < -2 ? 1.15 : 0.8); if (!frei(x, y, g + 0.09)) continue; k++;
    s.dazu(br[k % 5], misch(misch(FARBEN.stein, FARBEN.stein2, r()), FARBEN.lehm, 0.45), { x, y, z: -g * 0.36, rx: r() * 3, ry: r() * 3, rz: r() * 0.8, sx: g * (1 + r() * 0.5), sy: g * (0.7 + r() * 0.3), sz: g * 0.72, rau: 0.35 });
  }
  const gross = B.kammern.find((c) => c.gross);
  for (let k = 0; k < (p.breit ? 40 : 24); k++) {
    let x = -W + 0.3 + r() * (2 * W - 0.6), y = H(x, 0) - 0.05; if (Math.abs(x - mundX) < 0.35) continue;
    const kraft = r() < 0.22 ? 1 : 0.32, n = kraft === 1 ? 9 : 5, pts = [new T.Vector3(x, y, -0.06)]; let a = (r() - 0.5) * 0.8;
    for (let i = 0; i < n; i++) { a += (r() - 0.5) * 0.9; a *= 0.85; x += Math.sin(a) * 0.3; y -= Math.cos(a) * (0.22 + r() * 0.13); if (gross && Math.hypot(x - gross.x, y - gross.y) < 1.15) break; if (!frei(x, y, 0.02) && r() < 0.6) break; pts.push(new T.Vector3(x, y, 0.015 + r() * 0.03)); }
    if (pts.length < 3) continue;
    s.dazu(schlauch(pts, Math.min(1, pts.length / 6) * 0.045 * kraft + 0.005, 0.004, 26), misch(FARBEN.wurzel, FARBEN.lehm, 0.3 + r() * 0.4), { rau: 0.5 });
    if (kraft === 1) for (let i = 2; i < pts.length - 1; i += 2) { const q = pts[i], si = r() < 0.5 ? -1 : 1, e = [q.clone(), new T.Vector3(q.x + si * 0.2, q.y - 0.12, 0.03), new T.Vector3(q.x + si * (0.34 + r() * 0.2), q.y - 0.36 - r() * 0.2, 0.0)]; if (e.every((o) => frei(o.x, o.y, 0.06))) s.dazu(schlauch(e, 0.014, 0.003, 14, 5), FARBEN.wurzel, { rau: 0.4 }); }
  }
  // Fund im unberührten Boden: ein Ammonit und ein Regenwurm
  {
    const fund = (x0, y0) => { for (let v = 0; v < 60; v++) { const x = x0 + (r() - 0.5) * 1.6, y = y0 + (r() - 0.5) * 1.2; if (frei(x, y, 0.42)) return [x, y]; } return null; };
    const a = fund(p.breit ? -5.6 : 0.9, p.breit ? -3.4 : -3.7);
    if (a) { const pts = []; for (let i = 0; i <= 60; i++) { const w = i * 0.29, q = 0.3 * Math.exp(-i * 0.034); pts.push(new T.Vector3(a[0] + Math.cos(w) * q, a[1] + Math.sin(w) * q, 0.0 + (1 - q / 0.3) * 0.03)); }
      const g = schlauch(pts, 0.085, 0.008, 150, 9), q = g.attributes.position; for (let i = 0; i <= 150; i++) for (let j = 0; j <= 9; j++) { const k = i * 10 + j; q.setZ(k, q.getZ(k) + (i % 3 === 0 ? -0.012 : 0.006)); } g.computeVertexNormals(); s.dazu(g, misch(FARBEN.creme, FARBEN.lehm2, 0.45), { rau: 0.4 }); }
    const b = fund(p.breit ? 6.4 : -1.4, p.breit ? -2.2 : -2.9); if (b) s.dazu(schlauch([[-0.2, 0.02], [-0.12, 0.08], [-0.02, 0.0], [0.08, 0.05], [0.19, -0.03]].map(([x, y], i) => new T.Vector3(b[0] + x, b[1] + y, i === 0 ? -0.04 : 0.04)), 0.02, 0.013, 40, 8), F('#a87a68'), { rau: 0.2 });
  }
  const kr = brocken(9, 1, false);
  for (const o of p.orte) if (o.art === 'geraucht') { const n = 46 + Math.min(9, o.anzahl) * 16; for (let k = 0; k < n; k++) { const a = r() * 6.283, q = 0.12 + Math.pow(r(), 0.7) * (0.5 + 0.035 * Math.min(9, o.anzahl)), x = o.wx + Math.cos(a) * q * 1.12, z = Math.min(-0.05, o.wz + Math.sin(a) * q * 0.85), g = 0.007 + Math.pow(r(), 5) * 0.045; s.dazu(kr, misch(FARBEN.frisch, FARBEN.frisch2, r()), { x, y: H(x, z) + g * 0.3 + 0.01, z, rx: r() * 3, ry: r() * 3, sx: g * (1 + r() * 0.5), sy: g * 0.8, sz: g, rau: 0.3 }); } }
  for (const c of B.alle) for (let k = 0; k < (c.gross ? 30 : 13); k++) { const x = c.x + (r() - 0.5) * c.rx * 1.9, g = 0.008 + Math.pow(r(), 3) * 0.026; s.dazu(kr, misch(FARBEN.frisch, FARBEN.lehm2, r()), { x, y: c.boden + g * 0.5 + 0.005, z: -0.08 - r() * 0.45, rx: r() * 3, s: g }); }
  // Blumen und Klee
  for (let k = 0, v = 0; k < (p.breit ? 46 : 26) && v < 600; v++) {
    const z = -0.12 - Math.pow(r(), 1.1) * 6, x = (r() * 2 - 1) * (W - 0.2); if (erdhuegel(x, z) > 0.004 || frischer(x, z) > 0.02 || Math.abs(x - mundX) < 0.5) continue; k++;
    const h = 0.2 + r() * 0.17, y = H(x, z), nei = (r() - 0.5) * 0.4, kx = x + Math.sin(nei) * -h, ky = y + h; s.dazu(stab, FARBEN.halm3, { x: (x + kx) / 2, y: y + h / 2, z, rz: nei, sx: 0.007, sz: 0.007, sy: h });
    if (k % 3) { for (let b = 0; b < 8; b++) { const a = b * 0.785; s.dazu(kugel, FARBEN.creme, { x: kx + Math.cos(a) * 0.034, y: ky + Math.sin(a) * 0.026, z: z + 0.012 + Math.sin(a) * -0.02, sx: 0.024, sy: 0.011, sz: 0.009, rz: a }); } s.dazu(kugel, FARBEN.stroh, { x: kx, y: ky, z: z + 0.02, s: 0.016 }); }
    else for (let b = 0; b < 9; b++) s.dazu(kugel, misch(FARBEN.blau, FARBEN.creme, r() * 0.4), { x: kx + (r() - 0.5) * 0.045, y: ky + (r() - 0.3) * 0.07, z: z + (r() - 0.5) * 0.04, s: 0.016 });
  }
  // Laternen
  const glut = [];
  for (const q of lampen) {
    const g = q.c.gross ? 1.5 : 1, decke = q.c.y + q.c.ry * 0.93; s.dazu(stab, FARBEN.dunkel, { x: q.x, y: (q.y + decke) / 2 + 0.03, z: q.z - 0.02, sx: 0.006, sz: 0.006, sy: Math.max(0.05, decke - q.y) });
    s.dazu(stab, FARBEN.holz2, { x: q.x, y: q.y + 0.055 * g, z: q.z, sx: 0.036 * g, sz: 0.036 * g, sy: 0.016 * g }); s.dazu(stab, FARBEN.holz2, { x: q.x, y: q.y - 0.05 * g, z: q.z, sx: 0.036 * g, sz: 0.036 * g, sy: 0.014 * g });
    s.dazu(kugel, FARBEN.glas, { x: q.x, y: q.y, z: q.z, sx: 0.034 * g, sy: 0.048 * g, sz: 0.034 * g, leucht: 2.4 * Math.min(1.2, q.st + 0.25) }); glut.push(q.x, q.y, q.z + 0.12, q.st * g);
    einrichten(s, q.c, zufall(q.c.lauf * 31 + 3));
  }
  gruppe.add(s.netz(mTeil, licht));
  if (glut.length) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'), v = k.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, 'rgba(255,205,135,.75)'); v.addColorStop(0.16, 'rgba(255,176,96,.3)'); v.addColorStop(0.5, 'rgba(255,150,70,.07)'); v.addColorStop(1, 'rgba(255,140,60,0)'); k.fillStyle = v; k.fillRect(0, 0, 128, 128);
    const tx = new T.CanvasTexture(c); for (let i = 0; i < glut.length; i += 4) { const sp = new T.Sprite(new T.SpriteMaterial({ map: tx, blending: T.AdditiveBlending, depthWrite: false, opacity: Math.min(1, 0.95 * glut[i + 3]) })); sp.position.set(glut[i], glut[i + 1], glut[i + 2]); sp.scale.setScalar(1.05 * glut[i + 3] ** 0.5); gruppe.add(sp); }
  }
  // wo Snoop sitzt
  const heute = p.orte[13], k13 = B.kammern.find((c) => c.gross);
  const sitz = k13 ? { x: k13.x + 0.05, y: k13.boden + 0.03, z: -0.34, s: p.breit ? 0.82 : 0.76, lampe: lampen[B.kammern.indexOf(k13)] }
    : heute.art === 'geraucht' ? (() => { const x = heute.wx + 1.29, z = heute.wz + 0.05; return { x, z, y: H(x, z) + 0.02, s: 1.36 }; })() : (() => { const x = heute.wx + 1.29, z = heute.wz + 0.05; return { x, z, y: H(x, z) + 0.02, s: 1.36 }; })();
  return { gruppe, H, sitz, bau: B, ms: performance.now() - t0 };
}

// ------------------------------------------------------------------ Vorratskammer (Kopfbild der Sorten)
export function baueVorrat(uniforms, anzahl) {
  const gruppe = new T.Group(), r = zufall(8), lampen = [[-0.74, 1.0], [0.52, 1.04]], s = new Sammler();
  const licht = (x, y, z, nx, ny, nz) => { let l = 0; for (const [a, b] of lampen) { const dx = a - x, dy = b - y, dz = 0.42 - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-4; l += 2.1 * (0.12 + 0.85 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d)) / (1 + d2 / 0.2) * stufe(2.6, 0.9, d); } return [l, 0.6]; };
  const nx = 260, ny = 130, P = [], C = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * 7.2, y = 2.5 - j / ny * 3.6, rand = Math.max(stufe(1.5, 2.35, Math.abs(x) + rausch(y * 3, 1) * 0.12) * 0.9, stufe(1.25, 1.75, y + rausch(x * 2, 5) * 0.14) * 0.9);
    P.push(x, y, fbm(x * 1.6, y * 1.6, 3, 4) * 0.22 + rausch(x * 8, y * 8, 1) * 0.03 + rand); const f = misch(misch(FARBEN.lehm, FARBEN.frisch, 0.3 + fbm(x, y * 2, 3) * 0.9).map((v) => v * 0.62), FARBEN.humus, Math.min(1, rand * 0.9 + stufe(0.95, 1.5, y))); C.push(...f); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const N = g.attributes.normal, n = N.count, L = new Float32Array(n);
  for (let k = 0; k < n; k++) L[k] = licht(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], N.getX(k), N.getY(k), N.getZ(k))[0]; g.setAttribute('aLicht', new T.BufferAttribute(L, 1)); g.setAttribute('aAo', new T.BufferAttribute(new Float32Array(n).fill(0.8), 1));
  const wand = new T.Mesh(g, erdMaterial(uniforms.flacker, true)); wand.receiveShadow = true; gruppe.add(wand);
  const profil = [[0, 0], [0.1, 0], [0.118, 0.02], [0.118, 0.2], [0.1, 0.235], [0.078, 0.25], [0.078, 0.275]].map((q) => new T.Vector2(...q)), glasG = new T.LatheGeometry(profil, 28);
  const glasM = new T.MeshStandardMaterial({ color: '#dfeef2', transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.1, depthWrite: false, side: T.DoubleSide });
  const br = [1, 2, 3].map((q) => brocken(q, 1)), glas = (x, y, i) => {
    const m = new T.Mesh(glasG, glasM); m.position.set(x, y, 0.42); gruppe.add(m); s.dazu(stab, misch(FARBEN.holz, FARBEN.creme, 0.35), { x, y: y + 0.285, z: 0.42, sx: 0.083, sz: 0.083, sy: 0.05 });
    const ton = [FARBEN.halm2, FARBEN.halm3, FARBEN.halm, misch(FARBEN.halm3, FARBEN.blau, 0.5)][i % 4], voll = 20 + ((i * 7) % 5) * 5; for (let k = 0; k < voll; k++) { const a = r() * 6.3, q = Math.sqrt(r()) * 0.075; s.dazu(br[k % 3], misch(ton, FARBEN.stroh, r() * 0.35), { x: x + Math.cos(a) * q, y: y + 0.035 + (k / voll) * 0.0056 * voll, z: 0.42 + Math.sin(a) * q, rx: r() * 3, ry: r() * 3, s: 0.032 + r() * 0.012, rau: 0.8 }); } };
  const brett = (x, y, b) => { s.dazu(kiste, FARBEN.holz, { x, y, z: 0.38, sx: b, sy: 0.055, sz: 0.36, rau: 0.5 }); for (const q of [-1, 1]) s.dazu(kiste, FARBEN.holz2, { x: x + q * (b / 2 - 0.12), y: y - 0.09, z: 0.3, sx: 0.05, sy: 0.14, sz: 0.2 }); };
  brett(0.22, 0.5, 1.62); brett(0.42, -0.06, 2.06); let i = 0; const oben = Math.floor(anzahl / 2);
  for (let k = 0; k < oben; k++) glas(-0.38 + k * 0.4, 0.53, i++); for (let k = 0; k < anzahl - oben; k++) glas(-0.38 + k * 0.4, -0.03, i++);
  for (const [a, b] of lampen) { s.dazu(stab, FARBEN.dunkel, { x: a, y: b + 0.55, z: 0.42, sx: 0.008, sz: 0.008, sy: 1 }); s.dazu(stab, FARBEN.holz2, { x: a, y: b + 0.075, z: 0.42, sx: 0.05, sz: 0.05, sy: 0.022 }); s.dazu(stab, FARBEN.holz2, { x: a, y: b - 0.07, z: 0.42, sx: 0.05, sz: 0.05, sy: 0.02 }); s.dazu(kugel, FARBEN.glas, { x: a, y: b, z: 0.42, sx: 0.046, sy: 0.066, sz: 0.046, leucht: 3 }); }
  gruppe.add(s.netz(erdMaterial(uniforms.flacker, false), licht)); return gruppe;
}
/** Kleine Scholle mit Gras als Standfläche (Snoop-Blatt). */
export function scholle(uniforms, b = 0.62) {
  const s = new Sammler(), r = zufall(b * 1000), g = brocken(4, 4), klinge = new T.ConeGeometry(0.012, 1, 4); s.dazu(g, FARBEN.lehm, { y: -0.13, sx: b, sy: 0.17, sz: b * 0.72, rau: 0.5 });
  for (let k = 0; k < 420; k++) { const a = r() * 6.3, q = Math.pow(r(), 0.45) * b * 0.9, h = 0.05 + r() * 0.1; if (q < b * 0.45 && r() < 0.5) continue; s.dazu(klinge, misch(FARBEN.halm3, FARBEN.halm2, r()), { x: Math.cos(a) * q, y: -0.03 + h / 2 - (q / b) ** 2 * 0.07, z: Math.sin(a) * q * 0.7, sy: h, rz: (r() - 0.5) * 0.9, rx: (r() - 0.5) * 0.9 }); }
  const m = s.netz(erdMaterial(uniforms.flacker, false), () => [0, 0.9]); m.castShadow = false; return m;
}
