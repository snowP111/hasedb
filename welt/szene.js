/* HaseBau – setzt die Szene aus wenigen Ebenen zusammen (von hinten nach vorn):
 * himmel · innen (Räume hinter der Erde) · moebel · erde (mit ausgeschnittenen Kammern) · wiese · gras · vorn.
 * Jede Ebene ist ein fertiges SVG. Bewegt werden nur ganze Ebenen und wenige kleine Teile. */
import { punkt } from './plan.js';
import * as F from './formen.js';
const { zufall, kammer, schatten } = F, n = (v) => Math.round(v * 10) / 10, PI = Math.PI;
const svg = (m, inhalt, k = '') => `<svg class="ebene ${k}" viewBox="0 0 ${m.B} ${m.H}" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${inhalt}</svg>`;
const welle = (B, y, a, l, ph) => { let d = `M-40 ${n(y + a * Math.sin(ph))}`; const s = l / 2; for (let x = -40, k = 0; x < B + 40; x += s, k++) { const y1 = y + a * Math.sin(ph + (k + 1) * PI / 2 * 1.3), y0 = y + a * Math.sin(ph + k * PI / 2 * 1.3); d += `C${n(x + s * 0.4)} ${n(y0)} ${n(x + s * 0.6)} ${n(y1)} ${n(x + s)} ${n(y1)}`; } return d; };

export function baueSzene(p, { zeug = '', haltung, sorten = 9 } = {}) {
  const { m, orte, raeume, tuer } = p, { B, H, kante: K, breit } = m, r = zufall(5), g = breit ? 1.25 : 1;
  const frei = orte.filter((o) => o.art === 'frei');
  // ---------- Räume und Gänge
  const boden = (k) => k.y + k.h * 0.33;
  const hoehlen = [...raeume.map((k) => ({ ...k, gross: true })), ...frei.map((o) => ({ ...o.kammer, b: o.kammer.b * (o.heute ? 1.08 : 1), h: o.kammer.h * (o.heute ? 1.08 : 1), o }))];
  const R = Object.fromEntries(raeume.map((k) => [k.n, k])), gaenge = [], gang = (w, ...pts) => gaenge.push({ w, d: pts.length === 2 ? `M${pts.map((q) => q.map(n).join(' ')).join('L')}` : `M${n(pts[0][0])} ${n(pts[0][1])}Q${n(pts[1][0])} ${n(pts[1][1])} ${n(pts[2][0])} ${n(pts[2][1])}` });
  const reihe = [...raeume].filter((k) => k.n !== 'keller' || breit).sort((a, b) => a.x - b.x);
  for (let i = 1; i < reihe.length; i++) gang(26 * g, [reihe[i - 1].x, boden(reihe[i - 1]) - 9 * g], [reihe[i].x, boden(reihe[i]) - 9 * g]);
  const letzter = reihe[reihe.length - 1]; gang(27 * g, [tuer.x, K - 24], [tuer.x + 10 * g, p.reiheA], [letzter.x + letzter.b * 0.12, letzter.y]);
  if (!breit && R.keller) gang(24, [R.schlaf.x - 24, boden(R.schlaf) - 8], [-14, p.reiheB + 6], [R.keller.x - R.keller.b * 0.36, R.keller.y + 8]);
  for (const l of p.laeufe) {
    for (let i = 1; i < l.length; i++) { const a = orte[l[i - 1]].kammer, b = orte[l[i]].kammer; if (l[i] === 7) gang(20 * g, [a.x, a.y + 6], [a.x - 34 * g, (a.y + b.y) / 2], [b.x, b.y + 6]); else gang(19 * g, [a.x, a.y + 7 * g], [b.x, b.y + 7 * g]); }
    const mitte = orte[l.reduce((a, b) => (Math.abs(orte[b].kammer.x - R.stube.x) < Math.abs(orte[a].kammer.x - R.stube.x) ? b : a))], k = mitte.kammer; gang(18 * g, [k.x, k.y], [k.x, p.heimY + (mitte.i < 7 ? -1 : 1) * p.heimH * 0.26]);
    if (l[0] === 0) gang(19 * g, [orte[0].kammer.x, orte[0].kammer.y + 6], [tuer.x + 5, p.reiheA + 4]);
  }
  const strich = (extra, f, dy = 0, t = '') => gaenge.map((q) => `<path d="${q.d}" stroke-width="${n(q.w + extra)}"${dy ? ` transform="translate(0 ${n(dy)})"` : ''}/>`).join('').replace(/^/, `<g fill="none" stroke="${f}" stroke-linecap="round" ${t}>`) + '</g>';
  const loecher = (extra = 0) => hoehlen.map((k) => `<path d="${kammer(k.x, k.y, k.b + extra, k.h + extra)}"/>`).join('');

  // ---------- Himmel und Ferne: Abendlicht in den Farben des Icons
  const hz = orte[0].wiese.y - (breit ? 46 : 34), sx = breit ? 250 : 92;
  const wolke = (x, y, s, a) => `<g transform="translate(${x} ${n(y)}) scale(${s})" fill="#fdf6ea" opacity="${a}"><rect x="-34" y="-7" width="68" height="15" rx="7.500"/><circle cx="-10" cy="-8" r="12"/><circle cx="10" cy="-6" r="9"/></g>`;
  const himmel = svg(m, `<defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33231b"/><stop offset=".3" stop-color="#5f4434"/><stop offset=".62" stop-color="#b08364"/><stop offset=".88" stop-color="#ead0b2"/><stop offset="1" stop-color="#f6e4cb"/></linearGradient>
    <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcb592"/><stop offset="1" stop-color="#cfa582"/></linearGradient><linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c59b76"/><stop offset="1" stop-color="#b08a63"/></linearGradient></defs>
    <rect x="-60" y="-10" width="${B + 120}" height="${n(hz + 60)}" fill="url(#hi)"/>
    <circle cx="${sx}" cy="${n(hz - 12)}" r="${breit ? 130 : 96}" fill="url(#schein)"/><circle cx="${sx}" cy="${n(hz - 12)}" r="${breit ? 44 : 32}" fill="url(#creme)"/>
    ${breit ? wolke(560, hz - 34, 1.2, 0.34) + wolke(800, hz - 46, 0.9, 0.24) + wolke(110, hz - 40, 0.8, 0.2) : wolke(236, hz - 62, 0.95, 0.36) + wolke(330, hz - 96, 0.7, 0.2) + wolke(150, hz - 104, 0.6, 0.16)}
    <path d="M-60 ${n(hz + 60)}V${n(hz - 6)}C${n(B * 0.08)} ${n(hz - 26)} ${n(B * 0.2)} ${n(hz + 4)} ${n(B * 0.34)} ${n(hz - 8)}C${n(B * 0.5)} ${n(hz - 46)} ${n(B * 0.66)} ${n(hz - 40)} ${n(B * 0.78)} ${n(hz - 8)}C${n(B * 0.88)} ${n(hz - 24)} ${n(B)} ${n(hz - 26)} ${B + 60} ${n(hz - 4)}V${n(hz + 60)}Z" fill="url(#h1)"/>
    <path d="M-60 ${n(hz + 60)}V${n(hz + 6)}C${n(B * 0.1)} ${n(hz - 12)} ${n(B * 0.26)} ${n(hz + 12)} ${n(B * 0.44)} ${n(hz + 6)}C${n(B * 0.62)} ${n(hz - 22)} ${n(B * 0.84)} ${n(hz - 18)} ${B + 60} ${n(hz + 8)}V${n(hz + 60)}Z" fill="url(#h2)"/>`, 'e-himmel');

  // ---------- Innen: Rückwände und Böden, etwas größer als die Öffnungen, damit die Ebenen gegeneinander gleiten können
  const innen = svg(m, `<rect x="-60" y="${n(K - 30)}" width="${B + 120}" height="${n(H - K + 40)}" fill="#6b4b38"/>${strich(14, '#8a6147')}${strich(-4, '#b0805c', 5 * g)}
    ${hoehlen.map((k, i) => { const e = 18, w = `c${i}`; return `<clipPath id="${w}"><path d="${kammer(k.x, k.y, k.b + e, k.h + e)}"/></clipPath><g clip-path="url(#${w})"><path d="${kammer(k.x, k.y, k.b + e, k.h + e)}" fill="url(#${k.gross || k.o?.lauf ? 'licht' : 'licht2'})"/><ellipse cx="${n(k.x)}" cy="${n(boden(k) + k.h * 0.27)}" rx="${n(k.b * 0.68)}" ry="${n(k.h * 0.34)}" fill="url(#boden)"/></g>`; }).join('')}`, 'e-innen');
  const lampen = [];
  const moebel = svg(m, hoehlen.map((k) => { const o = k.y - k.h * 0.43, f = boden(k) + (k.gross ? 3 * g : 1);
    if (k.gross) { const s = Math.min(1.35, k.h / 105), lx = k.x + (k.n === 'stube' ? -k.b * 0.27 : k.n === 'schlaf' ? -k.b * 0.18 : k.n === 'keller' ? 0 : k.b * 0.2), ly = k.y - k.h * (k.n === 'keller' && !breit ? 0.33 : 0.25); lampen.push({ x: lx, y: ly + 7, r: Math.min(k.b, k.h) * 0.62 }); return F.raum(k, f, { serie: p.serie, sorten }) + F.lampe(lx, o, ly, s); }
    return F.ding(F.TAGESDING[(k.o.lauf - 1 + 70) % 7], k.x, f + 1.5, k.h / 42 * 1.02); }).join('')
    + (p.wo === 'stube' ? F.snoopIn(haltung || (orte[13].art === 'frei' ? 'frei' : 'geraucht'), zeug, R.stube.x + R.stube.b * 0.02, boden(R.stube) + R.stube.h * 0.09, R.stube.h * 0.72) : ''), 'e-moebel');

  // ---------- Erde: Schichten in ruhigen Stufen, Öffnungen ausgeschnitten, Licht auf der Kante, Schatten nach innen
  const farben = [['#8b6349', '#7a5540'], ['#74513d', '#654634'], ['#5f4231', '#523829'], ['#4b3426', '#3f2b20'], ['#392720', '#2c1e17']], tiefe = H - K, stufen = [0, 0.2, 0.44, 0.66, 0.84];
  const schichten = farben.map(([a, b], i) => { const y = K - (i ? 0 : 12) + tiefe * stufen[i]; return `<linearGradient id="e${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>${i ? `<path d="${welle(B, y - 7, 7 * g, 150 * g, i * 1.7)}V${H + 40}H-40Z" fill="#2c1e17" opacity=".13" filter="url(#w8)"/>` : ''}<path d="${welle(B, y, i ? 7 * g : 0, 150 * g, i * 1.7)}V${H + 40}H-40Z" fill="url(#e${i})"/>`; }).join('');
  const besetzt = (x, y, a) => hoehlen.some((k) => Math.abs(x - k.x) < k.b / 2 + a && Math.abs(y - k.y) < k.h / 2 + a);
  let funde = '';
  // In freien Plätzen der oberen Reihe wächst Gemüse aus der Wiese herunter, unten liegen Zwiebeln, Steine, ein Schneckenhaus
  orte.forEach((o) => { if (o.art === 'frei') return; const { x, y } = o.kammer, q = o.i;
    if (q < 7) { const s = 1.15 * g; funde += q % 3 === 1 ? `<g transform="translate(${n(x)} ${n(y - 9 * g)}) scale(${n(s)})"><path d="M-8-10c0-7 16-7 16 0 0 11-4 27-8 27s-8-16-8-27z" fill="url(#moehre)"/><path d="M-4-3h6M-1 4h5" stroke="#c27a4f" stroke-width="1.600" stroke-linecap="round"/></g>` : q % 3 === 0 ? F.wurzel(x, K - 4, (40 + r() * 16) * g, 4.500 * g, q % 2 ? 1 : -1) + F.wurzel(x + 13 * g, K - 4, 24 * g, 2.600 * g, 1) : `<g transform="translate(${n(x)} ${n(y - 6 * g)}) scale(${n(s)})"><path d="M0-15c2 5 11 7 11 15 0 7-5 10-11 10S-11 7-11 0c0-8 9-10 11-15z" fill="url(#creme)"/><path d="M-3-8c-4 4-5 11-2 16" stroke="#d2b496" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M-3 11q-1 4-3 6M1 11v7M4 10q1 4 3 6" stroke="#d2b496" stroke-width="1.500" fill="none" stroke-linecap="round"/></g>`; }
    else { const s = g * 1.05; funde += [
      () => F.stein(x - 5 * g, y + 4 * g, s, -6) + F.stein(x + 13 * g, y + 9 * g, s * 0.55, 8),
      () => `<g transform="translate(${n(x)} ${n(y + 2)}) scale(${n(s)})"><circle r="13" fill="url(#rose)"/><path d="M0 0c3-1 5 2 3 5s-8 3-9-2 4-10 10-8 8 8 6 12" fill="none" stroke="#a97a58" stroke-width="3" stroke-linecap="round"/></g>`,
      () => `<g transform="translate(${n(x)} ${n(y + 2)}) scale(${n(s)})"><path d="M-17 4C-12-8-5-6-1 1s9 7 15-5" fill="none" stroke="#d9a78b" stroke-width="7.500" stroke-linecap="round"/><circle cx="12.500" cy="-4.500" r="1.200" fill="#1a100c"/><circle cx="16" cy="-3" r="1.200" fill="#1a100c"/></g>`,
      () => F.stein(x + 4 * g, y + 2 * g, s * 0.9, 10) + F.stein(x - 13 * g, y + 8 * g, s * 0.5),
    ][q % 4](); } });
  for (let i = 0, v = 0; i < (breit ? 16 : 9) && v < 200; v++) { const x = 14 + r() * (B - 28), y = K + 34 * g + r() * (H - K - 60), s = (0.28 + r() * 0.4) * g; if (besetzt(x, y, 13 * g) || orte.some((o) => Math.hypot(x - o.kammer.x, y - o.kammer.y) < 32 * g)) continue; i++; funde += F.stein(x, y, s, r() * 20 - 10); }
  const ganz = `x="-60" y="${n(K - 40)}" width="${B + 120}" height="${n(H - K + 80)}"`;
  const erde = svg(m, `<defs><filter id="w8" filterUnits="userSpaceOnUse" ${ganz}><feGaussianBlur stdDeviation="${7 * g}"/></filter><filter id="w4" filterUnits="userSpaceOnUse" ${ganz}><feGaussianBlur stdDeviation="${3 * g}"/></filter>
    <mask id="zu" maskUnits="userSpaceOnUse" x="-60" y="${n(K - 40)}" width="${B + 120}" height="${n(H - K + 80)}"><rect x="-60" y="${n(K - 40)}" width="${B + 120}" height="${n(H - K + 80)}" fill="#fff"/><g fill="#000">${loecher()}</g>${strich(0, '#000')}</mask>
    <mask id="auf" maskUnits="userSpaceOnUse" x="-60" y="${n(K - 40)}" width="${B + 120}" height="${n(H - K + 80)}"><g fill="#fff">${loecher()}</g>${strich(0, '#fff')}</mask></defs>
    <g mask="url(#zu)">${schichten}${funde}<g filter="url(#w4)" opacity=".42"><rect ${ganz} fill="#d6a57d" mask="url(#auf)"/></g><rect x="-60" y="${n(K - 20)}" width="${B + 120}" height="${26 * g}" fill="#2c1e17" opacity=".4" filter="url(#w8)"/></g>
    <g mask="url(#auf)"><g filter="url(#w4)" transform="translate(0 ${2.5 * g})" opacity=".62"><rect ${ganz} fill="#3f2a1e" mask="url(#zu)"/></g></g>`, 'e-erde');

  // ---------- Wiese mit Hügeln und Tür
  const saum = (() => { const s = 15 * g; let d = `M-60 ${n(K + 4)}`; for (let x = -60, i = 0; x < B + 60; x += s, i++) d += `q${n(s / 2)} ${n((6 + (i * 7 % 5)) * g)} ${n(s)} 0`; return d; })();
  let wiese = `<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c2ad78"/><stop offset="1" stop-color="#a59360"/></linearGradient><linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3a16c"/><stop offset="1" stop-color="#85774b"/></linearGradient></defs>
    <path d="M-60 ${n(K)}V${n(hz + 12)}C${n(B * 0.12)} ${n(hz + 2)} ${n(B * 0.3)} ${n(hz + 16)} ${n(B * 0.5)} ${n(hz + 12)}S${n(B * 0.86)} ${n(hz)} ${B + 60} ${n(hz + 12)}V${n(K)}Z" fill="url(#g1)"/>
    <path d="${saum}V${n(hz + 56 * g)}C${n(B * 0.8)} ${n(hz + 40 * g)} ${n(B * 0.62)} ${n(hz + 58 * g)} ${n(B * 0.42)} ${n(hz + 50 * g)}S${n(B * 0.1)} ${n(hz + 38 * g)} -60 ${n(hz + 52 * g)}Z" fill="url(#g2)"/>`;
  wiese = wiese + [[breit ? 640 : 372, 14, 1.15], [breit ? 700 : 336, 16, 0.8], [breit ? 20 : 4, 15, 0.9]].map(([x, y, s]) => F.busch(x, hz + y, s * g)).join('');
  // Tür: ein kleiner Buckel mit rundem Eingang, aus dem Licht fällt
  const t = `<g transform="translate(${tuer.x} ${n(K + 2)}) scale(${breit ? 1.25 : 1})">${schatten(0, 1, 46, 10)}<path d="M-42 3C-40-44-24-60 0-60S40-44 42 3Q0 9-42 3Z" fill="url(#oliv)"/><path d="M-24 4v-22c0-15 9-26 24-26s24 11 24 26V4Z" fill="url(#dunkel)"/><path d="M-17 5v-22c0-11 6-19 17-19s17 8 17 19V5Z" fill="url(#licht)"/></g>`;
  const boxen = [];
  orte.forEach((o) => { if (o.art === 'geraucht') { wiese += F.huegel(o.wiese.x, o.wiese.y, o.wiese.g, o.anzahl, o.i < 9, o.i); boxen.push([o.wiese.x, o.wiese.y, 22 * o.wiese.g]); } });
  orte.forEach((o) => { if (o.art !== 'geraucht' && o.i % 4 === 1 && (o.i < 9 || p.wo !== 'wiese')) { wiese += F.busch(o.wiese.x + 8, o.wiese.y + 2, o.wiese.g * 0.95, o.i % 8 === 1); boxen.push([o.wiese.x + 8, o.wiese.y, 30 * o.wiese.g]); } });
  wiese += t;
  let gras = ''; const g0 = breit ? 34 : 15;
  for (let i = 0, v = 0; i < g0 && v < 900; v++) { const x = r() * B, y = hz + 24 * g + r() * (K - hz - 26 * g), s = (0.62 + 0.5 * (y - hz) / (K - hz)) * g; if (boxen.some(([a, b, c]) => Math.abs(x - a) < c + 5 && y > b - c * 1.6 && y < b + 24) || (Math.abs(x - tuer.x) < 46 * g && y > K - 62 * g) || (p.wo === 'wiese' && x > tuer.x - 100 * g && x < tuer.x - 26 * g && y > K - 40)) continue; i++; boxen.push([x, y - 4 * g, 11 * g]); gras += i % 3 === 0 ? F.blume(x, y, s, i % 8 ? '#fdf6ea' : '#e6c2ab') : F.bueschel(x, y, s, i % 2); }
  for (let x = 4; x < B; x += (breit ? 52 : 38) + r() * 16) if (Math.abs(x - tuer.x) > 30 * g) gras += F.bueschel(x, K + 3, 0.95 * g, 1);
  const sx0 = tuer.x - (breit ? 92 : 65), sh = breit ? 170 : Math.min(138, K - m.frei - 56);   // über Snoop bleibt Platz für „Heute rauchfrei“
  const vorn = p.wo === 'wiese' ? svg(m, F.snoopIn(haltung || 'offen', zeug, sx0, K, sh), 'e-vorn') : '';
  return { html: [himmel, innen, moebel, `<div class="ebene e-licht">${lampen.map((l, i) => `<i style="left:${(l.x / B * 100).toFixed(2)}%;top:${(l.y / H * 100).toFixed(2)}%;width:${(l.r * 2 / B * 100).toFixed(2)}%;animation-delay:-${(i * 1.37 % 5).toFixed(2)}s"></i>`).join('')}</div>`, erde, svg(m, wiese, 'e-wiese'), svg(m, gras, 'e-gras'), vorn].join(''), punkte: orte.map(punkt), kopf: p.wo === 'wiese' ? { x: sx0, y: K - sh } : null };
}

/** Kopfbilder der Werkzeug-Seiten: ein Ausschnitt derselben Welt, 390 breit. */
export function kopfbild(art, { zeug = '', sorten = 9, haltung = 'offen' } = {}) {
  const m = { B: 390, H: 210 }, G = (i, x, y, s, f) => F.glasIn(x, y, s, f, i);
  if (art === 'sorten') {
    const o = Math.floor(sorten / 2), brett = (x, y, b) => `<rect x="${x}" y="${y + 5}" width="${b}" height="9" rx="4.500" fill="#58402f" opacity=".45"/><rect x="${x}" y="${y}" width="${b}" height="9" rx="4.500" fill="url(#dunkel)"/>`;
    return svg(m, `<defs><radialGradient id="kw" cx=".42" cy=".5" r=".75"><stop offset="0" stop-color="#e2b083"/><stop offset=".45" stop-color="#b98a66"/><stop offset="1" stop-color="#5f4231"/></radialGradient></defs><rect width="390" height="230" fill="#4b3426"/><path d="${kammer(195, 158, 470, 268)}" fill="url(#kw)"/>
      ${F.lampe(66, 0, 62, 1.15)}<circle cx="66" cy="70" r="74" fill="url(#schein)"/>${F.lampe(236, 0, 58, 1.15)}<circle cx="236" cy="66" r="82" fill="url(#schein)"/>
      ${brett(150, 126, 172)}${Array.from({ length: Math.min(4, o) }, (_, i) => G(i, 174 + i * 41, 127, 1.12, 0.5 + (i % 3) * 0.16)).join('')}${brett(138, 182, 232)}${Array.from({ length: Math.min(5, sorten - o) }, (_, i) => G(i + 1, 162 + i * 45, 183, 1.12, 0.44 + (i * 2 % 5) * 0.12)).join('')}${F.snoopIn(haltung, zeug, 74, 236, 176)}`);
  }
  const hz = 96; return svg(m, `<defs><linearGradient id="ki" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3427"/><stop offset=".45" stop-color="#a2785a"/><stop offset="1" stop-color="#f3ddc2"/></linearGradient></defs><rect width="390" height="150" fill="url(#ki)"/><circle cx="292" cy="104" r="86" fill="url(#schein)"/><circle cx="292" cy="104" r="30" fill="url(#creme)"/><g fill="#fdf6ea" opacity=".3"><rect x="186" y="62" width="62" height="14" rx="7"/><circle cx="210" cy="62" r="11"/><circle cx="226" cy="64" r="8"/></g>
    <path d="M0 160V118C60 96 120 112 170 122S300 96 390 116V170Z" fill="#c59b76"/><path d="M0 230V138C80 122 180 148 250 142S350 132 390 140V230Z" fill="url(#oliv)"/>${F.huegel(176, 170, 1.05, 2, true, 4)}${F.huegel(238, 178, 1.2, 3, false, 7)}${F.huegel(318, 172, 1.05, 1, true, 9)}${F.bueschel(140, 184, 1.1)}${F.bueschel(208, 160, 0.8, 1)}${F.blume(282, 176, 1)}${F.bueschel(356, 182, 1.2, 1)}${F.blume(366, 160, 0.8, '#e6c2ab')}${F.snoopIn(haltung, zeug, 76, 236, 176)}`);
}
