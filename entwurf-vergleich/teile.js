// Entwurf Vergleich – was alle drei Entwürfe teilen: Kater, Zeichen der Bande, Auswahl, kleine Nachtstreifen, Zeilen
import { katerSvg, einmal, FREMD } from '../welt/figur.js?v=35';
import { zeichenSvg, licht, SYMBOL, DACH, n as r1 } from '../welt/formen.js?v=35';
import { fenster } from '../welt/haeuser.js?v=35';
import { ARTEN, ALLE } from '../arten.js?v=35';
export { ARTEN, ALLE, einmal, licht, zeichenSvg, SYMBOL, DACH, r1 };

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const mz = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
export const freiText = (n) => mz(n, 'freier Tag', 'freie Tage');
export const platzText = (p) => (p.platz ? `Platz ${p.platz}${p.geteilt ? ', geteilt' : ''}` : 'Noch ohne Platz');

/** Haltung wie in der App (vergleichHaltung): ohne Einträge schläft er */
export const haltung = (p) => window.Logik.vergleichHaltung(p.frei, p.n, p.da);
export const kater = (p, h = haltung(p)) => `<span class="v-kater" aria-hidden="true">${einmal(katerSvg(h, { zeug: p.zeug, fell: p.fell === undefined ? undefined : FREMD[p.fell % FREMD.length] }))}</span>`;
export const boris = (h) => kater({ zeug: 'schal' }, h);

// ------------------------------------------------------------------ Zeichen der Bande: ein Wimpel in einer Dachfarbe
const MOTIV = {
  pfote: '<ellipse cx="24" cy="30" rx="8.5" ry="7"/><ellipse cx="12.5" cy="22.5" rx="3.6" ry="4.6"/><ellipse cx="20" cy="16.5" rx="3.7" ry="4.9"/><ellipse cx="28" cy="16.5" rx="3.7" ry="4.9"/><ellipse cx="35.5" cy="22.5" rx="3.6" ry="4.6"/>',
  mond: '<path d="M29 10A14 14 0 1 0 37 31A12 12 0 0 1 29 10Z"/>',
  fisch: '<path d="M8 24C13 14 26 13 33 22L40 16V32L33 26C26 35 13 34 8 24Z"/>',
  stern: '<path d="M24 9L28.4 18.6L39 19.8L31.2 27L33.3 37.4L24 32.2L14.7 37.4L16.8 27L9 19.8L19.6 18.6Z" stroke="#fff4dc" stroke-width="2.5" stroke-linejoin="round"/>',
  ohren: '<path d="M10 35C8 25 8 14 11 11C14 10 18 14 21 17H27C30 14 34 10 37 11C40 14 40 25 38 35Q24 42 10 35Z"/>',
  haus: '<path d="M9 24L22.5 11.4a2.2 2.2 0 0 1 3 0L39 24L36 26V36H12V26Z"/>',
};
export const MOTIVE = Object.keys(MOTIV), MOTIVNAME = { pfote: 'Pfote', mond: 'Mond', fisch: 'Fisch', stern: 'Stern', ohren: 'Ohren', haus: 'Haus' };
export const wimpel = (m, g = 44) => `<svg class="v-wimpel" width="${g}" height="${g}" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 2H40Q46 2 46 8V33Q46 38 41.5 40L27 46.4Q24 47.6 21 46.4L6.500 40Q2 38 2 33V8Q2 2 8 2Z" fill="${DACH[Math.max(0, MOTIVE.indexOf(m)) % 5]}"/><g fill="#fff4dc" transform="translate(3.600 2) scale(.85)">${MOTIV[m] || MOTIV.pfote}</g></svg>`;

const sym = (i) => `<svg class="sym" viewBox="0 0 24 24" aria-hidden="true">${i}</svg>`;
export const ZEICHEN = {
  ...SYMBOL,
  stift: sym('<path d="M15.800 3.600a2.400 2.400 0 0 1 3.400 0l1.200 1.200a2.400 2.400 0 0 1 0 3.400L9.600 19 3.800 20.700a.6.6 0 0 1-.7-.7L4.800 14.400Z"/>'),
  krone: sym('<path d="M4.500 18.500L2.800 8.400a1 1 0 0 1 1.600-1L8 10.300l3.100-5a1.100 1.100 0 0 1 1.800 0l3.100 5 3.600-2.900a1 1 0 0 1 1.600 1l-1.700 10.100a1.200 1.200 0 0 1-1.200 1H5.700a1.200 1.200 0 0 1-1.200-1Z"/>'),
};

// ------------------------------------------------------------------ Kopf und Auswahl
/** Name und Zeichen der Bande. Antippen öffnet Einladen und Mitglieder */
export const kopf = (b) => `<button class="v-bande" data-tu="bande">${wimpel(b.zeichen)}<span><b>${esc(b.name)}</b><small>${mz(b.leute.length, 'Mitglied', 'Mitglieder')}</small></span>${SYMBOL.rechts}</button>`;
export const auswahl = (Z) => `<div class="v-wahl"><div role="group" aria-label="Was verglichen wird">${ALLE.map((a) => `<button data-tu="art" data-wert="${a}" aria-pressed="${a === Z.art}" aria-label="${ARTEN[a].name}">${zeichenSvg(a, a === Z.art, 28)}</button>`).join('')}</div>
  <div role="group" aria-label="Zeitraum in Tagen">${[7, 30, 90].map((t) => `<button data-tu="tage" data-wert="${t}" aria-pressed="${t === Z.tage}" aria-label="${t} Tage">${t}</button>`).join('')}<span aria-hidden="true">Tage</span></div></div>`;

// ------------------------------------------------------------------ Serie und Vollständigkeit in einer Zeile
export const meta = (p) => (p.da ? `<span class="v-meta"><span>Serie ${p.serie}</span><span class="v-da">${ZEICHEN.stift}<i class="nur-vorlesen">eingetragen: </i>${p.da}/${p.n}</span></span>` : '<span class="v-meta"><span>Noch nichts eingetragen</span></span>');
export const ansage = (p) => `${p.name}: ${p.da ? `${freiText(p.frei)}, Serie ${p.serie}, ${p.da} von ${p.n} Tagen eingetragen` : 'noch nichts eingetragen'}. Mit dir vergleichen`;

/** Nächte als Streifen: frei = hohes Licht, nicht frei = niedriger Balken, fehlt = Punkt. Die Form trägt die Aussage, nicht nur die Farbe */
export function streifen(p, art, hoch = 20) {
  const s = 10, b = p.n > 30 ? 8 : 7, [d, e, f] = [[], [], []];
  p.reihe.forEach((w, i) => { const x = i * s + (s - b) / 2; if (w === null) f.push(`M${x + b / 2 - 1.500} ${hoch - 3}h3v3h-3Z`); else if (w === 0) d.push(`M${x} 0h${b}V${hoch}h-${b}Z`); else e.push(`M${x} ${r1(hoch * 0.62)}h${b}V${hoch}h-${b}Z`); });
  return `<svg class="v-streifen" viewBox="0 0 ${p.n * s} ${hoch}" preserveAspectRatio="none" aria-hidden="true"><path d="${d.join('')}" fill="${licht(art)[1]}"/><path d="${e.join('')}" fill="#8f83dd"/><path d="${f.join('')}" fill="#b9aef0"/></svg>`;
}

/** Fenster als Vorlage einmal in der Seite, 30 × 38. Danach nur noch <use>, sonst wären es bei 30 Häusern 900 volle Zeichnungen */
export const vorlagen = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${ALLE.flatMap((a) => ['frei', 'zu', 'offen'].map((z) => `<symbol id="w-${a}-${z}" viewBox="-2 -2 34 42">${fenster(a, z, 30, 38).replaceAll('§', `w${a}${z}`)}</symbol>`)).join('')}</svg>`;
/** Fensterraster: ein Fenster je Tag, ältester oben links. b × h ist der Platz, spalten fest */
export function raster(p, art, x0, y0, b, h, spalten) {
  const zeilen = Math.ceil(p.n / spalten), sx = b / spalten, sy = h / zeilen, art3 = (w) => (w === null ? 'offen' : w === 0 ? 'frei' : 'zu'), ort = (i) => [x0 + (i % spalten) * sx, y0 + Math.floor(i / spalten) * sy];
  if (p.n <= 30) { const g = Math.min(sx * 0.84, sy * 0.88 * 0.8), v = g * 42 / 34; return p.reihe.map((w, i) => { const [x, y] = ort(i); return `<use href="#w-${art}-${art3(w)}" x="${r1(x + (sx - g) / 2)}" y="${r1(y + (sy - v) / 2)}" width="${r1(g)}" height="${r1(v)}"/>`; }).join(''); }
  const fb = sx * 0.62, fh = sy * 0.66, d = { frei: '', zu: '', offen: '' };
  p.reihe.forEach((w, i) => { const [x, y] = ort(i), z = art3(w), k = z === 'zu' ? 0.45 : 1; d[z] += z === 'offen' ? `M${r1(x + sx / 2 - 1.200)} ${r1(y + fh - 1.400)}h2.400v2.400h-2.400Z` : `M${r1(x + (sx - fb) / 2)} ${r1(y + fh * (1 - k))}h${r1(fb)}v${r1(fh * k)}h-${r1(fb)}Z`; });
  return `<path d="${d.zu}" fill="#9c66a6"/><path d="${d.offen}" fill="#b9aef0"/><path d="${d.frei}" fill="${licht(art)[1]}"/>`;
}

// ------------------------------------------------------------------ Zeile in Listen (Entwurf A und Stand der Challenge)
export const zeile = (p, art) => { const t = p.du ? 'div' : 'button'; return `<li><${t} class="v-zeile${p.du ? ' du' : ''}"${p.du ? ' data-ich' : ` data-tu="duell" data-wert="${p.id}" aria-label="${esc(ansage(p))}"`}>${kater(p)}<span class="v-wer"><b>${esc(p.name)}${p.du && p.platz ? `<em>${platzText(p)}</em>` : ''}</b>${p.da ? streifen(p, art) : ''}${meta(p)}</span>${p.da ? `<strong>${p.frei}</strong>` : ''}</${t}></li>`; };

/** Große Listen zeigen zuerst den Anfang und die Nachbarn. null = Lücke */
export function gekuerzt(liste, oben, alle) {
  if (alle || liste.length <= oben + 5) return liste;
  const i = liste.findIndex((p) => p.du), zeigen = new Set([...Array(oben).keys(), i - 1, i, i + 1].filter((k) => k >= 0 && k < liste.length)), aus = []; let davor = -1;
  [...zeigen].sort((a, b) => a - b).forEach((k) => { if (k > davor + 1) aus.push(null); aus.push(liste[k]); davor = k; });
  return aus;
}

/** Challenge in einem Satz */
export const chSatz = (c) => (c.ich ? `${platzText(c.ich)}, ${c.ich.frei} von ${c.tagNr} Tagen frei` : `${mz(c.reihe.length, 'Person ist', 'Personen sind')} dabei`);
export const chKarte = (c) => `<button class="v-karte" data-tu="challenge">${zeichenSvg(c.art, false, 34)}<span><b>${ARTEN[c.art].name}-Challenge</b><small>${chSatz(c)}</small>${chLauf(c)}</span>${SYMBOL.rechts}</button>`;
/** Ein Punkt je Tag der Challenge, vergangene leuchten */
export const chLauf = (c) => `<span class="v-lauf" role="img" aria-label="Tag ${c.tagNr} von ${c.dauer}">${Array.from({ length: c.dauer }, (_, i) => `<i class="${i < c.tagNr ? 'an' : ''}"></i>`).join('')}</span>`;
export const zielText = (s, art) => `<b>${s.monat} von ${s.ziel}</b><small>zusammen ${ARTEN[art].ohne} im Januar</small>`;
