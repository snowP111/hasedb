// Purrpose – Häuser, Fenster, Himmel, Türme und Dachboden (Entwurf A, entwurf/a-daecher.js). Nur Zeichnung: Jede Funktion bekommt fertige Zustände und gibt SVG zurück.
// Kennungen heißen §…, erst einmal() aus figur.js macht sie eindeutig.
import { n, wurf, licht, dunkel, zeichen, glas, WAND, DACH } from './formen.js?v=41';
import { katerKopf } from './figur.js?v=41';

/** Dach über einer Wand von x bis x + b, Unterkante y */
export function dach(art, x, b, y, f, h = 56, strich = 8) {
  const u = 9, p = (...z) => z.map(n).join(' ');
  if (art === 0) return `<path d="M${p(x - u, y)}Q${p(x - u - 2, y - 6, x - u + 4, y - 11)}L${p(x + b / 2 - 7, y - h)}Q${p(x + b / 2, y - h - 7, x + b / 2 + 7, y - h)}L${p(x + b + u - 4, y - 11)}Q${p(x + b + u + 2, y - 6, x + b + u, y)}Z" fill="${f}"/>`;
  if (art === 1) return `<path d="M${p(x - u, y)}C${p(x - 2, y - h * 0.9, x + b * 0.2, y - h, x + b * 0.3, y - h)}H${n(x + b * 0.7)}C${p(x + b * 0.8, y - h, x + b + 2, y - h * 0.9, x + b + u, y)}Z" fill="${f}"/>`;
  if (art === 2) return `<path d="M${p(x - u, y)}V${n(y - 8)}Q${p(x - u, y - 14, x, y - 14)}C${p(x + b * 0.1, y - h * 1.15, x + b * 0.9, y - h * 1.15, x + b, y - 14)}Q${p(x + b + u, y - 14, x + b + u, y - 8)}V${n(y)}Z" fill="${f}"/>`;
  return `<path d="M${p(x - 4, y)}V${n(y - h * 0.36)}H${n(x + b * 0.2)}V${n(y - h * 0.7)}H${n(x + b * 0.38)}V${n(y - h)}H${n(x + b * 0.62)}V${n(y - h * 0.7)}H${n(x + b * 0.8)}V${n(y - h * 0.36)}H${n(x + b + 4)}V${n(y)}Z" fill="${f}" stroke="${f}" stroke-width="${strich}" stroke-linejoin="round"/>`;
}

/** Was ein Fenster zeigt: wert undefined = offen, grenze null oder 0 = kein „höchstens“ */
export const zustand = (wert, grenze) => (wert === undefined || wert === null ? 'offen' : wert === 0 ? 'frei' : !grenze ? 'zu' : wert <= grenze ? 'drin' : 'drueber');

/** Ein Fenster b × h in einem der fünf Zustände. o: { k = Nummer im Bild, zeichen = groß mit Zeichen der Art, zahl = darüber steht eine Zahl, mehr = Zahl auf dem Querbalken } */
export function fenster(art, z, b, h, o = {}) {
  const i = `§${o.k ?? 0}`, r = Math.min(b, h) * 0.32, rahmen = '#1c1a52', [hell, tief] = licht(art), offen = z === 'frei' || z === 'drin';
  const bogen = `M0 ${n(h - 4)}V${n(r * 1.3)}Q0 0 ${n(b / 2)} 0Q${n(b)} 0 ${n(b)} ${n(r * 1.3)}V${n(h - 4)}Q${n(b)} ${n(h)} ${n(b - 4)} ${n(h)}H4Q0 ${n(h)} 0 ${n(h - 4)}Z`;
  const bild = (f, mal = 0.62) => { if (!o.zeichen) return ''; const g = Math.min(b * mal, h * 0.6); return `<svg x="${n((b - g) / 2)}" y="${n(h * 0.97 - g)}" width="${n(g)}" height="${n(g)}" viewBox="0 0 48 48">${zeichen(art, f)}</svg>`; };
  // Vorhang von beiden Seiten: auf = wie viel vom Fenster oben offen bleibt (0 = ganz zu). Die Falten laufen nach unten zusammen
  const bahn = (bis, f) => `<path d="M0 0H${n(b * bis)}C${n(b * (bis - 0.03))} ${n(h * 0.5)} ${n(b * (bis - 0.06))} ${n(h * 0.72)} ${n(b * (bis - 0.09))} ${n(h)}H0ZM${n(b)} 0H${n(b * (1 - bis))}C${n(b * (1.03 - bis))} ${n(h * 0.5)} ${n(b * (1.06 - bis))} ${n(h * 0.72)} ${n(b * (1.09 - bis))} ${n(h)}H${n(b)}Z" fill="${f}"/>`;
  const falten = `<path d="M0 0H${n(b * 0.5)}C${n(b * 0.46)} ${n(h * 0.5)} ${n(b * 0.3)} ${n(h * 0.7)} ${n(b * 0.16)} ${n(h)}H0ZM${n(b)} 0H${n(b * 0.5)}C${n(b * 0.54)} ${n(h * 0.5)} ${n(b * 0.7)} ${n(h * 0.7)} ${n(b * 0.84)} ${n(h)}H${n(b)}Z" fill="#6a3f86"/>`, warm = ['#ffb48f', '#ffd9b8', '#fff1d6'];
  const balken = () => { const d = Math.max(4, h * 0.13), y = h * (o.zeichen ? 0.3 : o.zahl ? 0.2 : 0.44); return `<rect x="-2" y="${n(y)}" width="${n(b + 4)}" height="${n(d)}" fill="#fff1d6"/>${o.zeichen && o.mehr ? `<g transform="translate(${n(b / 2)} ${n(y + d / 2)})"><rect x="-21" y="-14" width="42" height="28" rx="14" fill="#fff1d6"/><text y="6.5" text-anchor="middle" font-size="19" font-weight="700" fill="#4a2a63">+${o.mehr}</text></g>` : ''}`; };
  const innen = offen ? `<rect width="${n(b)}" height="${n(h)}" fill="url(#${i}l)"/><path d="M${n(b / 2)} 0V${n(h)}M0 ${n(h * 0.4)}H${n(b)}" stroke="#fff" stroke-opacity=".5" stroke-width="${n(Math.max(1.6, b * 0.035))}"/>${bild(dunkel(art), z === 'drin' ? 0.5 : 0.62)}${z === 'drin' ? bahn(0.3, '#8d4f86') + bahn(0.17, '#6a3f86') : ''}`
    : z === 'zu' || z === 'drueber' ? `<rect width="${n(b)}" height="${n(h)}" fill="#8d4f86"/>${falten}${bild(warm, z === 'drueber' ? 0.54 : 0.62)}${z === 'drueber' ? balken() : ''}`
      : `<rect width="${n(b)}" height="${n(h)}" fill="#5a52b4"/><path d="M${n(b / 2)} 0V${n(h)}" stroke="${rahmen}" stroke-width="${n(Math.max(1.4, b * 0.03))}"/>${b >= 24 ? `<path d="${(o.zeichen ? [0.24, 0.37, 0.5, 0.63, 0.76, 0.89] : [0.34, 0.56, 0.78]).map((k) => `M${n(b * 0.1)} ${n(h * k)}H${n(b * 0.42)}M${n(b * 0.58)} ${n(h * k)}H${n(b * 0.9)}`).join('')}" stroke="#7a72d6" stroke-width="${o.zeichen ? 5 : 2.4}" stroke-linecap="round"/>` : ''}`;
  return `<defs><clipPath id="${i}c"><path d="${bogen}"/></clipPath>${offen ? `<linearGradient id="${i}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hell}"/><stop offset="1" stop-color="${tief}"/></linearGradient>` : ''}</defs><path d="${bogen}" fill="none" stroke="${rahmen}" stroke-width="${n(Math.max(3, b * 0.1))}" stroke-linejoin="round"/><g clip-path="url(#${i}c)">${innen}</g>`;
}
export const schein = (x, y, r, art) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${licht(art)[1]}" opacity=".16"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.72)}" fill="${licht(art)[1]}" opacity=".14"/>`;
const hell = (z) => z === 'frei' || z === 'drin';

/** Himmel, Mond und ferne Stadt. lichter = Art je freiem Tag, für jeden brennt dort ein Licht. o: { mond: [x, y, r], unten, frei, ohne: [x0, y0, x1, y1] = dort kein Licht, weil Text darauf steht } */
export function himmel(W, H, lichter, o = {}) {
  const w = wurf(4), u = H - (o.unten ?? 300), sterne = Array.from({ length: Math.round(W / 26) }, () => `<circle cx="${(w() * W).toFixed(0)}" cy="${(w() * u * 0.62).toFixed(0)}" r="${(1 + w() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.35 + w() * 0.5).toFixed(2)}"/>`).join('');
  const plaetze = [], turm = (x, b, h, f) => {
    for (let y = u - h + 22; y < u - (o.frei ?? 90); y += 19) for (let k = x + 9; k < x + b - 10; k += 15) plaetze.push([k, y]);
    return `<path d="M${n(x)} ${H}V${n(u - h + 10)}${w() < 0.5 ? `L${n(x + b / 2)} ${n(u - h - 16)}L${n(x + b)} ${n(u - h + 10)}` : `Q${n(x)} ${n(u - h)} ${n(x + 10)} ${n(u - h)}H${n(x + b - 10)}Q${n(x + b)} ${n(u - h)} ${n(x + b)} ${n(u - h + 10)}`}V${H}Z" fill="${f}" stroke="${f}" stroke-width="6" stroke-linejoin="round"/>`;
  };
  let hinten = '', vorn = '';
  for (let x = -20; x < W + 20; x += 52) { const m = Math.abs(x + 26 - W / 2) / Math.min(W / 2, 420); hinten += turm(x, 46, 130 + Math.min(1, m) * 120 + w() * 50, '#3d3685'); }
  for (let x = -34; x < W + 20; x += 66) vorn += turm(x, 62, 90 + w() * 84, '#322d74');
  const z = wurf(9), [x0, y0, x1, y1] = o.ohne || [0, 0, -99, -99], misch = plaetze.filter(([x, y]) => x + 7 < x0 || x > x1 || y + 10 < y0 || y > y1).map((p) => [z(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const an = lichter.slice(0, misch.length).map((a, k) => `<rect x="${n(misch[k][0])}" y="${n(misch[k][1])}" width="7" height="10" rx="2.5" fill="${licht(a)[1]}"/>`).join('');
  const [mx, my, mr] = o.mond || [0, 0, 0], krater = (dx, dy, r) => `<circle cx="${n(mx + dx * mr)}" cy="${n(my + dy * mr)}" r="${n(r * mr)}"/>`;
  return `<svg class="bild" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="§h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16164a"/><stop offset=".45" stop-color="#3a2f80"/><stop offset=".72" stop-color="#8a4f98"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#§h)"/>${sterne}${mr ? `<circle cx="${n(mx)}" cy="${n(my)}" r="${n(mr * 1.24)}" fill="#ffd76a" opacity=".13"/><circle cx="${n(mx)}" cy="${n(my)}" r="${n(mr)}" fill="#ffdf8a"/><g fill="#f7c968">${krater(-0.55, -0.3, 0.15)}${krater(0.62, 0.2, 0.11)}${krater(0.4, -0.62, 0.08)}</g>` : ''}${hinten}${vorn}<g class="lichter">${an}</g></svg>`;
}

/** Feste Nummer eines Tages, m = 0–11 */
export const tagNummer = (j, m, t) => Math.round(Date.UTC(j, m, t) / 864e5);
/** Bauplan eines Tages: Alles folgt aus seiner festen Nummer, darum steht auf Start und im Kalender dasselbe Haus. hoch = 0 (niedrig) bis 1 */
export const bauplan = (nr) => ({ art: nr % 4, dach: DACH[nr % 5], wand: WAND[nr % 5], kamin: nr % 3 === 1 ? '' : DACH[(nr + 1) % 5], hoch: ((nr * 37 + Math.floor(nr / 7) * 11) % 64) / 63 });
/** Schornstein, Wand und Dach eines Hauses. Gezeichnet für 118 × 52, hier auf Breite b und Dachhöhe r gebracht. y = Dachkante, unten = Boden */
function huelle({ art, dach: f, wand, kamin }, { x, b, y, r, unten }) {
  const s = b / 118, v = r / 52;
  return `${kamin ? `<rect x="${n(x + b * 0.68)}" y="${n(y - 60 * v)}" width="${n(17 * s)}" height="${n(46 * v)}" rx="${n(4 * s)}" fill="${kamin}"/>` : ''}<rect x="${n(x)}" y="${n(y - 14 * v)}" width="${n(b)}" height="${n(unten - y + 14 * v)}" fill="${wand}"/><g transform="translate(${n(x)} ${n(y)}) scale(${s.toFixed(3)} ${v.toFixed(3)})">${dach(art, 0, 118, 0, f, 52)}</g>`;
}

/** Haus eines früheren Tages. fenster = [{ art, z }], nr = feste Nummer des Tages, damit es immer gleich aussieht */
export const ALT = 138;
export function altesHaus(fenstern, nr) {
  const B = ALT, b = 118, plan = bauplan(nr), h = 350 + Math.round(plan.hoch * 63), k = fenstern.length, fb = k === 1 ? 58 : k <= 3 ? 29 : 20, fh = k === 1 ? 72 : 42, lu = k === 1 ? 0 : k <= 3 ? 7 : 4, x0 = B / 2 - (k * fb + (k - 1) * lu) / 2, fy = h - 226;
  const f = fenstern.map(({ art, z }, j) => { const fx = x0 + j * (fb + lu); return `${hell(z) ? schein(fx + fb / 2, fy + fh / 2, fb * 0.95, art) : ''}<g transform="translate(${n(fx)} ${fy})">${fenster(art, z, fb, fh, { k: j })}</g>`; }).join('');
  return { h, svg: `<svg width="${B}" height="${h}" viewBox="0 0 ${B} ${h}" aria-hidden="true">${huelle(plan, { x: 10, b, y: 66, r: 52, unten: h })}${f}</svg>` };
}
/** Die Häuser rechts von heute: Dort hat noch kein Tag angefangen */
export const morgenHaus = (i) => { const h = 300 + i * 30 % 50; return `<svg width="138" height="${h}" viewBox="0 0 138 ${h}"><rect x="10" y="52" width="118" height="400" fill="#2a2768"/>${dach((i + 1) % 4, 10, 118, 66, '#373180', 52)}</svg>`; };

/** Maße des heutigen Hauses. nachts = Platz für „Heute / Gestern“ unter dem Dach */
export function heuteMasse(W, H, k, breit, nachts) {
  const b = Math.min(breit ? 380 : 306, Math.max(240, W - 112)), flach = H < 620, lu = k > 3 ? 8 : 12, oben = nachts ? 62 : 24, fb = k === 1 ? b * 0.68 : (b - 36 - lu * (k - 1)) / k, fh = (k === 1 ? 126 : 112) - (flach ? 24 : 0), dh = 96, wh = (flach ? 308 : 330) + (nachts ? 48 : 0);
  return { b, B: b + 20, fb, fh, lu, dh, wh, h: wh + dh, oben, kater: Math.max(0, Math.min(196, H - wh - dh - 58)) };
}
/** Rotes Dach mit Schornstein, auf Start und im Kalender. Links oben bei 0/0, Dachkante bei dh */
const heuteKamin = (b) => `<rect x="${n(10 + b * 0.8)}" y="6" width="30" height="74" rx="6" fill="#b8518a"/><rect x="${n(5 + b * 0.8)}" y="0" width="40" height="14" rx="6" fill="#d76ba4"/>`;
const heuteDach = (b, B, dh) => `<path d="M0 ${dh}Q-2 ${dh - 8} 5 ${dh - 14}L${n(b * 0.17)} 26Q${n(b * 0.19)} 18 ${n(b * 0.24)} 18H${n(b * 0.8)}Q${n(b * 0.84)} 18 ${n(b * 0.87)} 26L${B - 5} ${dh - 14}Q${B + 2} ${dh - 8} ${B} ${dh}Z" fill="#e0685f"/><path d="M${n(b * 0.24)} 18H${n(b * 0.8)}Q${n(b * 0.84)} 18 ${n(b * 0.87)} 26L${n(b * 0.875)} 30H${n(b * 0.165)}L${n(b * 0.17)} 26Q${n(b * 0.19)} 18 ${n(b * 0.24)} 18Z" fill="#f48a78"/>`;
export function heuteHaus({ b, B, dh, wh, h }) {
  return `<svg width="${B}" height="${h}" viewBox="0 0 ${B} ${h}" aria-hidden="true">${heuteKamin(b)}<rect x="10" y="${dh - 12}" width="${b}" height="${wh + 20}" fill="#423a96"/>${heuteDach(b, B, dh)}</svg>`;
}
/** Ein Fenster mit Zeichen und Schein, für das heutige Haus und das Blatt */
export const grossesFenster = (art, z, b, h, mehr) => `${hell(z) ? schein(b / 2, h / 2, b * 0.86, art) : ''}${fenster(art, z, b, h, { zeichen: true, mehr })}`;

/**
 * Maße eines Hauses im Kalender, Feld zb × hh. Die Fenster stehen in jeder Reihe auf gleicher Höhe, die Dachkanten darüber zwischen hoch und tief.
 * Heute ist es niedrig, damit Boris darüber Platz hat: kopf = Höhe, die über dem Dach von ihm zu sehen ist (0 = zu wenig, dann fehlt er)
 */
export function kalenderMasse(k, zb, hh) {
  const b = (zb - 2.6) / 1.153, fh = k === 1 ? Math.min(32, hh * 0.44) : Math.min(26, hh * 0.4), fb = k === 1 ? fh * 0.84 : (b - 9 - (k - 1) * 3) / k, fy = hh - fh - Math.max(3.5, hh * 0.08), tief = fy - 3;
  const r = Math.min(b * 0.34, Math.max(7, tief * 0.5)), hoch = Math.min(tief, r * 1.17 + 0.5), flach = Math.min(11, Math.max(7, tief * 0.4)), kopf = Math.min(24, tief - flach * 0.82 - 0.5);
  return { b, x: (zb - b) / 2, fb, fh, fy, x0: (zb - k * fb - (k - 1) * 3) / 2, r, hoch, tief, flach, kopf: kopf < 11 ? 0 : kopf };
}
/** Ein Haus im Kalender. zu = Tag in der Zukunft, heute = rotes Dach mit Boris, zahl = Anzahl im einzigen Fenster */
export function kalenderHaus(fenstern, nr, zb, hh, { zu = false, heute = false, zahl } = {}) {
  const { b, x, fb, fh, fy, x0, r, hoch, tief, flach, kopf } = kalenderMasse(fenstern.length, zb, hh), plan = bauplan(nr), s = b / 240, v = flach / 96, breit = kopf * 1.16;
  const bau = heute ? `${kopf ? `<svg class="boris" x="${n(x + b * 0.46 - breit / 2)}" y="${n(tief - flach * 0.82 - kopf)}" width="${n(breit)}" height="${n(kopf + 3)}" viewBox="0 0 116 ${n(100 * (kopf + 3) / kopf)}" preserveAspectRatio="xMidYMin meet">${katerKopf()}</svg>` : ''}<g transform="translate(${n(x - 10 * s)} ${n(tief - flach)}) scale(${s.toFixed(3)} ${v.toFixed(3)})">${heuteKamin(240)}</g><rect x="${n(x)}" y="${n(tief - 2)}" width="${n(b)}" height="${n(hh - tief + 2)}" fill="#423a96"/><g transform="translate(${n(x - 10 * s)} ${n(tief - flach)}) scale(${s.toFixed(3)} ${v.toFixed(3)})">${heuteDach(240, 260, 96)}</g>`
    : huelle(zu ? { ...plan, dach: '#38327e', wand: '#2c286c', kamin: plan.kamin && '#332e76' } : plan, { x, b, y: tief - plan.hoch * (tief - hoch), r, unten: hh });
  return `<svg width="${n(zb)}" height="${n(hh)}" viewBox="0 0 ${n(zb)} ${n(hh)}" aria-hidden="true">${bau}${zu ? '' : fenstern.map(({ art, z }, j) => `<g transform="translate(${n(x0 + j * (fb + 3))} ${n(fy)})">${fenster(art, z, fb, fh, { k: j, zahl })}${zahl ? `<text x="${n(fb / 2)}" y="${n(fh * 0.82)}" text-anchor="middle" class="fz" font-size="${n(Math.min(19, fh * 0.6))}">${zahl}</text>` : ''}</g>`).join('')}</svg>`;
}

/** Turm im Vergleich: anzahl Fenster in Reihen zu sp, jedes stufe hoch */
export function turm(art, anzahl, nr, { b, sp, stufe, platz = 0, pfote = false }) {
  const h = 76 + Math.ceil(anzahl / sp) * stufe, schritt = Math.min(21, (b - 12) / sp), fb = schritt * 0.67, fh = Math.max(3.5, Math.min(20, stufe - Math.max(2.5, stufe * 0.28))), rx = (b - sp * schritt + schritt - fb) / 2;
  return `<svg class="turm" width="${n(b + 12)}" height="${n(h + 16)}" viewBox="-6 -16 ${n(b + 12)} ${n(h + 16)}" aria-hidden="true"><rect width="${n(b)}" height="${n(h)}" fill="${WAND[nr % 5]}"/><rect x="-6" y="-12" width="${n(b + 12)}" height="18" rx="7" fill="${DACH[nr % 5]}"/>${Array.from({ length: anzahl }, (_, q) => `<rect x="${n(rx + q % sp * schritt)}" y="${n(h - 26 - Math.floor(q / sp) * stufe - fh / 2)}" width="${n(fb)}" height="${n(fh)}" rx="${n(Math.min(4, fh / 2.5))}" fill="${licht(art)[1]}"/>`).join('')}${platz ? platzSchild(b / 2, 13, platz) : ''}${pfote ? pfotenabdruck(b - (b - 30) / 4, 26, Math.min(23, (b - 30) / 2 - 3)) : ''}</svg>`;
}
/** Jemand hat dich angestupst: ein Abdruck an der Wand neben dem Schild */
const pfotenabdruck = (x, y, g) => `<g class="v-pfote" fill="#ffdf8a" transform="translate(${n(x)} ${n(y)}) rotate(14) scale(${n(g / 24)}) translate(-12 -12)"><ellipse cx="12" cy="16" rx="5.4" ry="4.6"/><circle cx="5.2" cy="10.6" r="2.3"/><circle cx="9.3" cy="6.2" r="2.4"/><circle cx="14.7" cy="6.2" r="2.4"/><circle cx="18.8" cy="10.6" r="2.3"/></g>`;
/** Der Platz hängt als Schild unter dem Dach, Platz 1 in Gold. Zwei gleiche Zahlen heißen: geteilt */
const platzSchild = (x, y, platz) => { const w = platz > 9 ? 40 : 30; return `<rect x="${n(x - w / 2)}" y="${y}" width="${w}" height="25" rx="8" fill="${platz === 1 ? '#ffcf4a' : '#e6e0fb'}"/><text x="${n(x)}" y="${y + 18.5}" text-anchor="middle" font-size="18" font-weight="700" fill="${platz === 1 ? '#4a2a13' : '#1b1950'}">${platz}</text>`; };

/** Der Mond füllt sich von rechts nach links. anteil 0 bis 1, g = Größe, hof = mit Schein darum */
export function zielMond(anteil, g, hof = true) {
  const a = Math.max(0, Math.min(1, anteil || 0)), rx = n(50 * Math.abs(1 - 2 * a));
  return `<svg class="mond" width="${g}" height="${g}" viewBox="${hof ? '-64 -64 128 128' : '-52 -52 104 104'}" aria-hidden="true">${hof ? `<circle r="62" fill="#ffd76a" opacity="${n(0.05 + a * 0.15)}"/>` : ''}<circle r="50" fill="#5a4a9c"/>${a >= 1 ? '<circle r="50" fill="#ffdf8a"/>' : a > 0 ? `<path d="M0 -50A50 50 0 0 1 0 50A${rx} 50 0 0 ${a > 0.5 ? 1 : 0} 0 -50Z" fill="#ffdf8a"/>` : ''}<g fill="#000" opacity=".07"><circle cx="20" cy="-20" r="8"/><circle cx="26" cy="14" r="6"/><circle cx="-18" cy="10" r="9"/></g></svg>`;
}
/** Die goldene Fahne steht auf dem Turm von Platz 1, h = Höhe der Stange über dem Dach. Sie weht über dem Kopf des Katers, damit Hut und Ohren frei bleiben */
export const fahne = (h) => `<svg class="v-fahne" width="52" height="${h}" viewBox="0 0 52 ${h}" aria-hidden="true"><rect x="2" y="2" width="5" height="${h}" rx="2.5" fill="#cfc8f2"/><path d="M7 4H48L40 15L48 26H7Z" fill="#ffcf4a"/></svg>`;

// ------------------------------------------------------------------ Dachboden
const mond = (x, y) => `<circle cx="${n(x)}" cy="${y}" r="72" fill="#6a57b8"/><circle cx="${n(x)}" cy="${y}" r="60" fill="#1b1a55"/><circle cx="${n(x + 14)}" cy="${y - 10}" r="34" fill="#ffdf8a"/><path d="M${n(x)} ${y - 60}V${y + 60}M${n(x - 60)} ${y}H${n(x + 60)}" stroke="#6a57b8" stroke-width="8"/>`;
/** Dachschräge, Balken, rundes Fenster und Boden. boden = Höhe des Bodens von unten, fenster = Mitte des runden Fensters [x, y] */
/** Querbalken über dem runden Fenster, etwas breiter als das Dach an dieser Stelle */
const balken = (W, H, y) => { const h = (W / 2 + 90) * (y + 70) / (H * 0.62 + 70) + 46; return `<path d="M${n(W / 2 - h)} ${n(y)}H${n(W / 2 + h)}" stroke="#6a57b8" stroke-width="18" stroke-linecap="round"/>`; };
export const dachboden = (W, H, { boden = 200, fenster: f } = {}) => `<svg class="bild" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="#2a2468"/><path d="M${W / 2} -70L${W + 90} ${n(H * 0.62)}V${H}H-90V${n(H * 0.62)}Z" fill="#473b94"/><path d="M${W / 2} -70L${W + 90} ${n(H * 0.62)}M${W / 2} -70L-90 ${n(H * 0.62)}" stroke="#6a57b8" stroke-width="22"/>${f && f[1] >= 116 ? balken(W, H, f[1] - 98) : ''}${f ? mond(...f) : ''}<path d="M0 ${n(H - boden)}H${W}V${H}H0Z" fill="#372d7c"/></svg>`;
export const regal = (voll = [0.7, 0.55, 0.7]) => `<svg viewBox="0 0 130 120" aria-hidden="true">${voll.slice(0, 3).map((f, i) => `<g transform="translate(${8 + i * 41} 46)">${glas(f, i)}</g>`).join('')}<rect y="94" width="130" height="14" rx="7" fill="#8a74dc"/></svg>`;
export const fernrohr = '<svg viewBox="0 0 130 120" aria-hidden="true"><path d="M64 70L40 116M64 70L90 116M64 70V116" stroke="#8a74dc" stroke-width="8" stroke-linecap="round"/><g transform="rotate(-28 64 62)"><rect x="18" y="46" width="62" height="30" rx="10" fill="#f48a78"/><rect x="74" y="40" width="40" height="42" rx="11" fill="#ffc541"/><rect x="6" y="52" width="18" height="18" rx="6" fill="#ffdf8a"/></g></svg>';
/** Kopfbild der Seiten Sorten und Statistik: ein langes Brett mit Gläsern. sorten = [{ f, ton }] */
export function regalbild(W, H, sorten) {
  const x = W > 820 ? Math.max(12, W / 2 - 540) + 150 : 128, s = Math.max(1, Math.floor((W - x - 82) / 46)), y = H - 88;   // rechts vom Kater, am Mac ist er größer und steht weiter innen
  return `<svg class="bild" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="#473b94"/><path d="M-20 ${n(H * 0.5)}L${n(W * 0.24)} -30M${W + 20} ${n(H * 0.5)}L${n(W * 0.76)} -30" stroke="#6a57b8" stroke-width="22"/>${sorten.slice(0, s).map(({ f, ton }, i) => `<g transform="translate(${n(x + 22 + i * 46)} ${y - 48})">${glas(f, ton)}</g>`).join('')}<rect x="${n(x)}" y="${y}" width="${Math.max(60, W - 148)}" height="14" rx="7" fill="#8a74dc"/><path d="M0 ${H - 40}H${W}V${H}H0Z" fill="#372d7c"/></svg>`;
}
