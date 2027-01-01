// Purrpose – Bildtafel „Boris verändert sich“. ENTWURF, noch nicht in der App: Erst nach Lucas' Wahl kommt die Zeichnung nach welt/figur.js.
// Aufruf (Browser wie in tests/browser.mjs):  PW=<Ordner mit node_modules> PLAYWRIGHT_BROWSERS_PATH=<Ordner> node werkzeug/boris-tafel.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ZUBEHOER, FREMD, einmal } from '../welt/figur.js';

const FELL = { fell: '#e4def0', schatten: '#c5bce0', fleck: '#998bd0', dunkel: '#1a1845', rosa: '#f0909a' };
const AM_HALS = ['schal', 'fliege'];
const misch = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

/** Was eine Stufe an der Figur ändert. look = bier · zigaretten · gras · fit, s = 0 bis 3 */
const wirkung = (look, s) => ({
  bauch: look === 'bier' ? [0, 9, 19, 24][s] : 0, schaum: look === 'bier' && s === 3,
  grau: look === 'zigaretten' ? [0, 0.16, 0.27, 0.34][s] : 0, zotteln: look === 'zigaretten' ? [0, 0, 1, 2][s] : 0, rauch: look === 'zigaretten' && s === 3,
  lid: look === 'gras' ? [0, 0.24, 0.36, 0.42][s] : 0, rot: look === 'gras' ? [0, 0.3, 0.8, 1][s] : 0, kruemel: look === 'gras' && s === 3,
  glanz: look === 'fit' ? s : 0, schlank: look === 'fit' ? [0, 0.015, 0.045, 0.06][s] : 0, band: look === 'fit' && s === 3,
});

/** Auge mit Lid: lid 0 = weit offen, 1 = zu. Das Lid hat die Farbe des Fells an dieser Stelle */
function auge(x, y, { lid = 0, rot = 0, wach = 0, haut, f = FELL.dunkel }) {
  const oben = y - 11, kante = oben + 22 * lid, gross = wach ? 1.1 : 1, l = kante + (x < 100 ? 1.2 : -0.2), r = kante + (x < 100 ? -0.2 : 1.2);
  return `<g class="auge" style="transform-origin:${x}px ${y}px">${rot ? `<ellipse cx="${x}" cy="${y}" rx="11.5" ry="11.5" fill="${misch('#fff4f4', '#f3a3a8', rot * 0.75)}"/>` : ''}
    <ellipse cx="${x}" cy="${y}" rx="${7.5 * gross}" ry="${10 * gross}" fill="${f}"/><circle cx="${x + 2.4}" cy="${y - 4 + lid * 11}" r="${lid ? 2.3 : 2.7 * gross}" fill="#fff"/>${wach > 1 ? `<circle cx="${x - 2.6}" cy="${y + 4.6}" r="1.5" fill="#fff"/>` : ''}
    ${lid ? `<path d="M${x - 13.5} ${oben - 3}H${x + 13.5}V${r}Q${x} ${kante - 2.5} ${x - 13.5} ${l}Z" fill="${haut}"/><path d="M${x - 11} ${l}Q${x} ${kante - 2.5} ${x + 11} ${r}" fill="none" stroke="${f}" stroke-width="3.4" stroke-linecap="round"/>` : ''}</g>`;
}
const bogen = (x, y, froh, f) => `<path d="M${x - 9} ${y + (froh ? 3 : -1)}Q${x} ${y + (froh ? -9 : 8)} ${x + 9} ${y + (froh ? 3 : -1)}" fill="none" stroke="${f}" stroke-width="4.6" stroke-linecap="round"/>`;
const schweif = (d, F) => `<path d="${d}" fill="none" stroke="${F.fell}" stroke-width="19" stroke-linecap="round"/><path d="${d}" pathLength="100" fill="none" stroke="${F.fleck}" stroke-width="19" stroke-dasharray="0 52 7 11 7 11 12.1 99"/>`;
const mund = (art) => (art === 'gaehn' ? `<ellipse cx="100" cy="114" rx="11" ry="12.5" fill="#7c3b62"/><path d="M91 119q9-7 18 0q-2.5 7.5-9 7.5t-9-7.5Z" fill="${FELL.rosa}"/>`
  : art === 'lacht' ? `<path d="M87 103q13 5 26 0q-2 15-13 15t-13-15Z" fill="#7c3b62"/><path d="M93 113.5q7-4.5 14 0q-3 4.5-7 4.5t-7-4.5Z" fill="${FELL.rosa}"/>`
    : art === 'selig' ? `<path d="M86 101.5q6 9 14 1.5q8 7.5 14-1.5" fill="none" stroke="${FELL.dunkel}" stroke-width="3.2" stroke-linecap="round"/>`
    : `<path d="M89 103q5.5 6 11 .5q5.5 5.5 11-.5" fill="none" stroke="${FELL.dunkel}" stroke-width="3.2" stroke-linecap="round"/>`);
const nase = `<path d="M93 92.5q7-4 14 0q1.5 1.5-.4 3.4l-4.6 4.2q-2 1.7-4 0l-4.6-4.2q-1.9-1.9-.4-3.4Z" fill="${FELL.rosa}"/>`;

// Alles am Kopf in den Maßen des sitzenden Katers, im Liegen wandert es mit derselben Verschiebung wie das Zubehör mit
const SCHAUM = '<g fill="#d9cfe8"><circle cx="79" cy="108" r="8.5"/><circle cx="121" cy="108" r="8.5"/><circle cx="88" cy="118.5" r="8.5"/><circle cx="112" cy="118.5" r="8.5"/><circle cx="100" cy="122.5" r="8.5"/></g><path d="M74 104C74 97 83 96 88 100C93 96 107 96 112 100C117 96 126 97 126 104C127 110 121 114 116 115C112 121 105 122 100 120C95 122 88 121 84 115C79 114 73 110 74 104Z" fill="#fffaf0"/><g fill="#fffaf0"><circle cx="80" cy="106" r="7.5"/><circle cx="120" cy="106" r="7.5"/><circle cx="89" cy="115.5" r="7.5"/><circle cx="111" cy="115.5" r="7.5"/><circle cx="100" cy="118.5" r="8"/></g>';
const KRUEMEL = '<g fill="#c98a4b"><circle cx="81" cy="103" r="2.9"/><circle cx="86" cy="111" r="2.2"/><circle cx="118" cy="105" r="3.1"/><circle cx="112.5" cy="112" r="2.1"/><circle cx="123" cy="112" r="1.8"/><circle cx="95" cy="115" r="1.9"/></g><circle cx="118.6" cy="104.4" r="1" fill="#6d4426"/>';
const RAUCH = '<g fill="#cfc9e6"><circle cx="31" cy="66" r="4" opacity=".55"/><circle cx="22" cy="50" r="6" opacity=".7"/><path d="M-2 34C-12 34-13 20-3 19C-3 8 12 5 17 13C26 8 36 15 32 24C38 30 31 37 25 34Z" opacity=".88"/></g>';
const BAND = '<path d="M36 55Q100 40 164 55V69Q100 54 36 69Z" fill="#f48a78"/><path d="M36 60Q100 45 164 60V64Q100 49 36 64Z" fill="#fff4dc"/>';
const strahl = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y}Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r}Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y}Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z" fill="#fff4dc"/>`;
/** Abstehende Haare: oben zwischen den Ohren, an den Backen, in Stufe 3 auch an den Seiten */
const haare = (n, F, liegt) => (n ? `<g fill="${F.fell}"><path d="M86 40C85 30 81 25 76 22C86 21 92 27 95 33C95 26 94 20 91 15C100 18 105 26 106 33C109 28 113 25 119 24C115 29 114 34 115 41Z"/><path d="M152 82Q161 82 168 87Q161 89 157 93Q162 96 165 102Q156 101 148 106Z"/></g><path d="M48 82Q39 82 32 87Q39 89 43 93Q38 96 35 102Q44 101 52 106Z" fill="${liegt ? F.fleck : F.fell}"/>${n > 1 && !liegt ? `<path d="M42 160Q32 164 25 173Q31 173 35 176Q27 181 22 190Q30 189 40 194ZM158 160Q168 164 175 173Q169 173 165 176Q173 181 178 190Q170 189 160 194Z" fill="${misch(F.fell, F.schatten, 0.6)}"/>` : ''}` : '');
/** Zubehör rückt ein Stück hoch, wenn darunter das Stirnband sitzt */
const hoch = { muetze: -11, krone: -3, zylinder: 0 };

export function boris(h = 'fit', o = {}) {
  const w = wirkung(o.look, o.stufe || 0), R = { ...FELL, ...o.fell };
  const grau = (f) => (w.grau ? misch(f, '#85829a', w.grau) : w.glanz ? misch(f, '#ffffff', 0.1 * w.glanz) : f), F = { ...R, fell: grau(R.fell), schatten: w.glanz ? misch(R.schatten, R.fell, 0.14 * w.glanz) : grau(R.schatten), fleck: w.glanz ? R.fleck : grau(R.fleck) };
  const roh = ZUBEHOER[o.zeug] || '', hals = AM_HALS.includes(o.zeug), zeug = w.band && hoch[o.zeug] ? `<g transform="translate(0 ${hoch[o.zeug]})">${roh}</g>` : roh;
  const d = w.bauch, verlauf = `<linearGradient id="§f" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${F.fell}"/><stop offset="1" stop-color="${F.schatten}"/></linearGradient>`;
  const amMaul = `${w.schaum ? SCHAUM : ''}`, danach = w.kruemel ? KRUEMEL : '';
  if (h === 'schlaf') {
    const kopf = 'M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z', mit = (x) => (x ? `<g transform="translate(-29 93) scale(.9)">${x}</g>` : '');
    return `<defs>${verlauf}<clipPath id="§k"><path d="${kopf}"/></clipPath></defs>
      <path d="M58 214C40 150 86 ${112 - d * 0.9} 132 ${114 - d}C${178 + d * 0.3} ${116 - d} ${200 + d * 0.4} 158 ${192 + d * 0.3} 196C189 210 180 218 164 218H74Z" fill="url(#§f)"/>${w.glanz ? `<path d="M138 126Q172 130 180 164" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="${0.25 + w.glanz * 0.15}"/>` : ''}
      ${w.zotteln ? `<path d="M118 118Q120 108 128 103Q129 109 133 113Q138 106 147 103Q146 111 150 118ZM176 136Q186 134 194 138Q188 142 187 147Q194 150 198 157Q190 157 186 164Z" fill="${F.fell}"/>` : ''}
      <path d="M20 150C12 132 12 112 20 106C28 103 42 116 50 128Z" fill="${F.fleck}"/><path d="M74 128C82 116 96 106 103 111C109 117 110 138 104 152Z" fill="url(#§f)"/><path d="M84 117C93 106 104 103 111 110C118 118 118 128 113 133C103 131 91 127 84 117Z" fill="${F.schatten}"/>
      ${mit(haare(w.zotteln, F, true))}<path d="${kopf}" fill="${F.fell}"/><g clip-path="url(#§k)"><ellipse cx="34" cy="150" rx="30" ry="34" fill="${F.fleck}"/>${w.band ? mit(BAND) : ''}</g>
      ${w.rot ? `<g fill="#f3a3a8" opacity="${0.35 * w.rot}"><ellipse cx="40" cy="169" rx="12" ry="7"/><ellipse cx="82" cy="169" rx="12" ry="7"/></g>` : ''}${bogen(40, 166, false, F.dunkel)}${bogen(82, 166, false, F.dunkel)}${mit(amMaul + nase + mund('ruhig') + danach)}
      <g class="wedel">${schweif('M188 190C192 222 150 226 118 222C96 220 80 224 66 220', F)}</g>
      ${w.rauch ? '<g transform="translate(-12 64)">' + RAUCH + '</g>' : ''}${w.glanz > 1 ? strahl(176, 104, 9) : ''}
      ${zeug ? `<g transform="${hals ? 'translate(-21 98) scale(.82)' : 'translate(-29 93) scale(.9)'}">${o.zeug === 'schal' ? zeug.slice(zeug.indexOf('/>') + 2) : zeug}</g>` : ''}`;
  }
  const gaehnt = h === 'gaehnt', muede = h === 'muede' || gaehnt, feiert = h === 'feiert';
  const leib = muede
    ? `M46 84C46 50 70 36 100 36C130 36 154 50 154 84C154 106 148 112 ${156 + d * 0.3} 134C${166 + d} ${160 - d * 0.3} ${190 + d * 0.5} 186 ${186 + d * 0.5} 212C184 226 172 232 154 232H46C28 232 16 226 ${14 - d * 0.5} 212C${10 - d * 0.5} 186 ${34 - d} ${160 - d * 0.3} ${44 - d * 0.3} 134C52 112 46 106 46 84Z`
    : `M46 82C46 48 70 34 100 34C130 34 154 48 154 82C154 104 146 110 ${149 + d * 0.15} 132C${153 + d * 1.25} ${162 - d * 0.5} ${170 + d * 1.1} ${188 - d * 0.5} ${168 + d * 0.75} 212C${167 + d * 0.5} 226 156 232 141 232H59C44 232 ${33 - d * 0.5} 226 ${32 - d * 0.75} 212C${30 - d * 1.1} ${188 - d * 0.5} ${47 - d * 1.25} ${162 - d * 0.5} ${51 - d * 0.15} 132C54 110 46 104 46 82Z`;
  const schwanz = { muede: 'M150 220C186 224 198 234 198 258C198 282 206 292 222 284', gaehnt: 'M150 220C186 224 198 234 198 258C198 282 206 292 222 284', feiert: 'M140 218C182 224 176 190 196 178C218 166 190 148 208 134C226 120 206 104 220 90', fragt: 'M140 220C176 228 190 214 190 190C190 164 220 158 220 128C220 98 174 96 170 124' }[h] || 'M140 220C184 228 196 206 192 166C188 130 190 96 194 72C198 54 216 56 214 74';
  const arm = (p) => `<path d="${p}" fill="none" stroke="${F.fell}" stroke-width="25" stroke-linecap="round"/>`, pfote = (x) => `<ellipse cx="${x}" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/>`;
  const lid = Math.max(w.lid, muede ? 0.42 : 0) + (muede && w.lid ? 0.08 : 0), sicht = { lid, rot: w.rot, wach: muede ? 0 : w.glanz };
  const augen = feiert ? bogen(77, 80, true, F.dunkel) + bogen(123, 80, true, F.dunkel) : gaehnt ? bogen(77, 80, false, F.dunkel) + bogen(123, 80, false, F.dunkel) : auge(77, 80, { ...sicht, haut: F.fleck }) + auge(123, 80, { ...sicht, haut: F.fell });
  const innen = `<g class="wedel">${schweif(schwanz, F)}</g>
    ${feiert ? arm('M62 146C36 132 22 110 20 84') + arm('M138 146C160 130 172 108 174 82') : ''}
    <g transform="translate(0 ${muede ? 6 : 0})"><path d="M50 66C43 44 42 20 50 11C58 5 80 24 92 38Z" fill="${F.fleck}"/><path d="M57 46C53 35 52 25 56 21C61 20 71 29 76 36Z" fill="${F.rosa}" opacity=".85"/><path d="M108 38C117 27 130 14 139 16C148 20 153 42 149 66Z" fill="url(#§f)"/><path d="M118 27C128 15 141 12 149 20C158 29 159 42 153 48C142 46 127 39 118 27Z" fill="${F.schatten}"/>${haare(w.zotteln, F)}</g>
    <path d="${leib}" fill="url(#§f)"/>
    <g clip-path="url(#§k)"><ellipse cx="68" cy="${muede ? 68 : 64}" rx="35" ry="40" fill="${F.fleck}"/><ellipse cx="100" cy="${206 - d * 0.5}" rx="${36 + d * 0.95}" ry="${56 - d * 0.35}" fill="#fff" opacity=".5"/>
      ${d ? `<path d="M${84 - d * 0.5} ${205}Q100 ${213 + d * 0.12} ${116 + d * 0.5} ${205}" fill="none" stroke="${F.schatten}" stroke-width="4" stroke-linecap="round" opacity=".9"/>` : ''}
      ${w.glanz ? `<g fill="none" stroke="#fff" stroke-linecap="round" opacity="${0.35 + w.glanz * 0.18}"><path d="M120 45Q138 51 145 68" stroke-width="7"/><path d="M149 158Q158 176 158 194" stroke-width="7"/></g>` : ''}${w.band ? `<g transform="translate(0 ${muede ? 6 : 0})">${BAND}</g>` : ''}</g>
    <g transform="translate(0 ${muede ? 7 : 0})">${augen}${amMaul}${nase}${mund(gaehnt ? 'gaehn' : feiert ? 'lacht' : w.lid || muede ? 'selig' : 'ruhig')}${danach}${zeug}</g>
    ${feiert ? '' : h === 'fragt' ? `${pfote(78)}<path d="M134 176C150 168 158 150 156 130" fill="none" stroke="${F.schatten}" stroke-width="30" stroke-linecap="round"/><path d="M134 174C150 166 158 148 156 128" fill="none" stroke="#f3eff9" stroke-width="25" stroke-linecap="round"/>` : pfote(78) + pfote(122)}
    ${w.rauch ? RAUCH : ''}${w.glanz > 1 ? strahl(164, 30, 10) + (w.glanz > 2 ? strahl(28, 150, 7) : '') : ''}`;
  return `<defs>${verlauf}<clipPath id="§k"><path d="${leib}"/></clipPath></defs>${w.schlank ? `<g transform="translate(100 232) scale(${1 - w.schlank} ${1 + w.schlank * 0.9}) translate(-100 -232)">${innen}</g>` : innen}`;
}
const bild = (b, h, o) => einmal(`<svg width="${b}" viewBox="0 0 200 232" style="overflow:visible;display:block">${boris(h, o)}</svg>`);

// ------------------------------------------------------------------ Die Tafel
const LOOKS = [['bier', 'Bier', ['Bäuchlein', 'runder Bauch', 'dazu Schaumbart']], ['zigaretten', 'Zigaretten', ['Fell etwas grauer', 'zerzaust', 'dazu ein Rauchwölkchen']], ['gras', 'Gras', ['schwere Lider', 'leicht rötliche Augen', 'dazu Krümel am Maul']], ['fit', 'Viele geschaffte Tage', ['Fell glänzt', 'aufrecht, schlank, hellwach', 'dazu ein Stirnband']]];
const karte = (b, t, h, o, kl = '') => `<figure class="${kl}">${bild(b, h, o)}<figcaption>${t}</figcaption></figure>`;
const TEILE = [['zylinder', 'Zylinder'], ['muetze', 'Mütze'], ['krone', 'Krone'], ['brille', 'Brille'], ['schal', 'Schal'], ['fliege', 'Fliege']];
const seite = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Jost;src:url(data:font/woff2;base64,${fs.readFileSync(new URL('../schriften/jost.woff2', import.meta.url)).toString('base64')});font-weight:400 800}
*{box-sizing:border-box;margin:0}body{width:1680px;padding:44px 48px;background:linear-gradient(#1b1a50,#2a2468);color:#fff4dc;font:500 17px/1.3 Jost}h1{font-size:38px}h2{font-size:25px;margin-bottom:4px}h3{font-size:17px;font-weight:500;color:#cfc8f2;margin:0 0 20px}
section{background:#37308a;border-radius:32px;padding:26px 32px 24px;margin-top:22px}.reihe{display:flex;align-items:flex-end;gap:42px}figure{text-align:center;flex:none}figcaption{margin-top:16px;color:#cfc8f2}.gross figcaption{color:#fff4dc;font-size:19px;font-weight:600}.tief figcaption{margin-top:38px}
.teile figcaption{margin-top:28px}.teile{gap:58px;margin-top:34px;padding-left:10px}.trenner{width:2px;height:190px;background:#4c44a6;align-self:center}</style>
<h1>Boris verändert sich mit den letzten 30 Tagen</h1><h3>Entwurf, noch nicht in der App. Je Reihe drei Stufen, rechts Stufe 3 in den anderen Haltungen, darunter Stufe 3 mit allen Zubehörteilen.</h3>
<section><h2>Wie heute</h2><h3>Unter 7 eingetragenen Tagen oder wenn nichts heraussticht. Neu: Müde hat halb offene Augen, das Gähnen kommt ab und zu, geschlafen wird nur nachts oder ohne Daten.</h3><div class="reihe">${karte(150, 'fit', 'fit', {}, 'gross tief')}${karte(150, 'müde (neu)', 'muede', {}, 'gross tief')}${karte(150, 'gähnt kurz (neu)', 'gaehnt', {}, 'gross tief')}${karte(150, 'fragt', 'fragt', {}, 'gross tief')}${karte(150, 'feiert', 'feiert', {}, 'gross tief')}${karte(150, 'schläft', 'schlaf', {}, 'gross tief')}</div></section>
${LOOKS.map(([l, name, worte]) => `<section><h2>${name}</h2><div class="reihe" style="margin-top:22px">${worte.map((t, i) => karte(190, `${i + 1} · ${t}`, 'fit', { look: l, stufe: i + 1 }, 'gross tief')).join('')}<i class="trenner"></i>${[['muede', 'müde'], ['fragt', 'fragt'], ['feiert', 'feiert'], ['schlaf', 'schläft']].map(([h, t]) => karte(118, t, h, { look: l, stufe: 3 }, 'tief')).join('')}</div>
<div class="reihe teile">${TEILE.map(([k, t]) => karte(92, t, 'fit', { look: l, stufe: 3, zeug: k })).join('')}${TEILE.slice(1, 5).map(([k, t], i) => karte(92, `${t}, ${['müde', 'schläft', 'schläft', 'schläft'][i]}`, ['muede', 'schlaf', 'schlaf', 'schlaf'][i], { look: l, stufe: 3, zeug: k })).join('')}</div></section>`).join('')}
<section><h2>So klein wie im Vergleich, mit den Fellen der anderen</h2><div class="reihe" style="margin-top:26px;gap:46px">${LOOKS.flatMap(([l, name], j) => [1, 2, 3].map((s) => karte(68, `${['Bier', 'Zig.', 'Gras', 'fit'][j]} ${s}`, 'fit', { look: l, stufe: s, fell: FREMD[(j * 3 + s) % 5] }))).join('')}</div></section>`;
const HIER = fileURLToPath(new URL('..', import.meta.url)), { chromium } = await import(pathToFileURL(path.join(process.env.PW || '.', 'node_modules/playwright-core/index.mjs')).href);
const b = await chromium.launch({ args: ['--single-process', '--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1680, height: 1000 } });
await p.setContent(seite); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: HIER + 'docs/screenshots/boris-stufen.png', fullPage: true });
if (process.env.LUPE) { await p.setContent(`<body style="margin:0;background:#37308a"><div style="display:flex;gap:70px;padding:40px 50px 90px">${[['muede', {}], ['fit', { look: 'gras', stufe: 1 }], ['fit', { look: 'gras', stufe: 2 }], ['fit', { look: 'gras', stufe: 3 }], ['fit', { look: 'zigaretten', stufe: 3 }], ['schlaf', { look: 'zigaretten', stufe: 3, zeug: 'muetze' }], ['fit', { look: 'fit', stufe: 3, zeug: 'muetze' }]].map(([h, o]) => bild(260, h, o)).join('')}</div>`); await p.setViewportSize({ width: 2360, height: 440 }); await p.screenshot({ path: process.env.LUPE }); }
await b.close();
