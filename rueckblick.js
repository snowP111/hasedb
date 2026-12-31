/* HaseBau – Rückblick auf einen Monat als Bild (1080 × 1350). Rechnung: L.rueckblick in logik.js.
 * Gezeichnet wird nur auf dem Gerät (Canvas), nichts wird hochgeladen. Nur die eigenen Werte, keine Namen. */
import * as F from './welt/formen.js?v=31';

export const BREITE = 1080, HOEHE = 1350;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Farben wie in DESIGN.md
const GRUND = '#2c1e17', ERDE = '#38281f', CREME = '#fdf6ea', ZWEITER = '#d3bda8';
const TITEL = '"Bricolage Grotesque"', TEXT = 'Figtree';
const tageWort = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** Alle Sätze an einer Stelle: fürs Bild, als Beschreibung und als Dateiname. */
export function texte(d) {
  const monat = `${MONATE[d.monat]} ${d.jahr}`, gross = d.rauchfrei === 1 ? 'rauchfreier Tag' : 'rauchfreie Tage';
  const v = d.vormonat, mehr = v ? d.rauchfrei - v.rauchfrei : 0;
  const vergleich = v && {
    wert: mehr ? `${mehr > 0 ? '+' : '−'}${tageWort(Math.abs(mehr))}` : 'gleich viele',
    zu: `${d.laufend ? 'zum gleichen Stand im' : 'zum'} ${MONATE[v.monat]}`,
  };
  return {
    monat, gross, vergleich, serie: tageWort(d.serie),
    datei: `hasebau-${d.jahr}-${String(d.monat + 1).padStart(2, '0')}.png`,
    alt: `${monat}${d.laufend ? ', bisher' : ''}: ${d.rauchfrei} ${gross}, längste Serie ${tageWort(d.serie)}${vergleich ? `, ${vergleich.wert} ${vergleich.zu}` : ''}.`,
  };
}

/** Schrift setzen und so weit verkleinern, bis der Text in die Breite passt. */
function schreibe(c, text, x, y, { groesse, breite, gewicht = 700, familie = TITEL, farbe = CREME, mitte = false }) {
  let g = groesse;
  do { c.font = `${gewicht} ${g}px ${familie}, sans-serif`; } while (c.measureText(text).width > breite && --g > 12);
  c.fillStyle = farbe; c.textAlign = mitte ? 'center' : 'left'; c.textBaseline = 'alphabetic'; c.fillText(text, x, y);
}
/** Runde Fläche; fuellung = Farbe oder [oben, unten]. */
function flaeche(c, x, y, b, h, r, fuellung) {
  if (Array.isArray(fuellung)) { const v = c.createLinearGradient(0, y, 0, y + h); v.addColorStop(0, fuellung[0]); v.addColorStop(1, fuellung[1]); c.fillStyle = v; } else c.fillStyle = fuellung;
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + b, y, x + b, y + h, r); c.arcTo(x + b, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + b, y, r);
  c.closePath(); c.fill();
}

const FELD = { frei: [CREME, '#ead8c3'], rauch: ['#83604a', '#6b4b38'], offen: GRUND, zukunft: 'rgb(44 30 23 / .45)' };
const ZAHL = { frei: GRUND, rauch: CREME, offen: ZWEITER, zukunft: '#7d6757' };

function kalender(c, d, y, hoehe) {
  const x = 72, b = BREITE - 2 * x, innen = 32, luecke = 12;
  flaeche(c, x, y, b, hoehe, 48, ERDE);
  const bf = (b - 2 * innen - 6 * luecke) / 7, zeilen = Math.ceil((d.versatz + d.felder.length) / 7);
  const oben = y + 76, hf = Math.min(84, (hoehe - 76 - innen - (zeilen - 1) * luecke) / zeilen);
  const start = oben + (hoehe - 76 - innen - zeilen * hf - (zeilen - 1) * luecke) / 2;   // kurze Monate mittig
  ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((w, i) => schreibe(c, w, x + innen + i * (bf + luecke) + bf / 2, y + 52, { groesse: 26, breite: bf, gewicht: 600, familie: TEXT, farbe: ZWEITER, mitte: true }));
  d.felder.forEach((art, i) => {
    const p = d.versatz + i, fx = x + innen + (p % 7) * (bf + luecke), fy = start + Math.floor(p / 7) * (hf + luecke);
    flaeche(c, fx, fy, bf, hf, Math.min(28, hf / 2), FELD[art]);
    schreibe(c, String(i + 1), fx + bf / 2, fy + hf / 2 + 10, { groesse: 28, breite: bf - 12, gewicht: art === 'frei' ? 800 : 500, familie: TEXT, farbe: ZAHL[art], mitte: true });
  });
}

/** Snoop als eigenständiges Bild: Die Verläufe liegen sonst in der Seite und müssen hier mit hinein. */
function snoopBild(haltung, zeug) {
  const defs = F.VERLAEUFE.slice(F.VERLAEUFE.indexOf('<defs>'), F.VERLAEUFE.lastIndexOf('</svg>'));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="754" viewBox="0 0 512 754">${defs}${F.snoop(haltung, zeug).bild}</svg>`;
  return new Promise((ja, nein) => { const i = new Image(); i.onload = () => ja(i); i.onerror = () => nein(new Error('Snoop lädt nicht')); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}

export async function male(canvas, d, zeug) {
  const t = texte(d);
  // Erst die Schriften, sonst zeichnet Canvas still mit der Ersatzschrift
  const laden = [`700 100px ${TITEL}`, `500 30px ${TEXT}`, `600 30px ${TEXT}`, `800 30px ${TEXT}`].map((s) => document.fonts.load(s));
  const besser = d.vormonat && d.rauchfrei > d.vormonat.rauchfrei;
  const [snoop] = await Promise.all([snoopBild(besser ? 'feiert' : d.rauchfrei ? 'frei' : 'offen', zeug), ...laden]);

  canvas.width = BREITE; canvas.height = HOEHE;
  const c = canvas.getContext('2d');
  c.fillStyle = GRUND; c.fillRect(0, 0, BREITE, HOEHE);

  schreibe(c, t.monat, 72, 138, { groesse: 82, breite: BREITE - 144 });
  schreibe(c, d.laufend ? 'bisher' : 'Rückblick', 72, 192, { groesse: 36, breite: 500, gewicht: 600, familie: TEXT, farbe: ZWEITER });

  schreibe(c, String(d.rauchfrei), 66, 478, { groesse: 300, breite: 560 });
  schreibe(c, t.gross, 72, 558, { groesse: 52, breite: 560 });
  // Snoop steht auf seinem weichen Schatten, rechts neben der Zahl
  c.fillStyle = 'rgb(28 17 11 / .45)'; c.beginPath(); c.ellipse(846, 584, 150, 22, 0, 0, 2 * Math.PI); c.fill();
  c.drawImage(snoop, 684, 162, 292, 430);

  const chips = [['Längste Serie', t.serie]];
  if (t.vergleich) chips.push([t.vergleich.zu, t.vergleich.wert]);
  const luecke = 24, breite = (BREITE - 144 - (chips.length - 1) * luecke) / chips.length;
  chips.forEach(([oben, wert], i) => {
    const x = 72 + i * (breite + luecke);
    flaeche(c, x, 618, breite, 140, 44, ERDE);
    schreibe(c, oben, x + 36, 668, { groesse: 30, breite: breite - 72, gewicht: 600, familie: TEXT, farbe: ZWEITER });
    schreibe(c, wert, x + 36, 730, { groesse: 52, breite: breite - 72 });
  });

  kalender(c, d, 782, 476);

  // Legende und Absender
  let x = 72;
  for (const [art, wort] of [['frei', 'rauchfrei'], ['rauch', 'geraucht']]) {
    flaeche(c, x, 1288, 30, 30, 12, FELD[art]);
    schreibe(c, wort, x + 42, 1313, { groesse: 28, breite: 200, gewicht: 600, familie: TEXT, farbe: ZWEITER });
    x += 42 + c.measureText(wort).width + 36;
  }
  c.textAlign = 'right'; c.font = `700 34px ${TITEL}, sans-serif`; c.fillStyle = ZWEITER; c.fillText('HaseBau', BREITE - 72, 1314);
}

export async function bildAlsPng(d, zeug) {
  const canvas = document.createElement('canvas');
  await male(canvas, d, zeug);
  return new Promise((ja, nein) => canvas.toBlob((b) => (b ? ja(b) : nein(new Error('Kein Bild'))), 'image/png'));
}

/** Über das Menü des Geräts, sonst als Datei speichern. Abbrechen ist kein Fehler. */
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
