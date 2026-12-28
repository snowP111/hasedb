/* HaseBau – Snoop in 3D. Der Körper ist aus weich verschmolzenen Formen modelliert, das Fell liegt in dünnen Schalen darüber.
 * Haltungen: offen · frei · geraucht · schlaf · feiert. Zubehör wie bisher (gleiche Schlüssel). */
import * as T from '../vendor/three/three.module.min.js';
import { fellTextur, stufe } from './rauschen.js';

const CREME = '#f0e2cf', SCHATTEN = '#9c7d66', INNEN = '#e2bfa6', NASE = '#e5483a', AUGE = '#1a100c';
// ------------------------------------------------------------------ Formen
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1; };
const kap = (x, y, z, a, b, r, r2 = r) => { const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) / (vx * vx + vy * vy + vz * vz))); return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t, z - a[2] - vz * t) - (r + (r2 - r) * t); };
const weich = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Liste [Form, Haarlänge, Weichheit] → Netz mit Haarlänge je Eckpunkt (Surface Nets). */
function forme(teile, min, max, st) {
  const f = (x, y, z) => { let d = 9; for (const t of teile) d = weich(d, t[0](x, y, z), t[2] ?? 0.07); return d; };
  const nx = Math.ceil((max[0] - min[0]) / st) + 1, ny = Math.ceil((max[1] - min[1]) / st) + 1, nz = Math.ceil((max[2] - min[2]) / st) + 1;
  const W = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) W[id(i, j, k)] = f(min[0] + i * st, min[1] + j * st, min[2] + k * st);
  const P = [], I = [], V = new Int32Array(nx * ny * nz).fill(-1);
  const ecken = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2]), kanten = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) kanten.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = ecken.map((e) => W[id(i + e[0], j + e[1], k + e[2])]); let neg = 0; for (const q of v) if (q < 0) neg++; if (!neg || neg === 8) continue;
    let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of kanten) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += ecken[a][0] + t * (ecken[b][0] - ecken[a][0]); y += ecken[a][1] + t * (ecken[b][1] - ecken[a][1]); z += ecken[a][2] + t * (ecken[b][2] - ecken[a][2]); n++; }
    V[id(i, j, k)] = P.length / 3; P.push(min[0] + (i + x / n) * st, min[1] + (j + y / n) * st, min[2] + (k + z / n) * st);
  }
  const vier = (a, b, c, d, um) => (um ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = W[id(i, j, k)] < 0;
    if (o !== W[id(i + 1, j, k)] < 0) vier(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !o);
    if (o !== W[id(i, j + 1, k)] < 0) vier(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !o);
    if (o !== W[id(i, j, k + 1)] < 0) vier(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !o);
  }
  const n = P.length / 3, N = new Float32Array(n * 3), L = new Float32Array(n), e = 0.004;
  for (let q = 0; q < n; q++) {
    const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, c) || 1; N[q * 3] = a / l; N[q * 3 + 1] = b / l; N[q * 3 + 2] = c / l;
    let s = 0, g = 0; for (const t of teile) { const w = Math.exp(-Math.max(0, t[0](x, y, z)) * 34); s += w * t[1]; g += w; } L[q] = s / (g || 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('aLang', new T.BufferAttribute(L, 1)); g.setIndex(I); return g;
}

// ------------------------------------------------------------------ Fell
const SCHALEN = 20; let fellTex;
function fellMaterial(licht, richtung) {
  if (!fellTex) { const { daten, N } = fellTextur(256, 52); fellTex = new T.DataTexture(daten, N, N, T.RGBAFormat); fellTex.wrapS = fellTex.wrapT = T.RepeatWrapping; fellTex.magFilter = fellTex.minFilter = T.LinearFilter; fellTex.needsUpdate = true; }
  const m = new T.MeshStandardMaterial({ color: CREME, roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFell: { value: fellTex }, uTief: { value: new T.Color(SCHATTEN) }, uRand: licht.rand, uRandF: licht.randF, uInnen: { value: new T.Color(INNEN) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLang; attribute float aSchale; attribute float aInnen; varying float vH; varying vec3 vO; varying vec3 vNO; varying float vInnen; varying float vLang;')
      .replace('#include <begin_vertex>', `vec3 strich=${richtung}; strich=normalize(strich-objectNormal*dot(strich,objectNormal)*.96);
        vH=aSchale; vO=position; vNO=objectNormal; vInnen=aInnen; vLang=aLang;
        vec3 transformed=position+(objectNormal*(aSchale-.12)+strich*aSchale*aSchale*1.15)*aLang;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uFell; uniform vec3 uTief,uRand,uInnen; uniform float uRandF; varying float vH; varying vec3 vO; varying vec3 vNO; varying float vInnen; varying float vLang;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw=pow(abs(normalize(vNO)),vec3(6.)); bw/=bw.x+bw.y+bw.z; const float SK=2.3;
        vec4 f=texture2D(uFell,vO.xy*SK)*bw.z+texture2D(uFell,vO.zy*SK+.31)*bw.x+texture2D(uFell,vO.xz*SK+.62)*bw.y;
        if(vH>.02 && f.r<vH*.8+.06) discard;
        vec3 ton=mix(diffuseColor.rgb,uInnen,vInnen); diffuseColor.rgb=mix(uTief*mix(vec3(1.),uInnen,vInnen*.7),ton,smoothstep(-.12,.72,vH+(1.-smoothstep(.006,.022,vLang))*.6))*(.9+.16*f.g);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nfloat saum=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),2.6); reflectedLight.directDiffuse+=uRand*uRandF*saum*(.25+.75*vH)*(.35+.65*clamp(vNO.y+.4,0.,1.));');
  };
  m.customProgramCacheKey = () => 'fell' + richtung;
  return m;
}
function pelz(geo, material) {
  const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k of ['position', 'normal', 'aLang']) g.setAttribute(k, geo.attributes[k]);
  g.setAttribute('aInnen', geo.attributes.aInnen || new T.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
  g.setAttribute('aSchale', new T.InstancedBufferAttribute(new Float32Array([...Array(SCHALEN).keys()].map((i) => i / (SCHALEN - 1))), 1)); g.instanceCount = SCHALEN;
  const m = new T.Mesh(g, material); m.frustumCulled = false; m.receiveShadow = true;
  const schatten = new T.Mesh(geo, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); schatten.castShadow = true;
  const gr = new T.Group(); gr.add(m, schatten); return gr;
}
/** Ohr: gebogener Löffel. bieg = Neigung nach außen/hinten entlang des Ohrs. */
function ohrGeo(seite, bieg, falt) {
  const nl = 26, nr = 22, P = [], N = [], L = [], In = [], I = [], len = 0.72; let y = 0, z = 0, x = 0; const st = len / nl;
  for (let i = 0; i <= nl; i++) {
    const t = i / nl, b = 0.104 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)), 0.5) * (0.88 + 0.12 * Math.sin(3.14 * t)) + 0.004, a = bieg * t * t * 1.3 + falt * stufe(0.45, 0.72, t), s = seite * (0.1 + 0.22 * t);
    if (i) { y += Math.cos(a) * Math.cos(s) * st; z += Math.sin(a) * st; x += Math.sin(s) * st; }
    for (let j = 0; j <= nr; j++) {
      const w = j / nr * 6.28318, cx = Math.cos(w), cz = Math.sin(w), vorn = cz > 0 ? 1 : 0, mulde = vorn * Math.pow(Math.max(0, cz), 0.8) * (1 - cx * cx * 0.9) * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94));
      const ox = cx * b, oz = cz * b * (vorn ? 0.36 : 0.46) - mulde * b * 0.62;
      P.push(x + ox, y - oz * Math.sin(a), z + oz * Math.cos(a)); N.push(0, 0, 0);
      const inn = stufe(0.22, 0.55, mulde) * stufe(0.99, 0.85, t); In.push(inn); L.push(0.026 * (1 - inn * 0.75) * (0.8 + 0.5 * stufe(0.15, 0, t)));
    }
  }
  for (let i = 0; i < nl; i++) for (let j = 0; j < nr; j++) { const a = i * (nr + 1) + j, b = a + nr + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aLang', new T.Float32BufferAttribute(L, 1)); g.setAttribute('aInnen', new T.Float32BufferAttribute(In, 1)); g.setIndex(I); g.computeVertexNormals();
  const M = g.attributes.normal; for (let i = 0; i <= nl; i++) { const a = i * (nr + 1), b = a + nr, v = [M.getX(a) + M.getX(b), M.getY(a) + M.getY(b), M.getZ(a) + M.getZ(b)], l = Math.hypot(...v) || 1; M.setXYZ(a, v[0] / l, v[1] / l, v[2] / l); M.setXYZ(b, v[0] / l, v[1] / l, v[2] / l); } return g;
}

const paar = (f) => [f(-1), f(1)];
const KOERPER = {
  sitzt: () => forme([
    [(x, y, z) => ell(x, y, z, [0, 0.27, -0.07], [0.29, 0.27, 0.29]), 0.06], [(x, y, z) => ell(x, y, z, [0, 0.45, 0.02], [0.205, 0.25, 0.195]), 0.066, 0.12],
    ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.205, 0.17, 0.03], [0.135, 0.165, 0.2]), 0.05, 0.06]), ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.175, 0.05, 0.225], [0.072, 0.048, 0.145]), 0.022, 0.03]),
    ...paar((s) => [(x, y, z) => kap(x, y, z, [s * 0.095, 0.4, 0.14], [s * 0.07, 0.085, 0.225], 0.062, 0.046), 0.028, 0.05]), ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.07, 0.055, 0.25], [0.05, 0.042, 0.07]), 0.018, 0.03]),
    [(x, y, z) => ell(x, y, z, [0.06, 0.2, -0.37], [0.11, 0.11, 0.1]), 0.09, 0.03],
  ], [-0.45, -0.05, -0.55], [0.45, 0.78, 0.45], 0.024),
  liegt: () => forme([
    [(x, y, z) => ell(x, y, z, [0.02, 0.21, -0.14], [0.31, 0.22, 0.36]), 0.062], [(x, y, z) => ell(x, y, z, [-0.02, 0.2, 0.12], [0.22, 0.18, 0.2]), 0.06, 0.12],
    ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.2, 0.14, -0.08], [0.15, 0.15, 0.21]), 0.052, 0.05]), ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.1, 0.045, 0.33], [0.055, 0.042, 0.1]), 0.02, 0.03]),
    [(x, y, z) => ell(x, y, z, [0.24, 0.17, -0.42], [0.11, 0.11, 0.1]), 0.09, 0.03],
  ], [-0.45, -0.06, -0.62], [0.45, 0.52, 0.5], 0.024),
  springt: () => forme([
    [(x, y, z) => ell(x, y, z, [0, 0.3, -0.05], [0.25, 0.27, 0.25]), 0.06], [(x, y, z) => ell(x, y, z, [0, 0.5, 0.0], [0.195, 0.24, 0.185]), 0.066, 0.12],
    ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.18, 0.15, 0.02], [0.115, 0.15, 0.15]), 0.05, 0.06]), ...paar((s) => [(x, y, z) => kap(x, y, z, [s * 0.2, 0.06, 0.04], [s * 0.27, -0.08, 0.16], 0.062, 0.05), 0.022, 0.05]),
    ...paar((s) => [(x, y, z) => kap(x, y, z, [s * 0.15, 0.55, 0.08], [s * 0.36, 0.74, 0.17], 0.062, 0.052), 0.028, 0.06]), [(x, y, z) => ell(x, y, z, [0.05, 0.2, -0.32], [0.1, 0.1, 0.09]), 0.09, 0.03],
  ], [-0.52, -0.22, -0.5], [0.52, 0.86, 0.36], 0.025),
};
const kopfGeo = () => ohneAugenfell(forme([
  [(x, y, z) => ell(x, y, z, [0, 0.17, 0.02], [0.232, 0.205, 0.212]), 0.036], [(x, y, z) => ell(x, y, z, [0, 0.27, 0.0], [0.165, 0.13, 0.17]), 0.034, 0.1],
  ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.125, 0.085, 0.09], [0.12, 0.105, 0.125]), 0.052, 0.08]), ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.043, 0.072, 0.212], [0.058, 0.05, 0.052]), 0.016, 0.035]),
  [(x, y, z) => ell(x, y, z, [0, 0.13, 0.195], [0.062, 0.06, 0.062]), 0.014, 0.05], [(x, y, z) => ell(x, y, z, [0, 0.02, 0.19], [0.05, 0.036, 0.05]), 0.018, 0.03],
  ...paar((s) => [(x, y, z) => ell(x, y, z, [s * 0.126, 0.178, 0.18], [0.045, 0.052, 0.022]), 0.006, 0.02]),
], [-0.36, -0.16, -0.32], [0.36, 0.48, 0.38], 0.02));
/** Rund um Augen, Nase und Mund liegt das Fell flach an. */
function ohneAugenfell(g) {
  const P = g.attributes.position, L = g.attributes.aLang;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let f = 1; for (const s of [-1, 1]) f = Math.min(f, stufe(0.045, 0.1, Math.hypot(x - s * 0.122, (y - 0.176) * 0.9, z - 0.205))); f = Math.min(f, stufe(0.03, 0.1, Math.hypot(x, y - 0.09, z - 0.27))); L.setX(i, 0.003 + (L.getX(i) - 0.003) * f); } return g;
}

const HALTUNG = { // kopf: [x,y,z,neigen,drehen,kippen], ohren: links/rechts [bieg,falt,neig,seit]
  offen: { koerper: 'sitzt', kopf: [0, 0.6, 0.06, -0.04, 0, 0.17], ohr: [[-0.25, 0, -0.08, 0.02], [0.1, 1.7, -0.05, 0.12]], auge: 1 },
  frei: { koerper: 'sitzt', kopf: [0, 0.61, 0.06, -0.08, 0, -0.04], ohr: [[-0.3, 0, -0.1, 0.05], [-0.36, 0, -0.1, 0.05]], auge: 'froh' },
  geraucht: { koerper: 'sitzt', kopf: [0, 0.57, 0.09, 0.1, 0, 0.07], ohr: [[-0.8, 0, -0.75, 0.24], [-0.6, 0, -0.8, 0.52]], auge: 0.88, lidz: 0.16 },
  schlaf: { koerper: 'liegt', kopf: [-0.05, 0.12, 0.27, 0.2, 0.12, 0.1], ohr: [[-0.55, 0, -1.55, 0.62], [-0.5, 0, -1.6, 0.35]], auge: 'zu' },
  feiert: { koerper: 'springt', kopf: [0, 0.66, 0.05, -0.16, 0, 0.06], ohr: [[-0.35, 0, -0.1, 0.38], [-0.35, 0, -0.1, 0.38]], auge: 'froh', hoch: 0.2 },
};

const kugel = new T.SphereGeometry(1, 24, 18), zyl = new T.CylinderGeometry(1, 1, 1, 32);
const matt = (f, r = 0.8) => new T.MeshStandardMaterial({ color: f, roughness: r });
function teil(g, m, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; return o; }
const bogen = (r, d, w) => new T.TorusGeometry(r, d, 8, 20, w);
/** Zubehör: gleiche Schlüssel wie bisher. ebene kopf bewegt sich mit dem Kopf. */
export const ZUBEHOER = {
  zylinder: ['kopf', (g) => { const s = matt('#33251d', 0.6), b = matt('#a9cde0', 0.7); g.add(teil(zyl, s, 0, 0.39, 0, 0.19, 0.018, 0.19), teil(zyl, s, 0, 0.51, 0, 0.118, 0.24, 0.118), teil(zyl, b, 0, 0.425, 0, 0.121, 0.045, 0.121)); g.rotation.z = -0.12; g.position.set(0.03, -0.02, 0.02); }],
  muetze: ['kopf', (g) => { const w = matt('#7f9fb0', 0.95), c = matt('#efe2cf', 1); const k = teil(new T.SphereGeometry(1, 40, 20, 0, 6.3, 0, 1.6), w, 0, 0.3, 0, 0.192, 0.2, 0.192); g.add(k, teil(bogen(0.178, 0.034, 6.3), c, 0, 0.305, 0, 1, 1, 1.1, 1.57)); for (let i = 0; i < 26; i++) { const a = i * 0.2417; g.add(teil(kugel, c, Math.cos(a) * 0.198, 0.305, Math.sin(a) * 0.198, 0.012, 0.036, 0.02, 0, -a)); } g.add(teil(kugel, c, 0, 0.52, 0, 0.058, 0.055, 0.058)); g.rotation.x = -0.1; g.position.set(0, 0.015, 0.02); }],
  krone: ['kopf', (g) => { const m = new T.MeshStandardMaterial({ color: '#d9ad62', roughness: 0.34, metalness: 0.55, side: T.DoubleSide }); g.add(teil(new T.CylinderGeometry(0.13, 0.12, 0.075, 40, 1, true), m, 0, 0.405, 0, 1, 1, 1)); for (let i = 0; i < 7; i++) { const a = i * 0.8976 + 0.2; g.add(teil(new T.ConeGeometry(0.05, 0.1, 4), m, Math.sin(a) * 0.127, 0.485, Math.cos(a) * 0.127, 1, 1, 0.35, 0, a), teil(kugel, matt('#a9cde0', 0.3), Math.sin(a) * 0.13, 0.545, Math.cos(a) * 0.13, 0.017, 0.017, 0.017)); } g.scale.setScalar(1.22); g.position.set(0, -0.085, 0.03); g.rotation.z = 0.08; }],
  brille: ['kopf', (g) => { const s = new T.MeshStandardMaterial({ color: '#17100d', roughness: 0.12, metalness: 0.2 }); for (const q of [-1, 1]) g.add(teil(kugel, s, q * 0.112, 0.19, 0.228, 0.079, 0.062, 0.018, -0.12, q * 0.38), teil(new T.CapsuleGeometry(0.009, 0.24, 4, 8), s, q * 0.215, 0.205, 0.1, 1, 1, 1, 1.57, 0, q * 0.12)); g.add(teil(new T.CapsuleGeometry(0.01, 0.06, 4, 8), s, 0, 0.205, 0.252, 1, 1, 1, 0, 0, 1.57)); }],
  schal: ['koerper', (g, y, z) => { const m = matt('#7f9fb0', 1), c = matt('#efe2cf', 1); g.add(teil(bogen(0.2, 0.062, 6.3), m, 0, y - 0.02, z, 1.08, 1.08, 1, 1.42), teil(new T.CapsuleGeometry(0.05, 0.2, 6, 12), m, 0.11, y - 0.17, z + 0.225, 1.1, 1, 0.55, -0.12, 0, 0.1)); for (let i = 0; i < 2; i++) g.add(teil(new T.CapsuleGeometry(0.0515, 0.012, 6, 12), c, 0.115 + i * 0.006, y - 0.22 - i * 0.055, z + 0.232 + i * 0.006, 1.12, 0.3, 0.57, -0.12, 0, 0.1)); }],
  fliege: ['koerper', (g, y, z) => { const m = matt('#33251d', 0.6); for (const q of [-1, 1]) g.add(teil(new T.ConeGeometry(0.062, 0.115, 20), m, q * 0.062, y - 0.03, z + 0.248, 1.15, 1.15, 0.6, 0, 0, q * 1.57)); g.add(teil(kugel, matt('#a9cde0', 0.6), 0, y - 0.03, z + 0.262, 0.026, 0.029, 0.022)); }],
};

const lager = {};
export class Snoop {
  constructor() {
    this.gruppe = new T.Group(); this.licht = { rand: { value: new T.Color('#a9cde0') }, randF: { value: 0.55 } };
    this.mK = fellMaterial(this.licht, 'vec3(position.x*.4,-1.,-.25)'); this.mH = fellMaterial(this.licht, '(position-vec3(0.,.1,.3))*vec3(1.,.9,1.)'); this.mO = fellMaterial(this.licht, 'vec3(0.,1.,-.1)');
    this.kopf = new T.Group(); this.gruppe.add(this.kopf);
    lager.kopf ||= kopfGeo(); this.kopf.add(pelz(lager.kopf, this.mH));
    const glanz = new T.MeshStandardMaterial({ color: AUGE, roughness: 0.06 }), weiss = new T.MeshBasicMaterial({ color: '#fff6e8' }), strich = new T.MeshStandardMaterial({ color: '#4a2f24', roughness: 0.7 });
    this.augen = [-1, 1].map((s) => {
      const a = new T.Group(); a.position.set(s * 0.122, 0.176, 0.196); a.rotation.set(-0.06, s * 0.5, 0);
      const offen = new T.Group(); offen.add(teil(kugel, glanz, 0, 0, 0, 0.05, 0.059, 0.036), teil(kugel, weiss, 0.017, 0.024, 0.0315, 0.0145, 0.0155, 0.006), teil(kugel, weiss, -0.015, -0.024, 0.031, 0.007, 0.007, 0.004));
      const lid = teil(new T.SphereGeometry(1, 28, 14, 0, 6.3, 0, 1.571), new T.MeshStandardMaterial({ color: '#dcc8b2', roughness: 0.9 }), 0, 0, 0, 1, 1, 1), hue = new T.Group(); hue.scale.set(0.054, 0.063, 0.041); hue.add(lid); offen.add(hue);
      const froh = teil(bogen(0.043, 0.0105, 3.1416), strich, 0, -0.016, 0.03, 1, 0.9, 1), zu = teil(bogen(0.043, 0.0095, 3.1416), strich, 0, 0.008, 0.032, 1, -0.62, 1); a.add(offen, froh, zu); this.kopf.add(a); return { a, offen, lid, froh, zu };
    });
    this.nase = teil(kugel, new T.MeshStandardMaterial({ color: NASE, roughness: 0.32 }), 0, 0.122, 0.266, 0.041, 0.031, 0.025); this.kopf.add(this.nase);
    for (const s of [-1, 1]) this.kopf.add(teil(bogen(0.031, 0.0068, 2.3), strich, s * 0.029, 0.073, 0.274, 1, 1, 1, -0.15, s * 0.25, Math.PI + 0.42));
    this.kopf.add(teil(new T.CapsuleGeometry(0.0045, 0.018, 4, 6), strich, 0, 0.092, 0.272, 1, 1, 1));
    const barthaar = new T.MeshBasicMaterial({ color: '#fff3e0', transparent: true, opacity: 0.5 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) this.kopf.add(teil(new T.CylinderGeometry(0.0006, 0.0018, 0.17, 4), barthaar, s * 0.155, 0.085 - i * 0.022, 0.235, 1, 1, 1, 0.1, 0, s * (-1.45 - i * 0.14)));
    this.ohren = [-1, 1].map((s) => { const o = new T.Group(); o.position.set(s * 0.085, 0.325, -0.02); this.kopf.add(o); return o; });
    this.setze('offen');
  }
  setze(h) {
    const d = HALTUNG[h]; this.haltung = h; this.d = d;
    if (this.koerper) this.gruppe.remove(this.koerper); lager[d.koerper] ||= KOERPER[d.koerper](); this.koerper = pelz(lager[d.koerper], this.mK); this.gruppe.add(this.koerper);
    const [x, y, z, a, b, c] = d.kopf; this.kopf.position.set(x, y, z); this.kopf.rotation.set(a, b, c);
    this.ohren.forEach((o, i) => { const s = i ? 1 : -1, [bieg, falt, neig, seit] = d.ohr[i]; o.clear(); o.add(pelz(ohrGeo(s, bieg, falt), this.mO)); o.rotation.set(neig, s * -0.12, -s * seit); });
    this.augen.forEach((e) => { const o = typeof d.auge === 'number'; e.offen.visible = o; e.froh.visible = d.auge === 'froh'; e.zu.visible = d.auge === 'zu'; if (o) this.lid(d.auge); });
    this.kopfRuhe = this.kopf.rotation.clone(); this.gruppe.children.forEach(() => {}); if (this.zeug) this.zubehoer(this.zeug); return this;
  }
  /** Lidöffnung 0 … 1 (blinzeln, müde) */
  lid(o) { for (const e of this.augen) { e.lid.rotation.x = 1.45 - 2.75 * o; e.lid.visible = o < 0.97; } this.augen.forEach((e, i) => { e.lid.parent.rotation.z = (i ? -1 : 1) * (this.d?.lidz || 0); }); }
  zubehoer(k) {
    this.zeug = k; if (this.zg) this.zg.parent?.remove(this.zg); this.zg = null; const z = ZUBEHOER[k]; if (!z) return this;
    this.zg = new T.Group(); const [, y, zz] = this.d.kopf;
    if (z[0] === 'kopf') { z[1](this.zg); this.kopf.add(this.zg); } else { z[1](this.zg, y - 0.005 + (this.d.koerper === 'liegt' ? 0.02 : 0), zz - 0.03); this.gruppe.add(this.zg); } return this;
  }
}
