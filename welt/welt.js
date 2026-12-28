/* HaseBau – die Welt als Ganzes: Kamera, Licht, Himmel, Bewegung nach Bedarf. */
import * as T from '../vendor/three/three.module.min.js';
import { plan } from './plan.js';
import { baueHang, baueVorrat, scholle } from './erde.js';
import { Snoop } from './snoop3d.js';
import { fbm, rausch, stufe, zufall } from './rauschen.js';

const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Himmel als Verlauf bis zum Horizont (Anteil h der Bildhöhe), mit Korn gegen Streifen und ein paar ersten Sternen. */
function himmel(h, r, seiten) {
  const B = Math.min(2048, Math.round(1024 * seiten)), N = 1024, c = document.createElement('canvas'); c.width = B; c.height = N; const k = c.getContext('2d'), v = k.createLinearGradient(0, 0, 0, N);
  [[0, '#1c1513'], [0.3, '#2d2524'], [0.55, '#4c4b50'], [0.76, '#7d909a'], [0.9, '#b4c1bf'], [1, '#e2cfae']].forEach(([p, f]) => v.addColorStop(Math.min(1, p * h), f)); k.fillStyle = v; k.fillRect(0, 0, B, N);
  for (let i = 0; i < 44 * Math.sqrt(seiten); i++) { k.fillStyle = `rgba(243,231,211,${0.15 + r() * 0.4})`; const y = Math.pow(r(), 1.4) * h * 0.52 * N; const g = 0.6 + r() * 0.8; k.beginPath(); k.arc(r() * B, y, g, 0, 6.3); k.fill(); }
  const d = k.getImageData(0, 0, B, N); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 3.4; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } k.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
export class Welt {
  constructor(canvas) {
    this.canvas = canvas; this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.22; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    this.s = new T.Scene(); this.s.fog = new T.Fog('#97a29f', 20, 40); this.kam = new T.PerspectiveCamera(34, 1, 1, 80);
    this.u = { zeit: { value: 0 }, wind: { value: 0 }, flacker: { value: 1 } };
    this.himmelslicht = new T.HemisphereLight('#a9c4d4', '#5a463a', 0.95); this.sonne = new T.DirectionalLight('#ffe6c8', 2.5);
    this.sonne.castShadow = true; this.sonne.shadow.mapSize.set(2048, 2048); this.sonne.shadow.bias = -0.0006; this.sonne.shadow.normalBias = 0.025; this.sonne.shadow.radius = 3;
    this.lampe = new T.PointLight('#ffb566', 0, 4, 1.6); this.s.add(this.himmelslicht, this.sonne, this.sonne.target, this.lampe);
    this.snoop = new Snoop(); this.s.add(this.snoop.gruppe); this.blick = 0; this.laeuft = false; this.bis = 0;
  }
  zeige(tage, zeug) {
    const b = this.canvas.clientWidth, h = this.canvas.clientHeight; this.breit = b / h > 1; this.p = plan(tage, this.breit); const p = this.p;
    if (this.hang) { this.s.remove(this.hang.gruppe); this.hang.gruppe.traverse((o) => { o.geometry?.dispose(); }); }
    this.hang = baueHang(p, this.u); this.s.add(this.hang.gruppe); if (!this.fern) this.ferne();
    const z = this.hang.sitz, art = p.orte[13].art; this.snoop.setze(art === 'frei' ? 'frei' : art === 'offen' ? 'offen' : 'geraucht').zubehoer(zeug);
    this.snoop.gruppe.position.set(z.x, z.y, z.z); this.snoop.gruppe.scale.setScalar(z.s); this.snoop.gruppe.rotation.y = p.wo === 'bau' ? -0.14 : art === 'geraucht' ? 0.3 : -0.12;
    if (z.lampe) { this.lampe.position.set(z.x - 0.5, z.y + 0.95, 0.32); this.lampe.intensity = 2.6; } else this.lampe.intensity = 0; this.snoop.licht.randF.value = z.lampe ? 0.16 : 0.6;
    
    // Bildausschnitt: Hügel brauchen Wiese, ein tiefer Bau braucht Erde
    const tief = p.orte.filter((o) => o.art === 'frei').length / 14; this.tief = p.wo === 'bau' ? Math.max(0.72, tief) : Math.min(0.55, tief * 0.9);
    this.groesse(); this.schatten(); return this;
  }
  ferne() {
    const g = this.fern = new T.Group(); this.kaemme = [];
    [['#3e4a45', '#7f8f8f', 0.42, 0.55], ['#64777a', '#a3b0ae', 0.62, 0.95], ['#8da0a5', '#c9c6b8', 0.95, 1.35]].forEach(([oben, unten, sockel, hub], i) => {
      const P = [], C = [], I = [], n = 700, W = 44, a = new T.Color(oben), b = new T.Color(unten);
      for (let k = 0; k <= n; k++) {
        const x = (k / n - 0.5) * W, wald = i < 2 ? (0.13 - i * 0.05) * (Math.abs(rausch(x * (5 + i * 4), i)) + 0.5 * Math.abs(rausch(x * (13 + i * 6), 4))) * stufe(-0.3, 0.3, fbm(x * 0.5, i + 3)) : 0;
        const y = sockel + fbm(x * 0.17 + i * 9 + 2, i * 4, 0, 3) * hub + wald; P.push(x, y, 0, x, y - 1.5, 0, x, -9, 0); C.push(a.r, a.g, a.b, b.r, b.g, b.b, b.r, b.g, b.b);
        if (k < n) for (const o of [0, 1]) { const q = k * 3 + o; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
      }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('color', new T.Float32BufferAttribute(C, 3)); q.setIndex(I);
      const m = new T.Mesh(q, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide })); m.position.z = -11 - i * 3; g.add(m); this.kaemme.push(m);
    });
    this.s.add(g);
  }
  groesse() {
    const b = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!b || !h) return; this.r.setPixelRatio(Math.min(devicePixelRatio, this.dpr || 2)); this.r.setSize(b, h, false);
    const k = this.kam, br = this.breit; k.aspect = b / h; k.fov = br ? 30 : 34;
    const W = br ? Math.min(15.2, Math.max(11.4, 7.6 * k.aspect)) : 5.75, d = W / 2 / (Math.tan(k.fov * Math.PI / 360) * k.aspect); this.neig = br ? 0.3 - 0.12 * this.tief : 0.46 - 0.24 * this.tief; this.d = d;
    this.hoehe = 2 * d * Math.tan(k.fov * Math.PI / 360); const kante = br ? 0.5 - 0.13 * this.tief : 0.505 - 0.17 * this.tief;   // wo die Grasnarbe im Bild liegt
    this.zielY = -(0.5 - kante) * this.hoehe / Math.cos(this.neig); this.kamera();
    // Ferne an den Horizont der Wiese setzen, egal wie steil die Kamera blickt
    let hz = -9; const v = new T.Vector3(); for (let z = -2; z > -8.9; z -= 0.2) { v.set(0, this.hang.H(0, z), z).project(k); hz = Math.max(hz, v.y); }
    for (const m of this.kaemme) { v.set(0, hz, 0.5).unproject(k).sub(k.position); const t = (m.position.z - k.position.z) / v.z; m.position.y = k.position.y + v.y * t - 0.35; }
    this.s.background?.dispose?.(); this.s.background = himmel((1 - hz) / 2, zufall(3), k.aspect);
    this.zeichne();
  }
  kamera() { const a = this.neig, y = this.blick; this.kam.position.set(Math.sin(y) * this.d, this.zielY + Math.sin(a) * this.d, Math.cos(y) * Math.cos(a) * this.d); this.kam.lookAt(0, this.zielY, 0); this.kam.updateMatrixWorld(); this.kam.updateProjectionMatrix(); this.s.fog.near = this.d + 5; this.s.fog.far = this.d + 17; }
  schatten() { const s = this.sonne, br = this.breit, q = br ? 9.5 : 5.6; s.position.set(-7, 9.5, 8); s.target.position.set(0, -2, -1); const c = s.shadow.camera; c.left = -q; c.right = q; c.top = br ? 7 : 6.5; c.bottom = br ? -6 : -6.5; c.near = 1; c.far = 30; c.updateProjectionMatrix(); this.r.shadowMap.needsUpdate = true; this.zeichne(); }
  zeichne() { this.r.render(this.s, this.kam); }
  /** Bildschirmpunkt eines Tages (für Antippen und Beschriftung) */
  punkt(o) { const v = o.art === 'frei' ? new T.Vector3(o.x, o.y, -0.2) : new T.Vector3(o.wx, this.hang.H(o.wx, o.wz) , o.wz); v.project(this.kam); return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight }; }
  /** Snoop-Blatt: mehrere Snoops auf Schollen. liste: [{ h, z, x, y, s, dreh }] in Bildschirmpunkten ab der Mitte unten */
  blatt(liste) {
    const c = this.canvas, H = c.clientHeight, B = c.clientWidth, k = new T.PerspectiveCamera(12, B / H, 1, 60), d = H / 100 / 2 / Math.tan(6 * Math.PI / 180); this.s.remove(this.snoop.gruppe); this.s.background = null; this.r.setClearColor(0, 0); this.s.fog = null;
    k.position.set(0, d * 0.13, d); k.lookAt(0, 0, 0); this.kam = k; this.sonne.position.set(-5, 7, 9); this.sonne.target.position.set(0, 0, 0); const q = this.sonne.shadow.camera; q.left = -4; q.right = 4; q.top = 5; q.bottom = -5; q.near = 1; q.far = 30; q.updateProjectionMatrix(); this.himmelslicht.intensity = 1.1;
    for (const e of liste) { const s = new Snoop(); s.setze(e.h).zubehoer(e.z); const g = new T.Group(); g.position.set((e.x - B / 2) / 100, (H / 2 - e.y) / 100, 0); g.scale.setScalar(e.s); s.gruppe.position.y = e.h === 'feiert' ? 0.2 : 0; s.gruppe.rotation.y = e.dreh || 0; s.licht.randF.value = 0.5; g.add(s.gruppe, scholle(this.u, e.h === 'schlaf' ? 0.72 : 0.6)); this.s.add(g); }
    this.r.setPixelRatio(this.dpr); this.r.setSize(B, H, false); this.r.shadowMap.needsUpdate = true; this.zeichne();
  }
  /** Vorratskammer als Standbild für den Kopf der Sorten */
  vorrat(anzahl, zeug) {
    const c = this.canvas, B = c.clientWidth, H = c.clientHeight; this.s.add(baueVorrat(this.u, anzahl)); this.s.background = new T.Color('#1a1310'); this.s.fog = null; const k = this.kam = new T.PerspectiveCamera(22, B / H, 0.5, 40); k.position.set(-0.05, 0.95, 5.6); k.lookAt(-0.05, 0.62, 0.3);
    const g = this.snoop.setze('offen').zubehoer(zeug).gruppe; g.position.set(-1.28, -0.42, 0.85); g.scale.setScalar(0.88); g.rotation.y = 0.3; this.snoop.licht.randF.value = 0.15; this.lampe.position.set(-0.7, 1.15, 1.5); this.lampe.intensity = 3.6; this.lampe.distance = 5; this.himmelslicht.intensity = 0.5; this.sonne.intensity = 0.55; this.sonne.position.set(-3, 5, 7); this.sonne.target.position.set(0, 0, 0);
    this.r.setPixelRatio(this.dpr); this.r.setSize(B, H, false); this.r.shadowMap.needsUpdate = true; this.zeichne();
  }
  // --- Leben: ab und zu blinzeln, ein Ohr zucken, eine Böe. Dazwischen steht das Bild und kostet nichts.
  leben() {
    clearTimeout(this.wecker); if (ruhig()) return;
    this.wecker = setTimeout(() => { if (!document.hidden) this.regung(); this.leben(); }, 4500 + Math.random() * 5000);
  }
  regung() { const t0 = performance.now(), ohr = this.snoop.ohren[Math.random() < 0.5 ? 0 : 1], ruhe = ohr.rotation.z, auf = this.snoop.d.auge;
    this.tick = (t) => { const s = (t - t0) / 1000; if (typeof auf === 'number') this.snoop.lid(auf * (1 - Math.max(0, 1 - Math.abs(s - 0.55) / 0.09))); const o = s > 1 && s < 1.5 ? Math.sin((s - 1) * 38) * 0.1 * (1.5 - s) * 2 : 0; ohr.rotation.z = ruhe + o; this.snoop.koerper.scale.set(1, 1 + Math.sin(s * 2.4) * 0.006 * Math.min(1, s, Math.max(0, 3 - s)), 1); }; this.bewege(3000); }
  hopp() { const g = this.snoop.gruppe, y0 = this.hang.sitz.y, s0 = this.hang.sitz.s, t0 = performance.now(); this.tick = (t) => { const s = Math.min(1, (t - t0) / 420), h = Math.sin(Math.PI * s); g.position.y = y0 + h * 0.34; const q = s < 0.12 || s > 0.9 ? 0.95 : 1 + h * 0.04; g.scale.set(s0 / Math.sqrt(q), s0 * q, s0 / Math.sqrt(q)); if (s === 1) { g.scale.setScalar(s0); this.tick = null; } }; this.bewege(700); }
  /** Ziehen: die Welt dreht sich ein wenig mit und federt beim Loslassen zurück. */
  ziehen(flaeche) {
    let x0 = null, b0 = 0, v = 0, zieht = false; const c = this.canvas;
    flaeche.addEventListener('pointerdown', (e) => { x0 = e.clientX; b0 = this.blick; zieht = false; });
    flaeche.addEventListener('pointermove', (e) => {
      if (x0 === null) return; if (!zieht) { if (Math.abs(e.clientX - x0) < 6) return; zieht = true; v = 0; this.feder = false; flaeche.setPointerCapture?.(e.pointerId); }   // erst ab 6 px, sonst ist es ein Tippen
      const d = (x0 - e.clientX) / c.clientWidth; this.blick = Math.max(-0.2, Math.min(0.2, b0 + 0.3 * Math.tanh(d * 1.2))); this.kamera(); if (!this.laeuft) this.zeichne(); this.beiBlick?.();
    });
    flaeche.addEventListener('click', (e) => { if (zieht) { e.stopPropagation(); zieht = false; } }, true);
    const los = () => { if (x0 === null) return; x0 = null; if (!zieht) return; if (ruhig()) { this.blick = 0; this.kamera(); this.zeichne(); this.beiBlick?.(); return; } let vor = performance.now(); this.feder = true; const f = (t) => { if (!this.feder) return; const n = Math.min(16, Math.max(1, Math.ceil((t - vor) / 16))), dt = Math.min(0.016, (t - vor) / 1000 / n); vor = t; for (let i = 0; i < n; i++) { v += (-120 * this.blick - 20 * v) * dt; this.blick += v * dt; }   // in Teilschritten: gleich schnell, auch wenn Bilder ausfallen
      if (Math.abs(this.blick) < 0.0006 && Math.abs(v) < 0.004) { this.blick = 0; this.feder = false; } this.kamera(); this.zeichne(); this.beiBlick?.(); if (this.feder) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    flaeche.addEventListener('pointerup', los); flaeche.addEventListener('pointercancel', los);
  }
  // --- Bewegung nur, wenn sich etwas bewegt
  bewege(ms) { if (ruhig() || document.hidden) return; this.bis = Math.max(this.bis, performance.now() + ms); if (this.laeuft) return; this.laeuft = true; let vor = performance.now(); const start = vor;
    const bild = (t) => { const dt = Math.min(0.05, (t - vor) / 1000); vor = t; if (t > this.bis || document.hidden) { this.laeuft = false; this.u.wind.value = 0; this.zeichne(); return; } this.u.zeit.value += dt; const rest = Math.min(1, (this.bis - t) / 900), an = Math.min(1, (t - start) / 900); this.u.wind.value = Math.min(rest, an); this.u.flacker.value = 1 + 0.05 * Math.sin(this.u.zeit.value * 11) * this.u.wind.value; this.tick?.(t); this.zeichne(); requestAnimationFrame(bild); }; requestAnimationFrame(bild); }
}
export { T, Snoop };
