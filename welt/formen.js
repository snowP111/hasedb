/* HaseBau – alle Figuren und Dinge, abgeleitet aus icons/entwurf-icon.svg: wenige runde Flächen, sanfte Verläufe, keine Umrisse.
 * Kopf, Ohren, Augen und Nase sind Punkt für Punkt die Formen des Icons. */
export const zufall = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n = (v) => Math.round(v * 10) / 10;

const senk = (id, ...st) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${st.map(([o, f, a = 1]) => `<stop offset="${o}" stop-color="${f}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const rund = (id, cx, cy, r, ...st) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${st.map(([o, f, a = 1]) => `<stop offset="${o}" stop-color="${f}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
/** Einmal in die Seite legen; alle Zeichnungen greifen darauf zu. */
export const VERLAEUFE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="fell" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="500"><stop offset="0" stop-color="#fdf6ea"/><stop offset="1" stop-color="#ead8c3"/></linearGradient>
  ${senk('rumpf', [0, '#e2cbb2'], [0.35, '#f3e6d4'], [1, '#dfc7ad'])}${senk('pfote', [0, '#fdf6ea'], [1, '#ead8c3'])}
  ${senk('creme', [0, '#fdf6ea'], [1, '#e3ccb3'])}${senk('rose', [0, '#e6c2ab'], [1, '#c99879'])}${senk('braun', [0, '#c49672'], [1, '#96694c'])}${senk('dunkel', [0, '#83604a'], [1, '#58402f'])}${senk('nacht', [0, '#5b4131'], [1, '#33231b'])}
  ${senk('oliv', [0, '#b9a873'], [1, '#82744c'])}${senk('oliv2', [0, '#9d8f5f'], [1, '#6b603f'])}${senk('moehre', [0, '#dd9a6a'], [1, '#c27a4f'])}
  ${rund('licht', 0.5, 0.3, 0.85, [0, '#fbdcae'], [0.34, '#e2b083'], [0.72, '#b98a66'], [1, '#8d6449'])}${rund('licht2', 0.5, 0.3, 0.85, [0, '#f3cfa2'], [0.4, '#cc9a70'], [1, '#84593f'])}
  ${senk('boden', [0, '#d9ab80'], [1, '#a97a58'])}${rund('schein', 0.5, 0.5, 0.5, [0, '#ffe9c4', 0.85], [0.3, '#ffd9a0', 0.36], [1, '#ffcf90', 0])}
  ${senk('huegel', [0, '#c99c77'], [1, '#8a6046'])}${senk('huegel2', [0, '#b5876a'], [1, '#7a543e'])}${rund('schatten', 0.5, 0.5, 0.5, [0, '#2c1e17', 0.5], [0.6, '#2c1e17', 0.22], [1, '#2c1e17', 0])}
  ${senk('goldig', [0, '#f3d3a0'], [1, '#c9975f'])}${senk('glas', [0, '#fdf6ea', 0.55], [1, '#fdf6ea', 0.2])}${senk('stein', [0, '#a98d79'], [1, '#735a4b'])}
  </defs></svg>`;
export const schatten = (x, y, rx, ry = rx * 0.28, a = 1) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#schatten)" opacity="${a}"/>`;
const E = (x, y, rx, ry, f, t = '') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${t}/>`;
const R = (x, y, b, h, r, f, t = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(b)}" height="${n(h)}" rx="${n(r)}" fill="${f}" ${t}/>`;
const u = (id) => `url(#${id})`;

// ------------------------------------------------------------------ Snoop
const OHR = ['M176 268C128 214 98 128 118 70c12-34 52-38 74-4 30 46 46 120 44 184z', 'M336 268c48-54 78-140 58-198-12-34-52-38-74-4-30 46-46 120-44 184z'];
const OHR_INNEN = ['M184 236c-28-40-48-100-39-143 5-19 20-19 30-1 21 37 34 92 34 140z', 'M328 236c28-40 48-100 39-143-5-19-20-19-30-1-21 37-34 92-34 140z'];
export const KOPF = 'M256 204C340 204 392 250 408 316C414 340 436 362 436 396C436 452 350 478 256 478C162 478 76 452 76 396C76 362 98 340 104 316C120 250 172 204 256 204Z';
const AUGEN = {
  auf: '<g fill="#1a100c"><ellipse cx="184" cy="338" rx="26" ry="31"/><ellipse cx="328" cy="338" rx="26" ry="31"/></g><g fill="#fff"><circle cx="193" cy="326" r="9"/><circle cx="337" cy="326" r="9"/></g>',
  froh: '<g fill="none" stroke="#1a100c" stroke-width="15" stroke-linecap="round"><path d="M156 348q28-36 56 0"/><path d="M300 348q28-36 56 0"/></g>',
  zu: '<g fill="none" stroke="#1a100c" stroke-width="15" stroke-linecap="round"><path d="M156 336q28 28 56 0"/><path d="M300 336q28 28 56 0"/></g>',
};
/** Zubehör: gleiche Schlüssel wie in der App. ebene: kopf (dreht mit) oder hals. */
export const ZUBEHOER = {
  zylinder: ['kopf', `<g transform="rotate(-7 256 214)">${R(196, 88, 120, 132, 26, u('nacht'))}${R(196, 168, 120, 30, 0, u('rose'))}${R(158, 192, 196, 34, 17, u('nacht'))}</g>`],
  muetze: ['kopf', `<path d="M138 262C140 172 190 130 256 130s116 42 118 132z" fill="${u('rose')}"/>${R(122, 236, 268, 50, 25, u('creme'))}${E(256, 124, 34, 32, u('creme'))}`],
  krone: ['kopf', `<path d="M174 222L160 134c-2-12 12-18 20-9l33 38 32-58c5-9 17-9 22 0l32 58 33-38c8-9 22-3 20 9l-14 88c-2 10-8 14-18 14H192c-10 0-16-4-18-14z" fill="${u('goldig')}"/>${E(256, 196, 13, 13, '#fdf6ea')}${E(208, 200, 9, 9, '#fdf6ea')}${E(304, 200, 9, 9, '#fdf6ea')}`],
  brille: ['kopf', `${R(208, 326, 96, 14, 7, '#33231b')}${R(130, 298, 106, 78, 36, '#33231b')}${R(276, 298, 106, 78, 36, '#33231b')}${R(148, 310, 34, 16, 8, '#8a6a55')}${R(294, 310, 34, 16, 8, '#8a6a55')}`],
  schal: ['hals', `${R(300, 470, 62, 132, 30, u('braun'), 'transform="rotate(-8 330 480)"')}${R(134, 440, 244, 74, 37, u('rose'))}`],
  fliege: ['hals', `<path d="M256 496c-24-24-54-34-70-28-12 5-12 51 0 56 16 6 46-4 70-28zM256 496c24-24 54-34 70-28 12 5 12 51 0 56-16 6-46-4-70-28z" fill="${u('nacht')}"/>${E(256, 496, 19, 21, u('rose'))}`],
};
const ohr = (s, w) => `<g transform="rotate(${w} ${s ? 306 : 206} 262)"><g class="ohr" style="transform-origin:${s ? 306 : 206}px 262px"><path d="${OHR[s]}" fill="url(#fell)"/><path d="${OHR_INNEN[s]}" fill="#dbb199"/></g></g>`;
const kopf = (augen, ohren, zeug) => `${ohr(0, ohren[0])}${ohr(1, ohren[1])}<path d="${KOPF}" fill="url(#fell)"/><g class="augen" style="transform-origin:256px 338px">${AUGEN[augen]}</g><ellipse cx="256" cy="382" rx="32" ry="24" fill="#e5483a"/>${zeug?.[0] === 'kopf' ? zeug[1] : ''}`;
const RUMPF = 'M256 420C344 420 398 500 416 590C432 682 364 728 256 728C148 728 80 682 96 590C114 500 168 420 256 420Z';
const pfote = (x, y, w, rx = 34, ry = 58) => E(x, y, rx, ry, u('pfote'), `transform="rotate(${w} ${x} ${y})"`);
const fuss = (x) => E(x, 712, 70, 37, u('pfote'));
const kinn = `<ellipse cx="256" cy="486" rx="136" ry="46" fill="url(#schatten)" opacity=".62"/>`;
const TASSE = `${R(300, 590, 46, 40, 20, 'none', 'stroke="#c99879" stroke-width="15"')}${R(206, 566, 116, 98, 34, u('rose'))}${E(264, 574, 50, 13, '#70503b')}`;
/** Haltung → { box, bild }. box = [x, y, breite, höhe] im Maß des Icons (512). */
export function snoop(haltung = 'offen', zeugName = '') {
  const z = ZUBEHOER[zeugName], hals = z?.[0] === 'hals' ? z[1] : '';
  const sitz = (arme) => `${E(420, 664, 46, 44, u('creme'))}<path d="${RUMPF}" fill="url(#rumpf)"/>${E(256, 622, 104, 88, '#fdf6ea', 'opacity=".55"')}${kinn}${fuss(162)}${fuss(350)}${arme}${hals}`;
  switch (haltung) {
    case 'frei': return { box: [36, 28, 440, 726], bild: `${sitz(pfote(176, 586, -22) + pfote(336, 586, 22))}<g class="kopf">${kopf('froh', [0, 0], z)}</g>` };
    case 'geraucht': return { box: [10, 60, 492, 694], bild: `${sitz(TASSE + pfote(184, 606, -56, 34, 54) + pfote(342, 612, 56, 34, 54))}<g class="kopf" transform="rotate(-3 256 460)">${kopf('auf', [-30, 34], z)}</g>` };
    case 'feiert': return { box: [0, 0, 512, 754], bild: `${pfote(78, 508, -40, 38, 84)}${pfote(434, 508, 40, 38, 84)}${sitz('')}<g class="kopf">${kopf('froh', [-9, 9], z)}</g>` };
    case 'schlaf': return { box: [-50, 262, 740, 484], bild: `${E(646, 616, 44, 42, u('creme'))}<path d="M300 716C210 600 300 462 440 462C576 462 660 552 660 640C660 704 616 732 540 732C440 732 360 730 300 716Z" fill="url(#rumpf)"/>${E(456, 706, 82, 34, u('pfote'))}${E(400, 610, 120, 120, 'url(#schatten)', 'opacity=".5"')}<g class="kopf" transform="translate(0 244)">${ohr(1, 74)}${ohr(0, -58)}<path d="${KOPF}" fill="url(#fell)"/><g class="augen" style="transform-origin:256px 338px">${AUGEN.zu}</g><ellipse cx="256" cy="382" rx="32" ry="24" fill="#e5483a"/>${z?.[0] === 'kopf' ? z[1] : ''}</g>${hals ? `<g transform="translate(0 214)">${zeugName === 'schal' ? R(140, 470, 232, 44, 22, u('rose')) : ''}</g>` : ''}` };
    default: return { box: [20, 28, 480, 726], bild: `${sitz(pfote(188, 604, -14) + pfote(324, 604, 14))}<g class="kopf" transform="rotate(5 256 460)">${kopf('auf', [-3, 24], z)}</g>` };
  }
}
export const snoopSvg = (h, z, extra = '') => { const s = snoop(h, z); return `<svg class="snoop h-${h}" viewBox="${s.box.join(' ')}" aria-hidden="true" ${extra}>${s.bild}</svg>`; };
/** Snoop in eine Szene setzen: Füße bei (x, y), Höhe in Einheiten */
export const snoopIn = (h, z, x, y, hoehe) => { const s = snoop(h, z), f = hoehe / 726; return `${schatten(x, y, 150 * f, 34 * f)}<g class="snoop h-${h}"><g transform="translate(${n(x - 256 * f)} ${n(y - 742 * f)}) scale(${f.toFixed(4)})">${s.bild}</g></g>`; };

// ------------------------------------------------------------------ Räume: dieselbe Kurve wie Snoops Kopf
export const kammer = (x, y, b, h) => { const X = (v) => n(x + (v - 256) / 360 * b), Y = (v) => n(y + (v - 341) / 274 * h); return `M${X(256)} ${Y(204)}C${X(340)} ${Y(204)} ${X(392)} ${Y(250)} ${X(408)} ${Y(316)}C${X(414)} ${Y(340)} ${X(436)} ${Y(362)} ${X(436)} ${Y(396)}C${X(436)} ${Y(452)} ${X(350)} ${Y(478)} ${X(256)} ${Y(478)}C${X(162)} ${Y(478)} ${X(76)} ${Y(452)} ${X(76)} ${Y(396)}C${X(76)} ${Y(362)} ${X(98)} ${Y(340)} ${X(104)} ${Y(316)}C${X(120)} ${Y(250)} ${X(172)} ${Y(204)} ${X(256)} ${Y(204)}Z`; };

// ------------------------------------------------------------------ Dinge (Fußpunkt bei 0/0, etwa 30 hoch, s = Maßstab)
const an = (x, y, s, i) => `<g transform="translate(${n(x)} ${n(y)}) scale(${s})">${i}</g>`;
export const glas = (fuellung = 0.6, ton = 0) => { const h = 22 * fuellung, f = ['oliv', 'oliv2', 'braun'][ton % 3]; return `${R(-11, -26, 22, 26, 8, u('glas'))}<path d="M-9 ${n(-h)}q4.500-3.500 9 0t9 0V-7q0 5-5 5h-8q-5 0-5-5z" fill="${u(f)}"/>${R(-9, -32, 18, 8, 3.5, u('braun'))}${R(-7.5, -21, 3.4, 12, 1.7, '#fdf6ea', 'opacity=".75"')}`; };
export const DINGE = {
  kissen: () => `${E(0, -5, 16, 6, u('rose'))}${E(0, -10, 12, 6.500, u('creme'))}`,
  krug: () => `${R(4, -21, 12, 13, 6, 'none', 'stroke="#d9bfa4" stroke-width="3.4"')}<path d="M-8-26h16c-1 5 4 8 4 15 0 8-5 11-12 11s-12-3-12-11c0-7 5-10 4-15z" fill="${u('creme')}"/>`,
  moehren: () => [[-9, -8, 70], [8, -7, 110], [0, -15, 84]].map(([x, y, w]) => `<g transform="translate(${x} ${y}) rotate(${w})"><path d="M-3-11q-3-7-6-8M0-11v-9M3-11q3-7 6-8" stroke="#9d8f5f" stroke-width="3.200" stroke-linecap="round" fill="none"/><path d="M-6-8c0-6 12-6 12 0 0 8-3 18-6 18s-6-10-6-18z" fill="${u('moehre')}"/></g>`).join(''),
  pilz: () => `${R(-5, -14, 10, 14, 5, u('creme'))}<path d="M-16-12c0-10 7-17 16-17s16 7 16 17c0 3-4 3.500-16 3.500S-16-9-16-12z" fill="${u('rose')}"/>${E(-6, -19, 3, 2.600, '#fdf6ea')}${E(5, -22, 2.400, 2, '#fdf6ea')}${E(8, -15, 2.600, 2.200, '#fdf6ea')}`,
  buecher: () => `${R(-14, -7, 28, 7, 3, u('dunkel'))}${R(-11, -14, 25, 7, 3, u('creme'))}${R(-13, -21, 23, 7, 3, u('rose'))}`,
  topf: () => `<g class="blatt">${E(-7, -21, 4.600, 9, u('oliv2'), 'transform="rotate(-34 -7 -21)"')}${E(7, -21, 4.600, 9, u('oliv2'), 'transform="rotate(34 7 -21)"')}${E(0, -25, 5, 10, u('oliv'))}</g><path d="M-10-13h20l-2.500 10q-.8 3-4 3h-7q-3.200 0-4-3z" fill="${u('rose')}"/>`,
  tee: () => `${R(5, -13, 11, 10, 5, 'none', 'stroke="#d9bfa4" stroke-width="3.200"')}<path d="M-11-16h20v8q0 8-10 8t-10-8z" fill="${u('creme')}"/><g class="dampf">${E(-4, -23, 3, 4, '#fdf6ea', 'opacity=".5"')}${E(3, -28, 2.600, 3.500, '#fdf6ea', 'opacity=".35"')}</g>`,
};
export const TAGESDING = ['kissen', 'krug', 'moehren', 'pilz', 'buecher', 'topf', 'tee'];
export const ding = (name, x, y, s = 1) => schatten(x, y - 0.5, 17 * s, 4 * s) + an(x, y, s, DINGE[name]());
export const glasIn = (x, y, s, f, t) => schatten(x, y, 13 * s, 3 * s) + an(x, y, s, glas(f, t));
export const lampe = (x, oben, y, s = 1) => `${R(x - 1.1, oben, 2.200, y - oben, 1, '#70503b')}<path d="M${n(x - 9 * s)} ${n(y + 5 * s)}c0-${n(8 * s)} ${n(4 * s)}-${n(12 * s)} ${n(9 * s)}-${n(12 * s)}s${n(9 * s)} ${n(4 * s)} ${n(9 * s)} ${n(12 * s)}z" fill="${u('creme')}"/>${E(x, y + 6 * s, 4.800 * s, 4 * s, '#fff1d2')}`;
const brett = (x, y, b) => `${R(x - b / 2, y + 3, b, 5, 2.500, '#70503b', 'opacity=".35"')}${R(x - b / 2, y, b, 5, 2.500, u('dunkel'))}`;

/** Einrichtung der festen Räume. x/f = Mitte und Boden, b/h = Größe; schaetze = Serie (lange Serien schmücken aus). */
export function raum(r, f, { serie = 0, sorten = 9 }) {
  const { x, y, b, h } = r, o = y - h / 2, s = h / 120;
  switch (r.n) {
    case 'schlaf': return `${an(x + b * 0.02, f, s * 1.05, `${schatten(0, 1, 44, 8)}${R(-40, -40, 12, 40, 6, u('dunkel'))}${R(28, -24, 11, 24, 5.500, u('dunkel'))}${R(-36, -17, 70, 13, 6, u('braun'))}${E(-20, -22, 13, 8, u('creme'))}<path d="M-11-15c0-13 10-17 22-17s22 6 22 17v3h-44z" fill="${u('rose')}"/>${R(-11, -18, 44, 7, 3.500, '#fdf6ea', 'opacity=".6"')}`)}${E(x + b * 0.13, o + h * 0.42, 11 * s, 11 * s, u('creme'))}${E(x + b * 0.13 + 4 * s, o + h * 0.42 - 2.500 * s, 8.500 * s, 8.500 * s, '#cc9a70')}`;
    case 'kueche': return `${brett(x - 2 * s, o + h * 0.42, 50 * s)}${an(x - 16 * s, o + h * 0.42, s * 0.6, glas(0.8, 1))}${an(x - 1 * s, o + h * 0.42, s * 0.6, DINGE.krug())}${an(x + 14 * s, o + h * 0.42, s * 0.6, glas(0.6, 0))}
      ${an(x - 6 * s, f, s * 1.05, `${schatten(0, 1, 34, 7)}${R(-27, -30, 54, 30, 11, u('dunkel'))}${R(-13, -22, 26, 16, 8, '#fbdcae')}${R(-13, -22, 26, 16, 8, u('schein'))}${E(-4, -8, 6, 4.500, '#dd9a6a')}${E(4, -9, 5, 6, '#f3b57f')}${R(-15, -46, 30, 18, 8, u('rose'))}${R(-18, -47, 36, 6, 3, u('braun'))}<g class="dampf">${E(-4, -56, 4, 5, '#fdf6ea', 'opacity=".5"')}${E(4, -63, 3.500, 4.500, '#fdf6ea', 'opacity=".32"')}</g>`)}`;
    case 'keller': { const flach = h < 90, m = Math.max(1, Math.min(flach ? 7 : 9, sorten)), g = flach ? h / 62 : s * 0.95, a = [];
      if (flach) { for (let i = 0; i < m; i++) a.push(glasIn(x - b * 0.33 + i * b * 0.66 / (m - 1 || 1), f - (i % 2) * 2, g, 0.45 + ((i * 7) % 5) * 0.11, i)); return a.join(''); }
      const q = Math.ceil(m / 2); a.push(brett(x, o + h * 0.5, b * 0.56)); for (let i = 0; i < m; i++) { const ob = i >= q; a.push((ob ? an : glasIn)(x - b * (ob ? 0.2 : 0.3) + (ob ? (i - q) * b * 0.4 / (m - q - 1 || 1) : i * b * 0.6 / (q - 1 || 1)), ob ? o + h * 0.5 : f, g * 0.85, ...(ob ? [glas(0.5 + (i % 3) * 0.15, i)] : [0.5 + (i % 4) * 0.12, i]))); } return a.join(''); }
    case 'lese': return `${brett(x, o + h * 0.44, 58 * s)}${[0, 1, 2, 3, 4, 5].map((i) => R(x - 25 * s + i * 8 * s, o + h * 0.44 - (15 + (i % 3) * 3) * s, 7 * s, (15 + (i % 3) * 3) * s, 2.500 * s, u(['rose', 'creme', 'dunkel', 'braun'][i % 4]))).join('')}${ding('buecher', x - 18 * s, f, s)}${ding('topf', x + 20 * s, f, s * 1.1)}`;
    default: { const g = h / 165;   // Stube: Sessel, Tisch, Regal; mit langer Serie kommen Wimpel, Bild und Pokale dazu
      const wimpel = serie >= 7 ? Array.from({ length: 7 }, (_, i) => { const t = (i + 0.5) / 7, wx = x - b * 0.27 + t * b * 0.54, wy = o + h * 0.2 + Math.sin(t * 3.14) * 11 * g; return `<path d="M${n(wx - 6 * g)} ${n(wy)}h${n(12 * g)}l-${n(4.500 * g)} ${n(11 * g)}q-${n(1.500 * g)} ${n(2.500 * g)}-${n(3 * g)} 0z" fill="${u(['creme', 'rose', 'dunkel'][i % 3])}"/>`; }).join('') : '';
      const bild = `${R(x + b * 0.17, o + h * 0.36, 30 * g, 26 * g, 8 * g, u('dunkel'))}${R(x + b * 0.17 + 4 * g, o + h * 0.36 + 4 * g, 22 * g, 18 * g, 5 * g, '#ead8c3')}<path d="M${n(x + b * 0.17 + 5 * g)} ${n(o + h * 0.36 + 21 * g)}q${n(6 * g)}-${n(12 * g)} ${n(11 * g)}-${n(4 * g)}q${n(4 * g)}-${n(5 * g)} ${n(9 * g)} ${n(4 * g)}z" fill="#9d8f5f"/>`;
      return `${wimpel}${bild}${E(x, f + 1, b * 0.36, h * 0.062, '#c99879')}${E(x, f + 1, b * 0.27, h * 0.044, '#ead8c3')}
      ${an(x - b * 0.27, f - 1, g * 1.15, `${schatten(0, 1, 27, 6)}${R(-22, -50, 40, 48, 18, u('rose'))}${R(-26, -27, 14, 27, 7, u('braun'))}${R(8, -27, 14, 27, 7, u('braun'))}${E(-2, -13, 14, 8, u('creme'))}`)}
      ${an(x + b * 0.29, f - 1, g * 1.1, `${schatten(0, 1, 18, 5)}${R(-3.500, -20, 7, 20, 3, u('dunkel'))}${R(-18, -24, 36, 7, 3.500, u('braun'))}`)}${an(x + b * 0.29 - 5 * g, f - 27 * g, g * 0.8, serie >= 30 ? DINGE.topf() : DINGE.tee())}${serie >= 100 ? an(x + b * 0.29 + 10 * g, f - 27 * g, g * 0.62, `<path d="M-10-26h20c0 12-3 17-10 17s-10-5-10-17z" fill="${u('goldig')}"/>${R(-2.500, -11, 5, 8, 2, u('goldig'))}${R(-8, -5, 16, 5, 2.500, u('dunkel'))}`) : ''}`; }
  }
}

// ------------------------------------------------------------------ Wiese
export const bueschel = (x, y, s, t = 0) => `<g class="gras" style="transform-origin:${n(x)}px ${n(y)}px"><g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" fill="${u(t ? 'oliv2' : 'oliv')}"><path d="M-2 1C-7-1-13-6-14-11c0-2.500 3-3 5-1.400C-5-9-2-4 1 1z"/><path d="M2 1C7-1 12-5 13.500-9.500c.4-2.500-2.500-3.200-4.600-1.700C5-8 2-4-1 1z"/><path d="M-2.500 1C-6-6-7-13-5-18c1.200-2.600 4.400-2.200 5 .5C1.500-11 2-5 2.500 1z"/></g></g>`;
/** Runder Busch aus drei überlappenden Kuppen */
export const busch = (x, y, s, bluete = 0) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})">${schatten(0, 1, 30, 6)}<path d="M-28 1C-34-14-20-23-11-18-6-10-6-2-8 2z" fill="${u('oliv2')}"/><path d="M28 1C35-12 22-24 11-18 5-10 5-2 7 2z" fill="${u('oliv2')}"/><path d="M-20 2C-24-20-12-33 0-33S24-20 20 2Q0 6-20 2z" fill="${u('oliv')}"/>${bluete ? [[-9, -14], [4, -23], [11, -9], [-1, -6]].map(([a, b], i) => E(a, b, 3.200, 3.200, i % 2 ? '#fdf6ea' : '#e6c2ab')).join('') : ''}</g>`;
export const blume = (x, y, s, f = '#fdf6ea') => `<g class="gras" style="transform-origin:${n(x)}px ${n(y)}px"><g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})"><path d="M-1.200 1V-13h2.400V1z" fill="#82744c"/>${[0, 72, 144, 216, 288].map((w) => E(0, -20.500, 3.200, 4.200, f, `transform="rotate(${w} 0 -16)"`)).join('')}${E(0, -16, 2.700, 2.700, '#c99879')}</g></g>`;
/** Erdhügel: je Eintrag eine Kuppe. alt = mit der Zeit wächst wieder etwas darauf. */
export function huegel(x, y, g, anzahl, alt, seed) {
  const r = zufall(seed * 71 + 3), k = Math.min(6, anzahl), pl = [[0, 0, 1], [-11, 2, 0.8], [11, 3, 0.78], [2, 5, 0.66], [-5, -5, 0.86], [8, -4, 0.8]].slice(0, k).sort((a, b) => a[1] - b[1]), w = 15 + (k > 1 ? 4 : 0) + k * 1.300;
  const kuppe = ([dx, dy, f], i) => { const b = 14 * f * (1 + k * 0.035), h = 21 * f * (0.92 + k * 0.05); return `<path d="M${n(dx - b)} ${n(dy)}C${n(dx - b * 0.86)} ${n(dy - h * 0.85)} ${n(dx - b * 0.42)} ${n(dy - h)} ${n(dx)} ${n(dy - h)}S${n(dx + b * 0.86)} ${n(dy - h * 0.85)} ${n(dx + b)} ${n(dy)}Q${n(dx)} ${n(dy + 5 * f)} ${n(dx - b)} ${n(dy)}Z" fill="${u(i % 2 ? 'huegel' : 'huegel2')}"/>`; };
  const oben = pl.length > 4 ? -26 : -20;
  return `${schatten(x, y + 3 * g, w * 1.35 * g, 6 * g, 0.8)}<g transform="translate(${n(x)} ${n(y)}) scale(${n(g)})">${pl.map(kuppe).join('')}${E(-w * 0.95, 4, 2.200, 1.700, '#8a6046')}${E(w, 5, 1.800, 1.400, '#8a6046')}</g>${alt ? (r() < 0.5 ? blume(x + 1, y + oben * g + 3, 0.62 * g) : bueschel(x + 1, y + oben * g + 3, 0.5 * g)) : ''}`;
}
export const stein = (x, y, s, w = 0) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(w)}) scale(${n(s)})"><path d="M-14 3c-1-9 6-13 14-13s15 5 14 13c-1 6-7 7-14 7s-13-1-14-7z" fill="${u('stein')}"/>${E(-4, -4, 5, 2.200, '#c9b09c', 'opacity=".55"')}</g>`;
export const wurzel = (x, y, l, w, d = 1) => `<path d="M${n(x - w)} ${n(y)}C${n(x - w * 0.5)} ${n(y + l * 0.4)} ${n(x + d * l * 0.16 - w * 0.5)} ${n(y + l * 0.55)} ${n(x + d * l * 0.12)} ${n(y + l)}C${n(x + d * l * 0.24 + w * 0.3)} ${n(y + l * 0.6)} ${n(x + w * 0.9)} ${n(y + l * 0.4)} ${n(x + w)} ${n(y)}Z" fill="#a67c5e"/>`;

// ------------------------------------------------------------------ Symbole: gefüllte, runde Formen in zwei Tönen (h = heller Teil)
const sym = (i) => `<svg class="sym" viewBox="0 0 24 24" aria-hidden="true">${i}</svg>`;
export const SYMBOL = {
  start: sym('<path d="M2 18.500C2.500 9.500 6 4.500 12 4.500s9.500 5 10 14c.1 1.300-.7 2-2 2H4c-1.300 0-2.100-.7-2-2z"/><path class="aus" d="M8.200 20.500v-4.300C8.200 13.500 9.700 12 12 12s3.800 1.500 3.800 4.200v4.300z"/>'),
  sorten: sym('<rect x="6.500" y="2.500" width="11" height="4.600" rx="2.200"/><rect class="h" x="4.500" y="6" width="15" height="15.500" rx="5"/><path d="M4.500 13.600c2.600-1.800 5 .9 7.500 0s5-1.600 7.500 0v2.900a5 5 0 0 1-5 5h-5a5 5 0 0 1-5-5z"/>'),
  smoke: sym('<rect x="2" y="14.500" width="14.500" height="5.500" rx="2.750"/><path class="h" d="M15 14.500h4.200a2.750 2.750 0 0 1 0 5.500H15z"/><circle class="h" cx="17.500" cy="9.500" r="2.700"/><circle class="h" cx="13" cy="5.500" r="2"/>'),
  karte: sym('<ellipse class="h" cx="12" cy="20" rx="7.500" ry="2.300"/><path d="M12 20.500c-3.600-4-6.800-7.200-6.800-11.200a6.800 6.800 0 0 1 13.600 0c0 4-3.200 7.200-6.800 11.200z"/><circle class="aus" cx="12" cy="9.300" r="2.600"/>'),
  profil: `<svg class="sym" viewBox="60 20 392 470" aria-hidden="true"><path d="${OHR[0]}"/><path d="${OHR[1]}"/><path d="${KOPF}"/><g class="aus"><ellipse cx="184" cy="338" rx="28" ry="33"/><ellipse cx="328" cy="338" rx="28" ry="33"/><ellipse cx="256" cy="386" rx="30" ry="22"/></g></svg>`,
  plus: sym('<rect x="3.500" y="9.800" width="17" height="4.400" rx="2.200"/><rect x="9.800" y="3.500" width="4.400" height="17" rx="2.200"/>'),
  minus: sym('<rect x="3.500" y="9.800" width="17" height="4.400" rx="2.200"/>'),
  suche: sym('<path fill-rule="evenodd" d="M10.500 2.800a7.700 7.700 0 1 0 0 15.400 7.700 7.700 0 0 0 0-15.400zm0 3.600a4.100 4.100 0 1 1 0 8.200 4.100 4.100 0 0 1 0-8.200z"/><rect x="14.300" y="16.300" width="8.200" height="4" rx="2" transform="rotate(45 16 17)"/>'),
  filter: sym('<rect class="h" x="2.500" y="5.400" width="19" height="3.200" rx="1.600"/><rect class="h" x="2.500" y="15.400" width="19" height="3.200" rx="1.600"/><circle cx="8.500" cy="7" r="3.600"/><circle cx="15.500" cy="17" r="3.600"/>'),
  links: sym('<path d="M15.200 4.400a2.200 2.200 0 0 1 0 3.100L10.700 12l4.500 4.500a2.200 2.200 0 0 1-3.100 3.100l-6-6a2.200 2.200 0 0 1 0-3.200l6-6a2.200 2.200 0 0 1 3.100 0z"/>'),
  rechts: sym('<path d="M8.800 4.400a2.200 2.200 0 0 0 0 3.100l4.500 4.500-4.500 4.500a2.200 2.200 0 0 0 3.100 3.100l6-6a2.200 2.200 0 0 0 0-3.200l-6-6a2.200 2.200 0 0 0-3.100 0z"/>'),
};
