/* HaseBau – Zufall, Rauschen und die im Code erzeugten Texturen (keine Bilddateien). */
export function zufall(s) {
  s >>>= 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256), gz = new Float32Array(256);
{
  const r = zufall(7), a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = a[i & 255];
  for (let i = 0; i < 256; i++) { const t = r() * 6.2832, u = r() * 2 - 1, q = Math.sqrt(1 - u * u); gx[i] = q * Math.cos(t); gy[i] = q * Math.sin(t); gz[i] = u; }
}
const w = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** Gradientenrauschen, etwa −1 … 1. */
export function rausch(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = w(x), v = w(y), t = w(z);
  const g = (i, j, k) => { const h = perm[perm[perm[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]; return gx[h] * (x - i) + gy[h] * (y - j) + gz[h] * (z - k); };
  const m = (a, b, f) => a + (b - a) * f;
  return 1.5 * m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), t);
}
export function fbm(x, y, z = 0, n = 4) { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * rausch(x, y, z); x = x * 2.03 + 17; y = y * 2.03 - 9; z = z * 2.03 + 5; a *= 0.5; } return s; }
export const stufe = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** Kachelbares Rauschen mit Periode p. */
function rauschP(x, y, p) {
  const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const u = w(x), v = w(y);
  const g = (i, j) => { const h = perm[perm[((X + i) % p + p) % p] + ((Y + j) % p + p) % p]; return gx[h] * (x - i) + gy[h] * (y - j); };
  return 1.6 * ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v);
}
/** Krümel: Abstand zum nächsten Zellpunkt, kachelbar. → [Höhe 0…1, Zufallswert der Zelle] */
function kruemel(x, y, p, dichte) {
  const X = Math.floor(x), Y = Math.floor(y); let best = 0, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const h = perm[perm[((X + i) % p + p) % p] + ((Y + j) % p + p) % p], h2 = perm[h + 31], h3 = perm[h2 + 57];
    if (h3 / 255 > dichte) continue;
    const dx = X + i + 0.2 + 0.6 * h / 255 - (x + X * 0), dy = Y + j + 0.2 + 0.6 * h2 / 255 - y, r = 0.22 + 0.4 * h3 / 255 / dichte;
    const d = 1 - (dx * dx + dy * dy) / (r * r);
    if (d > best) { best = d; id = h2 / 255; }
  }
  return [Math.sqrt(best), id];
}
/** Erdtextur: R Helligkeit, G/B Neigung (Normalen), A Rauheit. */
export function erdTextur(N = 512) {
  const H = new Float32Array(N * N), C = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N;
    const grob = rauschP(x * 6, y * 6, 6) * 0.6 + rauschP(x * 14, y * 14, 14) * 0.4;
    const fein = rauschP(x * 40, y * 40, 40) * 0.5 + rauschP(x * 96, y * 96, 96) * 0.5;
    const [k1, c1] = kruemel(x * 18, y * 18, 18, 0.34), [k2, c2] = kruemel(x * 46, y * 46, 46, 0.6);
    H[j * N + i] = grob * 0.5 + fein * 0.34 + k1 * 0.5 + k2 * 0.26;
    C[j * N + i] = 0.5 + grob * 0.16 + fein * 0.17 + (k1 > 0.02 ? (c1 - 0.35) * 0.28 : 0) + (k2 > 0.02 ? (c2 - 0.45) * 0.24 : -0.05);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const q = j * N + i, l = H[j * N + (i + N - 1) % N], r = H[j * N + (i + 1) % N], o = H[((j + N - 1) % N) * N + i], u = H[((j + 1) % N) * N + i];
    const b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    D[q * 4] = b(C[q]); D[q * 4 + 1] = b(0.5 + (l - r) * 0.9); D[q * 4 + 2] = b(0.5 + (o - u) * 0.9); D[q * 4 + 3] = b(0.72 + H[q] * 0.2);
  }
  return { daten: D, N };
}
/** Felltextur: Punkte mit Spitzenhöhe; je weiter außen die Schale, desto dünner das Haar. */
export function fellTextur(N = 256, zellen = 52) {
  const D = new Uint8Array(N * N * 4), r = zufall(11), px = [], g = N / zellen;
  for (let j = 0; j < zellen; j++) for (let i = 0; i < zellen; i++) px.push([(i + 0.15 + r() * 0.7) * g, (j + 0.15 + r() * 0.7) * g, 0.45 + r() * 0.55, r()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const I = Math.floor(x / g), J = Math.floor(y / g); let best = 0, id = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const p = px[((J + j + zellen) % zellen) * zellen + (I + i + zellen) % zellen];
      let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy);
      const v = p[2] * (1 - Math.hypot(dx, dy) / (g * 0.92)); if (v > best) { best = v; id = p[3]; }
    }
    const q = (y * N + x) * 4; D[q] = best * 255; D[q + 1] = id * 255; D[q + 3] = 255;
  }
  return { daten: D, N };
}
