/* Purrpose – Rückblick auf einen Monat als Bild (1080 × 1350). Rechnung: L.rueckblick in logik.js.
 * Gezeichnet wird nur auf dem Gerät (Canvas), nichts wird hochgeladen. Nur die eigenen Werte, keine Namen.
 * Es geht immer um eine Art. o: { art, allein } – allein = die Person zählt nur Gras, dann heißt es wie immer „rauchfrei“. */
import { himmel, kalenderHaus, fenster, tagNummer } from './welt/haeuser.js?v=38';
import { kater, einmal } from './welt/figur.js?v=38';
import { ARTEN } from './arten.js?v=38';

export const BREITE = 1080, HOEHE = 1350;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Farben wie in DESIGN.md
const TEXT = '#fff4dc', ZWEITER = '#cfc8f2', BODEN = '#2a2468', GELB = '#ffdf8a';
const tageWort = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** Alle Sätze an einer Stelle: fürs Bild, als Beschreibung und als Dateiname. */
export function texte(d, { art = 'gras', allein = true } = {}) {
  const T = ARTEN[art], wieImmer = allein && art === 'gras', frei = wieImmer ? 'rauchfrei' : T.ohne;
  const monat = `${MONATE[d.monat]} ${d.jahr}`, eins = d.rauchfrei === 1, gross = wieImmer ? (eins ? 'rauchfreier Tag' : 'rauchfreie Tage') : `${eins ? 'Tag' : 'Tage'} ${frei}`;
  const v = d.vormonat, mehr = v ? d.rauchfrei - v.rauchfrei : 0;
  const vergleich = v && {
    wert: mehr ? `${mehr > 0 ? '+' : '−'}${tageWort(Math.abs(mehr))}` : 'gleich viele',
    zu: `${d.laufend ? 'zum gleichen Stand im' : 'zum'} ${MONATE[v.monat]}`,
  };
  return {
    monat, gross, frei, getan: T.getan, vergleich, serie: tageWort(d.serie),
    datei: `purrpose-${wieImmer ? '' : art + '-'}${d.jahr}-${String(d.monat + 1).padStart(2, '0')}.png`,
    alt: `${monat}${d.laufend ? ', bisher' : ''}: ${d.rauchfrei} ${gross}, längste Serie ${tageWort(d.serie)}${vergleich ? `, ${vergleich.wert} ${vergleich.zu}` : ''}.`,
  };
}

/** Schrift setzen und so weit verkleinern, bis der Text in die Breite passt. */
function schreibe(c, text, x, y, { groesse, breite, gewicht = 700, farbe = TEXT, mitte = false }) {
  let g = groesse;
  do { c.font = `${gewicht} ${g}px Jost, sans-serif`; } while (c.measureText(text).width > breite && --g > 12);
  c.fillStyle = farbe; c.textAlign = mitte ? 'center' : 'left'; c.textBaseline = 'alphabetic'; c.fillText(text, x, y);
}
/** Lage der Häuser: sieben je Woche, so hoch, wie der Platz es zulässt. Maße in Bildpunkten */
function gassen(d) {
  const zeilen = Math.ceil((d.versatz + d.felder.length) / 7), b = (BREITE - 88) / 7, h = Math.min(124, 572 / zeilen), oben = 690 + (572 - zeilen * h) / 2;
  return { b, h, ort: (i) => { const p = d.versatz + i; return [44 + (p % 7) * b, oben + Math.floor(p / 7) * h]; } };
}
/** Alles außer der Schrift als ein SVG: Ein Bild aus SVG kennt die Schrift der App nicht, die schreibt danach das Canvas. */
function szene(d, haltung, zeug, art, x2) {
  const G = gassen(d), ZUSTAND = { frei: 'frei', rauch: 'zu', offen: 'offen' }, lichter = d.felder.filter((f) => f === 'frei').map(() => art);
  const teil = (x, y, s, i) => `<g transform="translate(${x} ${y}) scale(${s})">${einmal(i)}</g>`;
  const haeuser = d.felder.map((f, i) => { const [x, y] = G.ort(i); return teil(x, y, 2, kalenderHaus([{ art, z: ZUSTAND[f] || 'offen' }], tagNummer(d.jahr, d.monat, i + 1), G.b / 2, (G.h - 34) / 2, { zu: f === 'zukunft' })); }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BREITE}" height="${HOEHE}" viewBox="0 0 ${BREITE} ${HOEHE}">${teil(0, 0, 2, himmel(BREITE / 2, HOEHE / 2, lichter, { mond: [418, 136, 92], unten: 370, frei: 20, ohne: [30, 30, 300, 300] }))}
    <rect y="632" width="${BREITE}" height="${HOEHE - 632}" fill="${BODEN}"/><rect x="630" y="486" width="404" height="160" fill="#423a96"/><path d="M612 510Q606 488 626 474L690 424Q706 410 730 410H940Q962 410 976 424L1038 474Q1058 488 1052 510Z" fill="#e0685f"/>
    ${teil(716, 168, haltung === 'schlaf' ? 1.16 : 1.1, `<g>${kater(haltung, { zeug })}</g>`)}${haeuser}
    ${teil(72, 1284, 1, fenster(art, 'frei', 28, 36, { k: 8 }))}${teil(x2, 1284, 1, fenster(art, 'zu', 28, 36, { k: 9 }))}</svg>`;
}
const alsBild = (svg) => new Promise((ja, nein) => { const i = new Image(); i.onload = () => ja(i); i.onerror = () => nein(new Error('Bild lädt nicht')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });

export async function male(canvas, d, zeug, o = {}) {
  const t = texte(d, o), x2 = t.frei === 'rauchfrei' ? 260 : 340, besser = d.vormonat && d.rauchfrei > d.vormonat.rauchfrei, da = d.felder.some((f) => f === 'frei' || f === 'rauch');
  // Erst die Schriften, sonst zeichnet Canvas still mit der Ersatzschrift
  const [bild] = await Promise.all([alsBild(szene(d, !da ? 'schlaf' : besser ? 'feiert' : 'fit', zeug, o.art || 'gras', x2)), ...[500, 600, 700].map((g) => document.fonts.load(`${g} 60px Jost`))]);
  canvas.width = BREITE; canvas.height = HOEHE;
  const c = canvas.getContext('2d'); c.drawImage(bild, 0, 0, BREITE, HOEHE);

  schreibe(c, t.monat, 72, 128, { groesse: 78, breite: 560 });
  schreibe(c, d.laufend ? 'bisher' : 'Rückblick', 74, 180, { groesse: 38, breite: 500, gewicht: 500, farbe: ZWEITER });
  schreibe(c, String(d.rauchfrei), 64, 410, { groesse: 250, breite: 500, farbe: GELB });
  schreibe(c, t.gross, 72, 472, { groesse: 50, breite: 520 });
  const zeilen = [`Längste Serie: ${t.serie}`]; if (t.vergleich) zeilen.push(`${t.vergleich.wert} ${t.vergleich.zu}`);
  zeilen.forEach((z, i) => schreibe(c, z, 72, 532 + i * 50, { groesse: 36, breite: 530, gewicht: 500 }));

  const G = gassen(d);
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((w, i) => schreibe(c, w, 44 + (i + 0.5) * G.b, 680, { groesse: 28, breite: G.b, gewicht: 500, farbe: ZWEITER, mitte: true }));
  d.felder.forEach((art, i) => { const [x, y] = G.ort(i); schreibe(c, String(i + 1), x + G.b / 2, y + G.h - 7, { groesse: 28, breite: G.b - 12, gewicht: art === 'frei' ? 700 : 500, farbe: art === 'zukunft' ? '#a79fdc' : TEXT, mitte: true }); });
  schreibe(c, t.frei, 114, 1314, { groesse: 30, breite: x2 - 126, gewicht: 500, farbe: ZWEITER });
  schreibe(c, t.getan, x2 + 42, 1314, { groesse: 30, breite: 200, gewicht: 500, farbe: ZWEITER });
  c.textAlign = 'right'; c.font = '700 40px Jost, sans-serif'; c.fillStyle = GELB; c.fillText('Purrpose', BREITE - 72, 1316);
}

export async function bildAlsPng(d, zeug, o) {
  const canvas = document.createElement('canvas');
  await male(canvas, d, zeug, o);
  return new Promise((ja, nein) => canvas.toBlob((b) => (b ? ja(b) : nein(new Error('Kein Bild'))), 'image/png'));
}

/** Über das Menü des Geräts, sonst als Datei speichern. Abbrechen ist kein Fehler. */
/** Text mit Link teilen. Ohne Teilen-Menü kommt beides in die Zwischenablage. Geht auch das nicht, steht der Link in der Meldung */
export async function teileText(daten, meldung) {
  if (navigator.share) try { await navigator.share(daten); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${daten.text}\n${daten.url}`); meldung('Link kopiert'); } catch (e) { meldung(daten.url, 15000); }
}
export async function teile(blob, name, meldung, fertig = 'Bild gespeichert') {
  const daten = { files: [new File([blob], name, { type: blob.type || 'image/png' })] };
  if (navigator.share && navigator.canShare && navigator.canShare(daten)) {
    try { await navigator.share(daten); return; } catch (e) { if (e.name === 'AbortError') return; }   // sonst unten speichern
  }
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  meldung(fertig);
}
