// Purrpose – der Kater vom Dach (Entwurf A, entwurf/figuren.js: katerA). Ein Guss wie eine Glocke, ein Knickohr, ein dunkler Fleck, der Schwanz sagt, was los ist.
// Haltungen: fit · muede · schlaf · feiert · fragt, dazu gaehnt (nur kurz), augen-zu (Passwort) und wartet (es dauert, siehe warten.js). Wann welche gilt: haltung in logik.js und DESIGN.md.
// Kennungen in den Zeichnungen heißen §…, erst einmal() macht sie eindeutig. So lässt sich vergleichen, ob sich ein Bild geändert hat.
let nr = 0;
export const einmal = (s) => { const k = 'p' + ++nr; return s.replace(/>\s+</g, '><').replaceAll('§', k); };

export const HALTUNGEN = { fit: 'fit', muede: 'müde', schlaf: 'schläft', feiert: 'feiert', fragt: 'fragt' };
const FELL = { fell: '#e4def0', schatten: '#c5bce0', fleck: '#998bd0', dunkel: '#1a1845', rosa: '#f0909a' };
/** Fell der anderen Personen, fest nach Reihenfolge vergeben */
export const FREMD = [{ fell: '#ffcf9a', schatten: '#f0a968', fleck: '#e08a4c' }, { fell: '#8e9be0', schatten: '#6a77c4', fleck: '#4f5aa8' }, { fell: '#f6b3bd', schatten: '#dd8a9b', fleck: '#c96a82' }, { fell: '#b9e3c6', schatten: '#8cc7a3', fleck: '#5fa482' }, { fell: '#efe0b8', schatten: '#d3bd86', fleck: '#a98f58' }];

/** Mischt zwei Farben, t = Anteil der zweiten */
const misch = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

/** Was eine Stufe an der Figur ändert (Regeln: DESIGN.md, Rechnung: aussehen in logik.js). Rote Augen stehen für sich, sie kommen auch zu einem anderen Aussehen dazu */
const wirkung = (look, s, augen) => ({
  bauch: look === 'bier' ? [0, 9, 19, 24][s] : 0, schaum: look === 'bier' && s === 3,
  grau: look === 'zigaretten' ? [0, 0.16, 0.27, 0.34][s] : 0, zotteln: look === 'zigaretten' ? [0, 0, 1, 2][s] : 0, rauch: look === 'zigaretten' && s === 3,
  glanz: look === 'fit' ? s : 0, schlank: look === 'fit' ? [0, 0.015, 0.045, 0.06][s] : 0, band: look === 'fit' && s === 3, rot: augen,
});
// Rote Augen: das Weiße wird Stufe für Stufe röter und größer, das Lid schwerer. In Stufe 3 bleibt ein Spalt, das untere Lid schiebt sich hoch wie beim Schmunzeln: zufrieden, nicht verweint
const ROT = [null, { farbe: '#ffb3b4', w: 13.5, oben: -5.6, p: 6.6, lid: 0.3 }, { farbe: '#fb7a80', w: 15, oben: -2.8, unten: 10, p: 5.6, lid: 0.6 }, { farbe: '#f0485a', w: 16, oben: -1.6, unten: 8.4, p: 4.6, lid: 0.85 }];
/** Offenes Auge. rot = Stufe der roten Augen, muede = halb offen, wach = Glanzstufe. id macht den Ausschnitt eindeutig */
function auge(x, y, id, { rot = 0, muede = false, wach = 0 } = {}) {
  const f = FELL.dunkel, R = ROT[rot], g = wach ? 1.1 : 1, huelle = (i) => `<g class="blick auge" style="transform-origin:${x}px ${y}px">${i}</g>`;
  const stern = (cy, r) => `<circle cx="${x + 2.4}" cy="${cy}" r="${r}" fill="#fff"/>`;
  if (!R && !muede) return huelle(`<g class="pupille"><ellipse cx="${x}" cy="${y}" rx="${7.5 * g}" ry="${10 * g}" fill="${f}"/>${stern(y - 4, 2.7 * g)}${wach > 1 ? `<circle cx="${x - 2.6}" cy="${y + 4.6}" r="1.5" fill="#fff"/>` : ''}</g>`);
  const k = y + Math.max(R ? R.oben + (muede ? 0.8 : 0) : -9, muede ? -1.8 : -9), l = k + (x < 100 ? 1.2 : -0.2), r = k + (x < 100 ? -0.2 : 1.2), u = R && R.unten ? y + R.unten : 0, w = R ? R.w - 0.5 : 11, b = R && rot === 3 ? 5 : 2;
  return huelle(`${R ? `<path d="M${x - w - 0.5} ${l}Q${x} ${k - 15} ${x + w + 0.5} ${r}Z" fill="#ee6f7e" opacity="${R.lid}"/>` : ''}<clipPath id="§${id}"><path d="M${x - 16} ${l}Q${x} ${k - 2.5} ${x + 16} ${r}V${u || y + 14}${u ? `Q${x} ${u - b} ${x - 16} ${u}` : `H${x - 16}`}Z"/></clipPath><g clip-path="url(#§${id})">${R ? `<ellipse cx="${x}" cy="${y}" rx="${R.w}" ry="12" fill="${R.farbe}"/>` : ''}<g class="pupille"><ellipse cx="${x}" cy="${y}" rx="${R ? R.p : 7.5}" ry="10" fill="${f}"/>${stern(rot === 3 ? k + 2 : Math.max(y - 4, k + 2.6), rot === 3 ? 1.7 : 2.3)}</g></g><path d="M${x - w} ${l}Q${x} ${k - 2.5} ${x + w} ${r}" fill="none" stroke="${f}" stroke-width="3.4" stroke-linecap="round"/>`);
}
/** Geschlossenes Auge als Bogen: froh nach oben, sonst nach unten */
const bogen = (x, y, froh) => `<g class="blick" style="transform-origin:${x}px ${y}px"><path d="M${x - 9} ${y + (froh ? 3 : -1)}Q${x} ${y + (froh ? -9 : 8)} ${x + 9} ${y + (froh ? 3 : -1)}" fill="none" stroke="${FELL.dunkel}" stroke-width="4.6" stroke-linecap="round"/></g>`;
const schweif = (d, F) => `<path data-m="schweif" d="${d}" fill="none" stroke="${F.fell}" stroke-width="19" stroke-linecap="round"/><path data-m="ringe" d="${d}" pathLength="100" fill="none" stroke="${F.fleck}" stroke-width="19" stroke-dasharray="0 52 7 11 7 11 12.1 99"/>`;
const nase = `<path d="M93 92.5q7-4 14 0q1.5 1.5-.4 3.4l-4.6 4.2q-2 1.7-4 0l-4.6-4.2q-1.9-1.9-.4-3.4Z" fill="${FELL.rosa}"/>`;
const strich = (d) => `<path d="${d}" fill="none" stroke="${FELL.dunkel}" stroke-width="3.2" stroke-linecap="round"/>`;
const MUND = { ruhig: strich('M89 103q5.5 6 11 .5q5.5 5.5 11-.5'), selig: strich('M86 101.5q6 9 14 1.5q8 7.5 14-1.5'),
  lacht: `<path d="M87 103q13 5 26 0q-2 15-13 15t-13-15Z" fill="#7c3b62"/><path d="M93 113.5q7-4.5 14 0q-3 4.5-7 4.5t-7-4.5Z" fill="${FELL.rosa}"/>`,
  gaehnt: `<ellipse cx="100" cy="114" rx="11" ry="12.5" fill="#7c3b62"/><path d="M91 119q9-7 18 0q-2.5 7.5-9 7.5t-9-7.5Z" fill="${FELL.rosa}"/>` };
const mund = (k) => `<g class="mund" data-m="mund-${k}">${MUND[k]}</g>`;

// Was eine Stufe dazulegt, in den Maßen des sitzenden Katers. Im Liegen wandert es mit derselben Verschiebung wie das Zubehör mit
const SCHAUM = '<g data-m="schaum"><g fill="#d9cfe8"><circle cx="79" cy="108" r="8.5"/><circle cx="121" cy="108" r="8.5"/><circle cx="88" cy="118.5" r="8.5"/><circle cx="112" cy="118.5" r="8.5"/><circle cx="100" cy="122.5" r="8.5"/></g><path d="M74 104C74 97 83 96 88 100C93 96 107 96 112 100C117 96 126 97 126 104C127 110 121 114 116 115C112 121 105 122 100 120C95 122 88 121 84 115C79 114 73 110 74 104Z" fill="#fffaf0"/><g fill="#fffaf0"><circle cx="80" cy="106" r="7.5"/><circle cx="120" cy="106" r="7.5"/><circle cx="89" cy="115.5" r="7.5"/><circle cx="111" cy="115.5" r="7.5"/><circle cx="100" cy="118.5" r="8"/></g></g>';
const RAUCH = '<g data-m="rauch" fill="#cfc9e6"><circle cx="31" cy="66" r="4" opacity=".55"/><circle cx="22" cy="50" r="6" opacity=".7"/><path d="M-2 34C-12 34-13 20-3 19C-3 8 12 5 17 13C26 8 36 15 32 24C38 30 31 37 25 34Z" opacity=".88"/></g>';
const BAND = '<g data-m="band"><path d="M36 55Q100 40 164 55V69Q100 54 36 69Z" fill="#f48a78"/><path d="M36 60Q100 45 164 60V64Q100 49 36 64Z" fill="#fff4dc"/></g>';
const funkeln = (x, y, r) => `<path data-m="funkeln${x}" d="M${x} ${y - r}Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y}Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r}Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y}Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z" fill="#fff4dc"/>`;
/** Abstehende Haare: zwischen den Ohren und an den Backen, in Stufe 3 auch an den Seiten */
const haare = (n, F, liegt) => (n ? `<g data-m="haare" fill="${F.fell}"><path d="M86 40C85 30 81 25 76 22C86 21 92 27 95 33C95 26 94 20 91 15C100 18 105 26 106 33C109 28 113 25 119 24C115 29 114 34 115 41Z"/><path d="M152 82Q161 82 168 87Q161 89 157 93Q162 96 165 102Q156 101 148 106Z"/><path d="M48 82Q39 82 32 87Q39 89 43 93Q38 96 35 102Q44 101 52 106Z"${liegt ? ` fill="${F.fleck}"` : ''}/></g>${n > 1 && !liegt ? `<path data-m="flanken" d="M42 160Q32 164 25 173Q31 173 35 176Q27 181 22 190Q30 189 40 194ZM158 160Q168 164 175 173Q169 173 165 176Q173 181 178 190Q170 189 160 194Z" fill="${misch(F.fell, F.schatten, 0.6)}"/>` : ''}` : '');
/** Wer das Stirnband trägt, hat Mütze und Krone ein Stück höher sitzen */
const HOCH = { muetze: -11, krone: -3 };

/** Zubehör in den Maßen des sitzenden Katers (Augen bei 77/80 und 123/80, Hals bei 128). Die Schlüssel stehen so in der Datenbank, nie umbenennen */
export const ZUBEHOER = {
  zylinder: '<g transform="rotate(-6 100 40)"><path d="M76 -12Q100 -19 124 -12L121 36H79Z" fill="#4b3aa6"/><path d="M78.5 19Q100 25 121.5 19L121 36H79Z" fill="#f48a78"/><rect x="62" y="31" width="76" height="13" rx="6.5" fill="#5b49bd"/></g>',
  muetze: '<path d="M54 52C54 18 74 6 100 6s46 12 46 46Z" fill="#f48a78"/><path d="M84 8q-9 16-9 42M116 8q9 16 9 42" fill="none" stroke="#dd6f63" stroke-width="5" stroke-linecap="round"/><rect x="47" y="43" width="106" height="19" rx="9.5" fill="#ffdf8a"/><circle cx="100" cy="3" r="13" fill="#ffdf8a"/>',
  krone: '<path d="M70 42L62 8q-1-6 4-3l16 13 13-21q5-7 10 0l13 21 16-13q5-3 4 3l-8 34q-1 5-7 5H77q-6 0-7-5Z" fill="#ffc541"/><g fill="#fff4dc"><circle cx="100" cy="33" r="5.5"/><circle cx="81" cy="35" r="3.8"/><circle cx="119" cy="35" r="3.8"/></g>',
  brille: '<path d="M93 76q7-5 14 0" fill="none" stroke="#1a1845" stroke-width="5" stroke-linecap="round"/><rect x="55" y="65" width="40" height="30" rx="14" fill="#1a1845"/><rect x="105" y="65" width="40" height="30" rx="14" fill="#1a1845"/><path d="M63 77q2-6 8-6M113 77q2-6 8-6" fill="none" stroke="#8a9bf0" stroke-width="4.5" stroke-linecap="round"/>',
  schal: '<path d="M117 132C128 150 128 168 123 186" fill="none" stroke="#d9604f" stroke-width="21" stroke-linecap="round"/><path d="M50 122q50 24 100 0q9 12 1 21q-51 25-102 0q-8-9 1-21Z" fill="#f48a78"/>',
  fliege: '<path d="M100 134C86 120 70 117 66 122c-4 6-4 18 0 24c4 5 20 2 34-12ZM100 134c14-14 30-17 34-12c4 6 4 18 0 24c-4 5-20 2-34-12Z" fill="#e0685f"/><circle cx="100" cy="134" r="8" fill="#ffdf8a"/>',
};
/** Am Hals liegt etwas vor dem Körper, am Kopf geht es mit dem Kopf mit */
const AM_HALS = ['schal', 'fliege'];

/** Nur der Kopf mit beiden Ohren für sehr kleine Bilder, oben 116 × 100: gleiches Fell, gleicher Fleck, aber größere Augen und zwei stehende Ohren, damit man ihn bei 15 px noch erkennt */
export const katerKopf = () => `<g transform="translate(-42 -8)"><path d="M50 66C43 44 42 20 50 11C58 5 80 24 92 38Z" fill="${FELL.fleck}"/><path d="M57 46C53 35 52 25 56 21C61 20 71 29 76 36Z" fill="${FELL.rosa}"/><path d="M108 38C120 24 142 5 150 11C158 20 157 44 150 66Z" fill="${FELL.fell}"/><path d="M124 36C129 29 139 20 144 21C148 25 147 35 143 46Z" fill="${FELL.rosa}"/>
  <path d="M46 82C46 48 70 34 100 34C130 34 154 48 154 82C154 104 146 108 149 126H51C54 108 46 104 46 82Z" fill="${FELL.fell}"/><path d="M46 82C46 48 70 34 100 34C108 50 104 92 72 98C58 100 48 94 46 82Z" fill="${FELL.fleck}"/>
  <ellipse cx="76" cy="74" rx="10" ry="13" fill="${FELL.dunkel}"/><ellipse cx="124" cy="74" rx="10" ry="13" fill="${FELL.dunkel}"/><path d="M90 92h20q3 3-1 7l-6 5q-3 2-6 0l-6-5q-4-4-1-7Z" fill="${FELL.rosa}"/></g>`;

const IM_LIEGEN = 'translate(-29 93) scale(.9)';
/**
 * Inhalt des Bildes, 200 × 232. o: { zeug, fell, look, stufe, augen } – Haltung und Aussehen sind unabhängig, jede Stufe passt zu jeder Haltung und jedem Zubehör.
 * Für die Bewegung (kater.js): data-m = Teil, der beim Wechsel fließt oder ein- und ausblendet, data-c = Gruppe, in der er liegt. Klassen (wedel, zuege, pupille, ohr-l …) tragen nie selbst ein transform-Attribut, sonst überschriebe die Bewegung es.
 */
export function kater(h = 'fit', o = {}) {
  const w = wirkung(o.look, o.stufe || 0, o.augen || 0), R = { ...FELL, ...o.fell }, grau = (f) => (w.grau ? misch(f, '#85829a', w.grau) : f), G = w.glanz;
  const F = { ...R, fell: G ? misch(R.fell, '#ffffff', 0.1 * G) : grau(R.fell), schatten: G ? misch(R.schatten, R.fell, 0.14 * G) : grau(R.schatten), fleck: grau(R.fleck) };
  const z = Object.hasOwn(ZUBEHOER, o.zeug || '') ? o.zeug : '', hals = AM_HALS.includes(z), zeug = (roh = ZUBEHOER[z]) => (z ? `<g data-m="zeug-${z}" transform="translate(0 ${(w.band && HOCH[z]) || 0})">${roh}</g>` : '');
  const d = w.bauch, verlauf = `<linearGradient id="§f" x1="0" y1="0" x2="0" y2="1"><stop data-m="hell" offset=".25" stop-color="${F.fell}"/><stop data-m="tief" offset="1" stop-color="${F.schatten}"/></linearGradient>`;
  const figur = (defs, innen) => `<defs>${verlauf}${defs}</defs><g class="figur"><g data-m="form" data-c="form" transform="translate(100 232) scale(${n3(1 - w.schlank)} ${n3(1 + w.schlank * 0.9)}) translate(-100 -232)">${innen}</g></g>`;
  if (h === 'schlaf') {
    const kopf = 'M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z', mit = (x) => (x ? `<g transform="${IM_LIEGEN}">${x}</g>` : '');
    return figur(`<clipPath id="§k"><path d="${kopf}"/></clipPath>`, `<g class="atem" style="transform-origin:120px 216px" data-c="leib"><path data-m="leib" d="M58 214C40 150 86 ${n3(112 - d * 0.9)} 132 ${114 - d}C${n3(178 + d * 0.3)} ${116 - d} ${n3(200 + d * 0.4)} 158 ${n3(192 + d * 0.3)} 196C189 210 180 218 164 218H74Z" fill="url(#§f)"/>${
      G ? `<path data-m="glanz" d="M138 126Q172 130 180 164" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="${n3(0.25 + G * 0.15)}"/>` : ''}${
      w.zotteln ? `<path data-m="ruecken" d="M118 118Q120 108 128 103Q129 109 133 113Q138 106 147 103Q146 111 150 118ZM176 136Q186 134 194 138Q188 142 187 147Q194 150 198 157Q190 157 186 164Z" fill="${F.fell}"/>` : ''}</g>
      <g class="liegt" data-c="kopf"><g class="ohr-l" style="transform-origin:36px 130px"><path data-m="ohrl" d="M20 150C12 132 12 112 20 106C28 103 42 116 50 128Z" fill="${F.fleck}"/></g><g class="ohr-r" style="transform-origin:90px 134px"><path d="M74 128C82 116 96 106 103 111C109 117 110 138 104 152Z" fill="url(#§f)"/><path data-m="knick" d="M84 117C93 106 104 103 111 110C118 118 118 128 113 133C103 131 91 127 84 117Z" fill="${F.schatten}"/></g>
      ${mit(haare(w.zotteln, F, true))}<path data-m="kopf" d="${kopf}" fill="${F.fell}"/><g clip-path="url(#§k)"><ellipse data-m="fleck" cx="34" cy="150" rx="30" ry="34" fill="${F.fleck}"/>${w.band ? mit(BAND) : ''}</g>
      ${bogen(40, 166)}${bogen(82, 166)}${mit((w.schaum ? SCHAUM : '') + nase + mund('ruhig'))}</g>
      <g class="wedel" style="transform-origin:180px 200px">${schweif('M188 190C192 222 150 226 118 222C96 220 80 224 66 220', F)}</g>
      ${w.rauch ? `<g transform="translate(-12 64)">${RAUCH}</g>` : ''}${G > 1 ? funkeln(176, 104, 9) : ''}
      ${z ? `<g class="liegt" data-c="zeug"><g transform="${hals ? 'translate(-21 98) scale(.82)' : IM_LIEGEN}">${zeug(z === 'schal' ? ZUBEHOER.schal.slice(ZUBEHOER.schal.indexOf('/>') + 2) : undefined)}</g></g>` : ''}`);   // im Liegen ohne das hängende Ende
  }
  const gaehnt = h === 'gaehnt', muede = h === 'muede' || gaehnt, feiert = h === 'feiert', zu = h === 'augen-zu' || gaehnt;
  // Müde und wach haben gleich viele Punkte in jeder Linie, darum lässt sich eine in die andere verformen. d = Bauch
  const leib = (muede
    ? ['M46 84C46 50 70 36 100 36C130 36 154 50 154 84C154 106 148 112', 156 + d * 0.3, '134C', 166 + d, 160 - d * 0.3, 190 + d * 0.5, 186, 186 + d * 0.5, '212C184 226 172 232 154 232H46C28 232 16 226', 14 - d * 0.5, '212C', 10 - d * 0.5, 186, 34 - d, 160 - d * 0.3, 44 - d * 0.3, '134C52 112 46 106 46 84Z']
    : ['M46 82C46 48 70 34 100 34C130 34 154 48 154 82C154 104 146 110', 149 + d * 0.15, '132C', 153 + d * 1.25, 162 - d * 0.5, 170 + d * 1.1, 188 - d * 0.5, 168 + d * 0.75, '212C', 167 + d * 0.5, '226 156 232 141 232H59C44 232', 33 - d * 0.5, 226, 32 - d * 0.75, '212C', 30 - d * 1.1, 188 - d * 0.5, 47 - d * 1.25, 162 - d * 0.5, 51 - d * 0.15, '132C54 110 46 104 46 82Z']).map((x) => (typeof x === 'number' ? n3(x) : x)).join(' ');
  const schwanz = muede ? 'M150 220C168 222 180 225.5 187.5 231.5C195 237.5 198 246 198 258C198 282 206 292 222 284' : { feiert: 'M140 218C182 224 176 190 196 178C218 166 190 148 208 134C226 120 206 104 220 90', fragt: 'M140 220C176 228 190 214 190 190C190 164 220 158 220 128C220 98 174 96 170 124' }[h] || 'M140 220C184 228 196 206 192 166C188 130 190 96 194 72C198 54 216 56 214 74';
  const arm = (k, p) => `<path data-m="arm-${k}" d="${p}" fill="none" stroke="${F.fell}" stroke-width="25" stroke-linecap="round"/>`, kopfY = muede ? 7 : 0;
  const pfote = (k, x) => `<g class="pf-${k}"><ellipse data-m="pf${k}" cx="${x}" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/></g>`;
  const [artAugen, augen] = zu ? ['zu', bogen(77, 80) + bogen(123, 80)] : feiert && !w.rot ? ['froh', bogen(77, 80, true) + bogen(123, 80, true)]
    : [`${w.rot}${muede}${muede || w.rot ? 0 : G}`, ['a', 'b'].map((id, i) => auge(i ? 123 : 77, 80, id, { rot: w.rot, muede, wach: muede ? 0 : G })).join('')];
  return figur(`<clipPath id="§k"><path data-m="umriss" d="${leib}"/></clipPath>`, `<g class="wedel${h === 'wartet' ? ' eilig' : ''}" style="transform-origin:145px 220px">${schweif(schwanz, F)}</g>
    ${feiert ? arm('l', 'M62 146C36 132 22 110 20 84') + arm('r', 'M138 146C160 130 172 108 174 82') : ''}
    <g data-m="ohren" data-c="ohren" transform="translate(0 ${muede ? 6 : 0})"><g class="ohr-l" style="transform-origin:68px 48px"><path data-m="ohrl" d="M50 66C43 44 42 20 50 11C58 5 80 24 92 38Z" fill="${F.fleck}"/><path d="M57 46C53 35 52 25 56 21C61 20 71 29 76 36Z" fill="${F.rosa}" opacity=".85"/></g><g class="ohr-r" style="transform-origin:130px 50px"><path d="M108 38C117 27 130 14 139 16C148 20 153 42 149 66Z" fill="url(#§f)"/><path data-m="knick" d="M118 27C128 15 141 12 149 20C158 29 159 42 153 48C142 46 127 39 118 27Z" fill="${F.schatten}"/></g>${haare(w.zotteln, F)}</g>
    <path data-m="leib" d="${leib}" fill="url(#§f)"/>
    <g clip-path="url(#§k)" data-c="fell"><ellipse data-m="fleck" cx="68" cy="${muede ? 68 : 64}" rx="35" ry="40" fill="${F.fleck}"/><ellipse data-m="brust" cx="100" cy="${n3(206 - d * 0.5)}" rx="${n3(36 + d * 0.95)}" ry="${n3(56 - d * 0.35)}" fill="#fff" opacity=".5"/>${
    d ? `<path data-m="falte" d="M${n3(84 - d * 0.5)} 205Q100 ${n3(213 + d * 0.12)} ${n3(116 + d * 0.5)} 205" fill="none" stroke="${F.schatten}" stroke-width="4" stroke-linecap="round" opacity=".9"/>` : ''}${
    G ? `<g data-m="glanz" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="${n3(0.35 + G * 0.18)}"><path d="M120 45Q138 51 145 68"/><path d="M149 158Q158 176 158 194"/></g>` : ''}${w.band ? `<g transform="translate(0 ${muede ? 6 : 0})">${BAND}</g>` : ''}</g>
    <g data-m="kopf" data-c="kopf" transform="translate(0 ${kopfY})"><g class="zuege" style="transform-origin:100px 96px"><g class="augen" data-augen="${artAugen}">${augen}</g>${w.schaum ? SCHAUM : ''}${nase}${mund(gaehnt ? 'gaehnt' : feiert ? 'lacht' : muede || w.rot === 3 ? 'selig' : 'ruhig')}${z === 'brille' ? zeug() : ''}</g>${z === 'brille' ? '' : zeug()}</g>
    ${feiert ? '' : h === 'fragt' ? `${pfote('l', 78)}${vorn('M134 176C150 168 158 150 156 130', F.schatten, 30)}${vorn('M134 174C150 166 158 148 156 128', '#f3eff9', 25)}` : pfote('l', 78) + pfote('r', 122)}
    ${w.rauch ? RAUCH : ''}${G > 1 ? funkeln(164, 30, 10) + (G > 2 ? funkeln(28, 150, 7) : '') : ''}`);
}
const n3 = (v) => Math.round(v * 1000) / 1000;
/** Gehobene Pfote vor dem Körper */
const vorn = (d, farbe, b) => `<path data-m="arm-v${b}" d="${d}" fill="none" stroke="${farbe}" stroke-width="${b}" stroke-linecap="round"/>`;
/** Was kater.js für eine Regung kurz dazulegt */
export const DAZU = {
  arm: (d, fell) => `<g>${vorn(d, { ...FELL, ...fell }.schatten, 30)}${vorn(d, '#f3eff9', 25)}</g>`, gaehnt: MUND.gaehnt, zu: bogen(77, 80) + bogen(123, 80), spalt: auge(82, 166, 'x', { muede: true }).replaceAll('§', 'spalt-'),
  licht: '<g><circle cx="10" cy="146" r="16" fill="#ffdf8a" opacity=".3"/><circle cx="10" cy="146" r="7" fill="#ffe9a8"/></g>',
  stern: '<g><path d="M0 0L-46 -9Q-50 -7.5 -46 -6Z" transform="translate(0 3)" fill="#fff4dc" opacity=".55"/><circle r="5" fill="#fff4dc"/></g>',
};

// ------------------------------------------------------------------ Worte zum Aussehen. Nie ein Urteil, nie ein Vorwurf
const HALTUNG_WORT = { fit: 'ist fit', muede: 'ist müde', schlaf: 'schläft', feiert: 'feiert', fragt: 'fragt nach heute' };
const LOOK_WORT = {
  bier: ['ein kleines Bäuchlein', 'einen runden Bauch', 'einen runden Bauch mit Schaumbart'], zigaretten: ['etwas graueres Fell', 'zerzaustes Fell', 'zerzaustes Fell und ein Rauchwölkchen'],
  gras: ['leicht gerötete Augen', 'rote, halb geschlossene Augen', 'rote Augen und einen zufriedenen Blick'], fit: ['glänzendes Fell', 'glänzendes Fell und eine stolze Haltung', 'glänzendes Fell und ein Stirnband'],
};
/** Ein Satz für die Sprachausgabe: „Boris ist müde und hat ein kleines Bäuchlein.“ a = aussehen aus logik.js, gestern = nachts zählt noch gestern. Im Schlaf sind die Augen zu */
export function beschreibe(h, a = {}, wer = 'Boris', gestern = false) {
  const hat = [LOOK_WORT[a.look] && !(h === 'schlaf' && a.look === 'gras') ? LOOK_WORT[a.look][a.stufe - 1] : '', a.heute && h !== 'schlaf' ? LOOK_WORT.gras[0] : ''].filter(Boolean), tut = h === 'fragt' && gestern ? 'fragt nach gestern' : HALTUNG_WORT[h];
  return `${wer} ${tut}${!hat.length ? '' : hat.length > 1 ? `, hat ${hat[0]} und ${hat[1]}` : ` und hat ${hat[0]}`}.`;
}
/** Woher das Aussehen kommt, nur für den eigenen Kater. Leer, wenn er aussieht wie immer */
export function woher(a = {}) {
  const s = a.stufe - 1, t = { bier: [`${['Das Bäuchlein kommt', 'Der runde Bauch kommt', 'Bauch und Schaumbart kommen'][s]} vom Bier der letzten 30 Tage.`], zigaretten: [`${['Das graue Fell', 'Das zerzauste Fell', 'Das Wölkchen'][s]} kommt von den Zigaretten der letzten 30 Tage.`],
    gras: ['Die roten Augen kommen vom Gras der letzten 30 Tage.'], fit: [s === 2 ? 'Das Stirnband kommt von deinen vielen geschafften Tagen.' : 'Das glänzende Fell kommt von deinen geschafften Tagen.'] }[a.look] || [];
  return [...t, ...(a.heute ? ['Die roten Augen kommen vom Gras heute.'] : [])].join(' ');
}

/** Ganzes Bild. Beim müden Kater hängt der Schwanz nach unten heraus, das darf er (overflow) */
export const katerSvg = (h, o) => `<svg class="kater-bild h-${h}" viewBox="0 0 200 232" overflow="visible" aria-hidden="true">${kater(h, o)}</svg>`;
/** App-Icon: der Kater vor dem Mond, ohne Schwanz */
export const icon = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><defs><linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1c55"/><stop offset="1" stop-color="#5b3f93"/></linearGradient></defs><rect width="180" height="180" fill="url(#ig)"/><circle cx="92" cy="80" r="68" fill="#ffd76a"/><svg x="0" y="18" width="180" height="170" viewBox="22 2 156 147">${kater('fit').replace(/<g class="wedel"[\s\S]*?<\/g>/, '')}</svg></svg>`.replaceAll('§', 'i');
