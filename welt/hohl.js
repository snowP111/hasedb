/* HaseBau – eine einzige weiche Kontur aus allen Räumen und Gängen.
 * Abstandsfelder werden weich vereinigt, dann wird die Nulllinie nachgezogen. So gibt es an den Mündungen keine Kanten. */
const n = (v) => Math.round(v * 10) / 10;
const weich = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const strecke = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
/** Punkte auf einem Pfad aus M, C, Q und Z */
export function punkte(d, teile = 8) {
  const aus = [], z = d.match(/[MCQZ]|-?[\d.]+/g); let i = 0, x = 0, y = 0;
  while (i < z.length) { const b = z[i++], v = () => +z[i++];
    if (b === 'M') { x = v(); y = v(); aus.push([x, y]); }
    else if (b === 'C') { const [a, c, e, f, g, h] = [v(), v(), v(), v(), v(), v()]; for (let j = 1; j <= teile; j++) { const t = j / teile, u = 1 - t; aus.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * g, u * u * u * y + 3 * u * u * t * c + 3 * u * t * t * f + t * t * t * h]); } x = g; y = h; }
    else if (b === 'Q') { const [a, c, g, h] = [v(), v(), v(), v()]; for (let j = 1; j <= teile; j++) { const t = j / teile, u = 1 - t; aus.push([u * u * x + 2 * u * t * a + t * t * g, u * u * y + 2 * u * t * c + t * t * h]); } x = g; y = h; } }
  return aus;
}
const kasten = (p, r) => [Math.min(...p.map((q) => q[0])) - r, Math.min(...p.map((q) => q[1])) - r, Math.max(...p.map((q) => q[0])) + r, Math.max(...p.map((q) => q[1])) + r];
const fern = (k, x, y) => Math.max(k[0] - x, x - k[2], k[1] - y, y - k[3]);
/** raeume: Pfade · gaenge: { d, w } · bereich: [x0, y0, x1, y1] · liefert { d, abstand(x, y) } */
export function hohl(raeume, gaenge, bereich, schritt, rund) {
  const R = raeume.map((d) => { const p = punkte(d); return { p, k: kasten(p, 0) }; }), G = gaenge.map((g) => { const p = punkte(g.d); return { p, w: g.w / 2, k: kasten(p, g.w / 2) }; }), WEIT = 60;
  const abstand = (x, y) => {
    let a = WEIT, b = WEIT;
    for (const { p, k } of R) { if (fern(k, x, y) > a) continue; let d = Infinity, innen = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { d = Math.min(d, strecke(x, y, p[j][0], p[j][1], p[i][0], p[i][1])); if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) innen = !innen; } a = Math.min(a, innen ? -d : d); }
    for (const { p, w, k } of G) { if (fern(k, x, y) > b + rund) continue; let d = Infinity; for (let i = 1; i < p.length; i++) d = Math.min(d, strecke(x, y, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1])); b = weich(b, d - w, rund); }
    return weich(a, b, rund);
  };
  const [x0, y0, x1, y1] = bereich, S = Math.ceil((x1 - x0) / schritt), Z = Math.ceil((y1 - y0) / schritt), W = S + 1, f = new Float32Array(W * (Z + 1));
  for (let j = 0; j <= Z; j++) for (let i = 0; i <= S; i++) f[j * W + i] = i && j && i < S && j < Z ? abstand(x0 + i * schritt, y0 + j * schritt) : 1;
  // Marching Squares: jede Zellkante mit Vorzeichenwechsel ist ein Punkt, je Zelle werden sie verbunden
  const naechste = new Map(), ort = new Map();
  const pkt = (a, b) => { const s = Math.min(a, b) * 2 + (Math.abs(a - b) === 1 ? 0 : 1); if (!ort.has(s)) { const t = f[a] / (f[a] - f[b]), ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0; ort.set(s, [x0 + (ax + (bx - ax) * t) * schritt, y0 + (ay + (by - ay) * t) * schritt]); } return s; };
  for (let j = 0; j < Z; j++) for (let i = 0; i < S; i++) {
    const e = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i], rein = [], raus = [];
    for (let q = 0; q < 4; q++) { const a = e[q], b = e[(q + 1) % 4]; if (f[a] >= 0 && f[b] < 0) rein.push(pkt(a, b)); else if (f[a] < 0 && f[b] >= 0) raus.push(pkt(a, b)); }
    if (rein.length === 1) naechste.set(rein[0], raus[0]); else if (rein.length === 2) { naechste.set(rein[0], raus[0]); naechste.set(rein[1], raus[1]); }
  }
  let d = '';
  while (naechste.size) { const start = naechste.keys().next().value, k = []; let s = start; while (naechste.has(s)) { const w = naechste.get(s); naechste.delete(s); k.push(ort.get(s)); s = w; }
    if (k.length < 6) continue; const mitte = (a, b) => `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}`; d += 'M' + mitte(k[k.length - 1], k[0]); for (let i = 0; i < k.length; i++) d += `Q${n(k[i][0])} ${n(k[i][1])} ${mitte(k[i], k[(i + 1) % k.length])}`; d += 'Z'; }
  return { d, abstand };
}
