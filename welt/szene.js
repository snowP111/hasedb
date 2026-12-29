/* HaseBau – setzt die Szene aus wenigen Ebenen zusammen (von hinten nach vorn):
 * himmel · innen (Wände hinter der Erde) · moebel · licht · erde (mit einer weichen Öffnung) · wiese · gras · vorn.
 * Jede Ebene ist ein fertiges SVG. Bewegt werden nur ganze Ebenen und wenige kleine Teile. */
import * as F from './formen.js?v=23';
import { hohl } from './hohl.js?v=23';
const { zufall, kammer, schatten } = F, n = (v) => Math.round(v * 10) / 10, PI = Math.PI;
const svg = (m, inhalt, k = '') => `<svg class="ebene ${k}" viewBox="0 0 ${m.B} ${m.H}" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${inhalt}</svg>`;
const welle = (B, y, a, l, ph) => { let d = `M-40 ${n(y + a * Math.sin(ph))}`; const s = l / 2; for (let x = -40, k = 0; x < B + 40; x += s, k++) { const y1 = y + a * Math.sin(ph + (k + 1) * PI / 2 * 1.3), y0 = y + a * Math.sin(ph + k * PI / 2 * 1.3); d += `C${n(x + s * 0.4)} ${n(y0)} ${n(x + s * 0.6)} ${n(y1)} ${n(x + s)} ${n(y1)}`; } return d; };

export function baueSzene(p, { zeug = '', haltung, sorten = 9 } = {}) {
  const { m, orte, raeume, tuer } = p, { B, H, kante: K, breit } = m, r = zufall(5), g = breit ? 1.25 : 1;
  const frei = orte.filter((o) => o.art === 'frei');
  // ---------- Räume und Gänge: eine gemeinsame, weich verschmolzene Öffnung
  const boden = (k) => k.y + k.h * 0.33, R = Object.fromEntries(raeume.map((k) => [k.n, k])), gaenge = [];
  const hoehlen = [...raeume.map((k) => ({ ...k, gross: true })), ...frei.map((o) => ({ ...o.kammer, o }))];
  const gang = (w, a, b, c) => { const [mx, my] = b && c ? b : [(a[0] + (c || b)[0]) / 2, (a[1] + (c || b)[1]) / 2], e = c || b; gaenge.push({ w: w * g, d: `M${n(a[0])} ${n(a[1])}Q${n(mx)} ${n(my)} ${n(e[0])} ${n(e[1])}` }); };
  const heim = raeume.filter((k) => breit || k.n !== 'keller').sort((a, b) => a.x - b.x), letzter = heim[heim.length - 1];
  for (let i = 1; i < heim.length; i++) gang(24, [heim[i - 1].x, boden(heim[i - 1]) - 7 * g], [heim[i].x, boden(heim[i]) - 7 * g]);
  gang(26, [tuer.x, K - 24], [tuer.x + 8 * g, p.reiheA], [letzter.x + letzter.b * 0.1, letzter.y]);
  if (!breit) gang(25, [R.stube.x - 6, R.stube.y + R.stube.h * 0.3], [R.stube.x + 22, p.reiheB], [R.keller.x, R.keller.y]);
  for (const l of p.laeufe) {
    const K0 = orte[l[0]].kammer, off = 7 * g;
    for (let i = 1; i < l.length; i++) { const a = orte[l[i - 1]].kammer, b = orte[l[i]].kammer; gang(17, [a.x, a.y + off], [b.x, b.y + off]); }
    if (K0.reihe === 0 && l[0] === 0) { gang(17, [K0.x, K0.y + off], [tuer.x + 4 * g, p.reiheA + off]); continue; }
    if (K0.reihe === 2) { const nah = orte[l.reduce((a, b) => (Math.abs(orte[b].kammer.x - R.keller.x) < Math.abs(orte[a].kammer.x - R.keller.x) ? b : a))].kammer; gang(17, [nah.x, nah.y + off], [R.keller.x, nah.y + off]); continue; }
    let best = null; for (const i of l) for (const k of heim) { const c = orte[i].kammer, d = Math.abs(c.x - k.x); if (!best || d < best.d) best = { d, c, k }; }   // kürzester Weg ins Haus
    gang(17, [best.c.x, best.c.y], [best.k.x + (best.c.x - best.k.x) * 0.5, best.k.y]);
  }
  const o1 = hohl(hoehlen.map((k) => kammer(k.x, k.y, k.b, k.h)), gaenge, [-40, K - 48, B + 40, H + 20], breit ? 5 : 3.5, 20 * g), ganz = `x="-60" y="${n(K - 40)}" width="${B + 120}" height="${n(H - K + 80)}"`;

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

  // ---------- Innen: eine durchgehende Wand, das Licht der Räume läuft weich in die Gänge aus
  const oval = (id, k, ...st) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${n(k.x)} ${n(k.y + k.dy)}) scale(${n(k.rx)} ${n(k.ry)})">${st.map(([o, f, a]) => `<stop offset="${o}" stop-color="${f}" stop-opacity="${a}"/>`).join('')}</radialGradient><rect x="${n(k.x - k.rx)}" y="${n(k.y + k.dy - k.ry)}" width="${n(k.rx * 2)}" height="${n(k.ry * 2)}" fill="url(#${id})"/>`;
  const innen = svg(m, `<defs><filter id="wi" filterUnits="userSpaceOnUse" ${ganz}><feGaussianBlur stdDeviation="${4 * g}"/></filter></defs><rect ${ganz} fill="#97694a"/><g fill="none" stroke="#b98a64" stroke-linecap="round" filter="url(#wi)">${gaenge.map((q) => `<path d="${q.d}" stroke-width="${n(q.w * 0.6)}" transform="translate(0 ${n(3 * g)})"/>`).join('')}</g>
    ${hoehlen.map((k, i) => oval(`licht-${i}`, { x: k.x, y: k.y, dy: -k.h * 0.06, rx: k.b * 0.74, ry: k.h * 0.82 }, [0, '#fbdcae', 1], [0.34, '#e0ae80', 1], [0.66, '#c5926a', 0.94], [1, '#b98a64', 0]) + oval(`flur-${i}`, { x: k.x, y: boden(k), dy: k.h * 0.13, rx: k.b * 0.6, ry: k.h * 0.17 }, [0, '#dcae83', 1], [0.6, '#c99a70', 0.95], [1, '#b98a64', 0])).join('')}`, 'e-innen');
  const lampen = [];
  const moebel = svg(m, hoehlen.map((k) => { const f = boden(k) + (k.gross ? 3 * g : 1);
    if (!k.gross) return F.ding(F.TAGESDING[(k.o.lauf - 1 + 70) % 7], k.x, f + 1.500, k.h / 42);
    const s = Math.min(1.300, k.h / 118), haengt = k.n === 'stube' || k.n === 'keller', lx = k.x + (k.n === 'stube' ? -k.b * 0.26 : 0), ly = k.y - k.h * (k.n === 'keller' ? 0.32 : 0.24);
    lampen.push({ x: lx, y: haengt ? ly + 7 : k.y - k.h * 0.16, r: Math.min(k.b, k.h) * (haengt ? 0.62 : 0.5) });
    return `<g class="moebel" data-raum="${k.n}" style="transform-origin:${n(k.x)}px ${n(f)}px">${haengt ? F.lampe(lx, k.y - k.h * 0.43, ly, s * (k.n === 'keller' && !breit ? 0.8 : 1)) : ''}${F.raum(k, f, { serie: p.serie, sorten })}${k.n === 'stube' && p.wo === 'stube' ? F.snoopIn(haltung || (orte[13].art === 'frei' ? 'frei' : 'geraucht'), zeug, k.x - k.b * 0.015, boden(k) + k.h * 0.09, Math.min(k.h * 0.7, k.b * 0.78)) : ''}</g>`; }).join(''), 'e-moebel');

  // ---------- Erde: weiche Schichten. Die freie Fläche darf leer bleiben, nur wenige Steine und Rüben, unregelmäßig verteilt
  const farben = [['#8b6349', '#7a5540'], ['#74513d', '#654634'], ['#5f4231', '#523829'], ['#4b3426', '#3f2b20'], ['#392720', '#2c1e17']], tiefe = H - K, stufen = [0, 0.2, 0.44, 0.66, 0.84];
  const schichten = farben.map(([a, b], i) => { const y = K - (i ? 0 : 12) + tiefe * stufen[i]; return `<linearGradient id="e${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>${i ? `<path d="${welle(B, y - 7, 7 * g, 150 * g, i * 1.700)}V${H + 40}H-40Z" fill="#2c1e17" opacity=".13" filter="url(#w8)"/>` : ''}<path d="${welle(B, y, i ? 7 * g : 0, 150 * g, i * 1.700)}V${H + 40}H-40Z" fill="url(#e${i})"/>`; }).join('');
  const funde = [];
  const lege = (max, luft, liste, bild) => { let z = 0; for (const [fx, y, ...w] of liste) { const x = fx * B; if (z >= max || o1.abstand(x, y) < luft * g) continue; z++; funde.push(bild(x, y, ...w)); } };
  lege(breit ? 3 : 2, 17, breit ? [[0.2, K + 34, 1], [0.27, K + 32, 0], [0.61, K + 35, 1], [0.44, K + 34, 1]] : [[0.155, K + 32, 1], [0.545, K + 34, 1], [0.66, K + 31, 0], [0.36, K + 33, 0]], (x, y, art) => (art ? F.moehre : F.ruebe)(x, y, 1.100 * g));
  const tief = (q) => K + (m.unten - K) * q;
  lege(breit ? 4 : 3, 9, breit ? [[0.985, tief(0.38), 0.7, 6], [0.262, tief(0.3), 0.5, -8], [0.71, tief(0.95), 0.8, 8], [0.055, tief(0.97), 0.6, -5], [0.4, tief(1.03), 0.5, 4]] : [[0.93, tief(0.71), 0.62, 8], [0.075, tief(0.93), 0.75, -6], [0.8, tief(0.965), 0.46, 5], [0.3, tief(0.735), 0.5, -4], [0.045, tief(0.27), 0.45, 6]], (x, y, s, w) => F.stein(x, y, s * g, w));
  const erde = svg(m, `<defs><filter id="w8" filterUnits="userSpaceOnUse" ${ganz}><feGaussianBlur stdDeviation="${7 * g}"/></filter><filter id="w4" filterUnits="userSpaceOnUse" ${ganz}><feGaussianBlur stdDeviation="${3.200 * g}"/></filter>
    <clipPath id="zu"><path clip-rule="evenodd" d="M-60 ${n(K - 40)}H${B + 60}V${H + 40}H-60Z${o1.d}"/></clipPath><clipPath id="auf"><path d="${o1.d}"/></clipPath><path id="rand" d="${o1.d}" fill="none"/></defs>
    <g clip-path="url(#zu)">${schichten}<g class="funde">${funde.join('')}</g><use href="#rand" stroke="#d6a57d" stroke-width="${8 * g}" opacity=".42" filter="url(#w4)"/><rect x="-60" y="${n(K - 20)}" width="${B + 120}" height="${26 * g}" fill="#2c1e17" opacity=".4" filter="url(#w8)"/></g>
    <g clip-path="url(#auf)"><use href="#rand" stroke="#3f2a1e" stroke-width="${13 * g}" opacity=".55" filter="url(#w4)" transform="translate(0 ${2 * g})"/></g>`, 'e-erde');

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
  return { html: [himmel, innen, moebel, `<div class="ebene e-licht">${lampen.map((l, i) => `<i data-raum="${raeume[i].n}" style="left:${(l.x / B * 100).toFixed(2)}%;top:${(l.y / H * 100).toFixed(2)}%;width:${(l.r * 2 / B * 100).toFixed(2)}%;animation-delay:-${(i * 1.370 % 5).toFixed(2)}s"></i>`).join('')}</div>`, erde, svg(m, wiese, 'e-wiese'), svg(m, gras, 'e-gras'), vorn].join(''), kopf: p.wo === 'wiese' ? { x: sx0, y: K - sh } : null };
}

/** Kopfbilder der Seiten: Ausschnitte derselben Welt. Die Mitte ist 390 breit, der Hintergrund läuft nach beiden Seiten weiter.
 *  art: sorten · smoke · profil · login. dx rückt den Inhalt nach rechts (Platz für den Zurück-Knopf).
 *  Ohne haltung bleibt Snoops Platz frei (dann steht dort eine lebendige Figur). */
export function kopfbild(art, { zeug = '', sorten = 9, haltung = '', dx = 0 } = {}) {
  const m = { B: 390, H: 210 }, brett = (x, y, b) => `<rect x="${x}" y="${y + 5}" width="${b}" height="9" rx="4.500" fill="#58402f" opacity=".45"/><rect x="${x}" y="${y}" width="${b}" height="9" rx="4.500" fill="url(#dunkel)"/>`;
  const figur = haltung ? F.snoopIn(haltung, zeug, 74 + dx, 236, 176) : '';
  if (art === 'sorten' || art === 'profil') {
    const wand = `<defs><radialGradient id="k-${art}" cx=".5" cy=".46" r=".6"><stop offset="0" stop-color="#e2b083"/><stop offset=".5" stop-color="#b98a66"/><stop offset="1" stop-color="#6b4b38"/></radialGradient></defs><rect x="-1400" y="-60" width="3200" height="300" fill="#4b3426"/><path d="${kammer(195, 158, 560, 290)}" fill="url(#k-${art})"/>`;
    if (art === 'profil') return svg(m, `${wand}${F.lampe(70, -60, 66, 1.150)}<circle cx="70" cy="74" r="82" fill="url(#schein)"/>${F.garderobe(286, 92, 1.150)}${F.ding('topf', 352, 184, 1.500)}${F.ding('buecher', 232, 184, 1.500)}${figur}`, 'bild');
    const o = Math.min(4, Math.floor(sorten / 2)), u = Math.min(5, sorten - o), reihe = (z, x, y, w, v) => Array.from({ length: z }, (_, i) => F.glasIn(x + i * w, y, 1.120, 0.44 + ((i * 2 + v) % 5) * 0.12, i + v)).join('');
    return svg(m, `${wand}${F.lampe(66, -60, 62, 1.150)}<circle cx="66" cy="70" r="74" fill="url(#schein)"/>${F.lampe(228, -60, 52, 1.150)}<circle cx="228" cy="60" r="82" fill="url(#schein)"/><g transform="translate(${dx} 0)">${brett(150, 126, 172)}${reihe(o, 174, 127, 41, 0)}${brett(138, 182, 232)}${reihe(u, 162, 183, 45, 1)}</g>${figur}`, 'bild');
  }
  const wolke = (x, y, s, a) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fdf6ea" opacity="${a}"><rect x="-34" y="-7" width="68" height="15" rx="7.500"/><circle cx="-10" cy="-8" r="12"/><circle cx="10" cy="-6" r="9"/></g>`;
  return svg(m, `<defs><linearGradient id="k-${art}" gradientUnits="userSpaceOnUse" x1="0" y1="${art === 'login' ? -190 : -50}" x2="0" y2="150"><stop offset="0" stop-color="#33231b"/><stop offset=".55" stop-color="#8f6950"/><stop offset="1" stop-color="#f3ddc2"/></linearGradient></defs><rect x="-1400" y="-700" width="3200" height="860" fill="url(#k-${art})"/>
    <circle cx="292" cy="104" r="86" fill="url(#schein)"/><circle cx="292" cy="104" r="30" fill="url(#creme)"/>${wolke(217, 68, 0.900, 0.3)}${wolke(-190, 40, 1.100, 0.2)}${wolke(560, 52, 1, 0.24)}
    <path d="M-1400 160V112C-900 70-500 128-190 112S60 96 170 122 300 96 390 116 760 72 1000 112 1500 90 1800 110V170Z" fill="#c59b76"/><path d="M-1400 230V140C-900 120-300 152 0 138S180 148 250 142 340 132 390 140 900 128 1800 142V230Z" fill="url(#oliv)"/>
    ${F.busch(-120, 158, 1.200, 1)}${F.busch(520, 160, 1.300)}${F.busch(-420, 170, 1.300)}${F.busch(790, 172, 1.100, 1)}${art === 'login' ? F.blume(196, 178, 1.100) + F.bueschel(250, 186, 1.300) + F.busch(322, 172, 1) : F.huegel(176, 170, 1.050, 2, true, 4) + F.huegel(238, 178, 1.200, 3, false, 7) + F.huegel(318, 172, 1.050, 1, true, 9)}
    ${F.bueschel(140, 184, 1.100)}${F.bueschel(208, 160, 0.800, 1)}${F.blume(282, 176, 1)}${F.bueschel(356, 182, 1.200, 1)}${F.blume(366, 160, 0.800, '#e6c2ab')}${F.bueschel(-60, 186, 1.200, 1)}${F.blume(-200, 180, 1)}${F.blume(450, 184, 1.100)}${F.bueschel(640, 186, 1.200)}${figur}`, 'bild');
}
