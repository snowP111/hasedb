// Purrpose – der Kater vom Dach (Entwurf A, entwurf/figuren.js: katerA). Ein Guss wie eine Glocke, ein Knickohr, ein dunkler Fleck, der Schwanz sagt, was los ist.
// Haltungen: fit · muede · schlaf · feiert · fragt, dazu augen-zu (Passwort) und wartet (es dauert, siehe warten.js). Wann welche gilt: haltung in logik.js und DESIGN.md.
// Kennungen in den Zeichnungen heißen §…, erst einmal() macht sie eindeutig. So lässt sich vergleichen, ob sich ein Bild geändert hat.
let nr = 0;
export const einmal = (s) => { const k = 'p' + ++nr; return s.replace(/>\s+</g, '><').replaceAll('§', k); };

export const HALTUNGEN = { fit: 'fit', muede: 'müde', schlaf: 'schläft', feiert: 'feiert', fragt: 'fragt' };
const FELL = { fell: '#e4def0', schatten: '#c5bce0', fleck: '#998bd0', dunkel: '#1a1845', rosa: '#f0909a' };
/** Fell der anderen Personen, fest nach Reihenfolge vergeben */
export const FREMD = [{ fell: '#ffcf9a', schatten: '#f0a968', fleck: '#e08a4c' }, { fell: '#8e9be0', schatten: '#6a77c4', fleck: '#4f5aa8' }, { fell: '#f6b3bd', schatten: '#dd8a9b', fleck: '#c96a82' }, { fell: '#b9e3c6', schatten: '#8cc7a3', fleck: '#5fa482' }, { fell: '#efe0b8', schatten: '#d3bd86', fleck: '#a98f58' }];

const auge = (x, y, art, f = FELL.dunkel) => (art === 'auf' ? `<g class="auge" style="transform-origin:${x}px ${y}px"><ellipse cx="${x}" cy="${y}" rx="7.5" ry="10" fill="${f}"/><circle cx="${x + 2.4}" cy="${y - 4}" r="2.7" fill="#fff"/></g>`
  : art === 'froh' ? `<path d="M${x - 9} ${y + 3}Q${x} ${y - 9} ${x + 9} ${y + 3}" fill="none" stroke="${f}" stroke-width="4.6" stroke-linecap="round"/>`
    : `<path d="M${x - 9} ${y - 1}Q${x} ${y + 8} ${x + 9} ${y - 1}" fill="none" stroke="${f}" stroke-width="4.6" stroke-linecap="round"/>`);
const schweif = (d, F) => `<path d="${d}" fill="none" stroke="${F.fell}" stroke-width="19" stroke-linecap="round"/><path d="${d}" pathLength="100" fill="none" stroke="${F.fleck}" stroke-width="19" stroke-dasharray="0 52 7 11 7 11 12.1 99"/>`;
const gesicht = (mund) => `<path d="M93 92.5q7-4 14 0q1.5 1.5-.4 3.4l-4.6 4.2q-2 1.7-4 0l-4.6-4.2q-1.9-1.9-.4-3.4Z" fill="${FELL.rosa}"/>${
  mund === 'gaehn' ? `<ellipse cx="100" cy="114" rx="11" ry="12.5" fill="#7c3b62"/><path d="M91 119q9-7 18 0q-2.5 7.5-9 7.5t-9-7.5Z" fill="${FELL.rosa}"/>`
    : mund === 'lacht' ? `<path d="M87 103q13 5 26 0q-2 15-13 15t-13-15Z" fill="#7c3b62"/><path d="M93 113.5q7-4.5 14 0q-3 4.5-7 4.5t-7-4.5Z" fill="${FELL.rosa}"/>`
      : `<path d="M89 103q5.5 6 11 .5q5.5 5.5 11-.5" fill="none" stroke="${FELL.dunkel}" stroke-width="3.2" stroke-linecap="round"/>`}`;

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

/** Inhalt des Bildes, 200 × 232. o: { zeug, fell } */
export function kater(h = 'fit', o = {}) {
  const F = { ...FELL, ...o.fell }, zeug = Object.hasOwn(ZUBEHOER, o.zeug || '') ? ZUBEHOER[o.zeug] : '', hals = AM_HALS.includes(o.zeug);
  const fell = `<linearGradient id="§f" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${F.fell}"/><stop offset="1" stop-color="${F.schatten}"/></linearGradient>`;
  if (h === 'schlaf') {
    return `<defs>${fell}<clipPath id="§k"><path d="M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z"/></clipPath></defs>
      <path d="M58 214C40 150 86 112 132 114C178 116 200 158 192 196C189 210 180 218 164 218H74Z" fill="url(#§f)"/>
      <path d="M20 150C12 132 12 112 20 106C28 103 42 116 50 128Z" fill="${F.fleck}"/><path d="M74 128C82 116 96 106 103 111C109 117 110 138 104 152Z" fill="url(#§f)"/><path d="M84 117C93 106 104 103 111 110C118 118 118 128 113 133C103 131 91 127 84 117Z" fill="${F.schatten}"/>
      <path d="M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z" fill="${F.fell}"/>
      <g clip-path="url(#§k)"><ellipse cx="34" cy="150" rx="30" ry="34" fill="${F.fleck}"/></g>
      ${auge(40, 166, 'zu')}${auge(82, 166, 'zu')}<path d="M55 178q6-3.5 12 0q1 1.5-.4 3l-3.8 3.4q-1.8 1.4-3.6 0l-3.8-3.4q-1.4-1.5-.4-3Z" fill="${F.rosa}"/><path d="M52 188q4.5 5 9 .5q4.5 4.5 9-.5" fill="none" stroke="${F.dunkel}" stroke-width="2.8" stroke-linecap="round"/>
      <g class="wedel" style="transform-origin:180px 200px">${schweif('M188 190C192 222 150 226 118 222C96 220 80 224 66 220', F)}</g>
      ${zeug ? `<g transform="${hals ? 'translate(-21 98) scale(.82)' : 'translate(-29 93) scale(.9)'}">${o.zeug === 'schal' ? zeug.slice(zeug.indexOf('/>') + 2) : zeug}</g>` : ''}`;   // im Liegen ohne das hängende Ende
  }
  const muede = h === 'muede', feiert = h === 'feiert', warten = h === 'wartet';
  const leib = muede
    ? 'M46 84C46 50 70 36 100 36C130 36 154 50 154 84C154 106 148 112 156 134C166 160 190 186 186 212C184 226 172 232 154 232H46C28 232 16 226 14 212C10 186 34 160 44 134C52 112 46 106 46 84Z'
    : 'M46 82C46 48 70 34 100 34C130 34 154 48 154 82C154 104 146 110 149 132C153 162 170 188 168 212C167 226 156 232 141 232H59C44 232 33 226 32 212C30 188 47 162 51 132C54 110 46 104 46 82Z';
  const schwanz = { muede: 'M150 220C186 224 198 234 198 258C198 282 206 292 222 284', feiert: 'M140 218C182 224 176 190 196 178C218 166 190 148 208 134C226 120 206 104 220 90', fragt: 'M140 220C176 228 190 214 190 190C190 164 220 158 220 128C220 98 174 96 170 124' }[h] || 'M140 220C184 228 196 206 192 166C188 130 190 96 194 72C198 54 216 56 214 74';
  const arm = (d) => `<path d="${d}" fill="none" stroke="${F.fell}" stroke-width="25" stroke-linecap="round"/>`, wo = muede ? 7 : 0, augen = { muede: 'zu', feiert: 'froh', 'augen-zu': 'zu' }[h] || 'auf';
  const pfote = (x) => `<ellipse cx="${x}" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/>`;
  return `<defs>${fell}<clipPath id="§k"><path d="${leib}"/></clipPath></defs>
    <g class="wedel${warten ? ' eilig' : ''}" style="transform-origin:145px 220px">${schweif(schwanz, F)}</g>
    ${feiert ? arm('M62 146C36 132 22 110 20 84') + arm('M138 146C160 130 172 108 174 82') : ''}
    <g transform="translate(0 ${muede ? 6 : 0})"><path d="M50 66C43 44 42 20 50 11C58 5 80 24 92 38Z" fill="${F.fleck}"/><path d="M57 46C53 35 52 25 56 21C61 20 71 29 76 36Z" fill="${F.rosa}" opacity=".85"/><path d="M108 38C117 27 130 14 139 16C148 20 153 42 149 66Z" fill="url(#§f)"/><path d="M118 27C128 15 141 12 149 20C158 29 159 42 153 48C142 46 127 39 118 27Z" fill="${F.schatten}"/></g>
    <path d="${leib}" fill="url(#§f)"/>
    <g clip-path="url(#§k)"><ellipse cx="68" cy="${muede ? 68 : 64}" rx="35" ry="40" fill="${F.fleck}"/><ellipse cx="100" cy="206" rx="36" ry="56" fill="#fff" opacity=".5"/></g>
    <g transform="translate(0 ${wo})">${auge(77, 80, augen)}${auge(123, 80, augen)}${gesicht({ muede: 'gaehn', feiert: 'lacht' }[h] || 'ruhig')}${zeug}</g>
    ${feiert ? '' : h === 'fragt' ? `${pfote(78)}<path d="M134 176C150 168 158 150 156 130" fill="none" stroke="${F.schatten}" stroke-width="30" stroke-linecap="round"/><path d="M134 174C150 166 158 148 156 128" fill="none" stroke="#f3eff9" stroke-width="25" stroke-linecap="round"/>` : pfote(78) + pfote(122)}`;
}
/** Ganzes Bild. Beim müden Kater hängt der Schwanz nach unten heraus, das darf er (overflow) */
export const katerSvg = (h, o) => `<svg class="kater-bild h-${h}" viewBox="0 0 200 232" overflow="visible" aria-hidden="true">${kater(h, o)}</svg>`;
/** App-Icon: der Kater vor dem Mond, ohne Schwanz */
export const icon = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><defs><linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1c55"/><stop offset="1" stop-color="#5b3f93"/></linearGradient></defs><rect width="180" height="180" fill="url(#ig)"/><circle cx="92" cy="80" r="68" fill="#ffd76a"/><svg x="0" y="18" width="180" height="170" viewBox="22 2 156 147">${kater('fit').replace(/<g class="wedel"[\s\S]*?<\/g>/, '')}</svg></svg>`.replaceAll('§', 'i');
