// Entwurf Vergleich – erfundene Daten. Gerechnet wird mit logik.js (vergleich, challenge), damit Serie und freie Tage so zählen wie in der App.
import { wurf } from '../welt/formen.js?v=35';
import { ALLE } from '../arten.js?v=35';
const L = window.Logik;
/** Fester Tag, damit jedes Bild gleich aussieht: Donnerstag, 21. Januar 2027 */
export const HEUTE = new Date(2027, 0, 21), H_ISO = L.iso(HEUTE), ICH = 'ich';
export const vorTagen = (i) => L.plusIso(H_ISO, -i);

const NAMEN = ['Mira', 'Jonas', 'Tarik', 'Ben', 'Mara', 'Ida', 'Emre', 'Lotte', 'Nils', 'Aylin', 'Paul', 'Selma', 'Finn', 'Greta', 'Milan', 'Zoe', 'Karim', 'Hanna', 'Oskar', 'Leyla', 'Theo', 'Nora', 'Can', 'Frieda', 'Luis', 'Yuna', 'Anton', 'Elif', 'Jakob'];
const LANG = ['Maximiliane-Charlotte von Hohenberg', 'Bartholomäus Wieczorkowski', 'DachterrassenKaterMitMütze99', 'Anna-Lena Schmidt-Rottluff', 'Konstantinos Papadopoulos', 'Wilhelmine-Auguste', 'Abdurrahman Yıldırımoğlu'];
const ZEUG = ['', 'krone', 'brille', 'schal', 'muetze', 'fliege', 'zylinder'];
/** Wie oft frei (je Art), wie oft fehlt ein Eintrag. Die ersten drei stehen auch in der Bande zu viert */
const ART = { Mira: [0.84, 0.01], Tarik: [0.7, 0.06], Jonas: [0.34, 0.16] };
const LEER = ['Ida', 'Karim', 'Can'];

function tage(nr, quote, luecke, menge) {
  const w = wurf(nr), t = {};
  for (let i = 0; i < 120; i++) { const a = w(), b = w(), c = w(); if (b < luecke) continue; t[vorTagen(i)] = a < quote ? 0 : 1 + Math.floor(c * menge); }
  return t;
}
/** Gleichstand: dieselben Tage, innerhalb von 7, 30 und 90 Tagen gespiegelt. So stimmt er in jedem Zeitraum und sieht trotzdem anders aus */
const gespiegelt = (t) => Object.fromEntries([[0, 7], [7, 30], [30, 90], [90, 120]].flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => [vorTagen(a + i), t[vorTagen(b - 1 - i)]])).filter(([, x]) => x !== undefined));

/** Die Bande mit n Personen in der Reihenfolge, in der sie dazukamen. lage: '' · leer · lang · gleich */
export function bande(n, lage) {
  const andere = NAMEN.slice(0, n - 1).map((name, i) => {
    const w = wurf(i + 21), [q, l] = ART[name] || [0.2 + w() * 0.62, w() * 0.22], leer = (LEER.includes(name) && n > 4) || (lage === 'leer' && name === 'Jonas');
    return { id: 'p' + i, name: lage === 'lang' && i < LANG.length ? LANG[i] : name, fell: i, zeug: ZEUG[(i * 3 + 1) % 7], leitung: i === 0,
      arten: ALLE.filter((a, k) => n < 5 || a === 'gras' || (i * 5 + k * 3) % 7 < 5),
      tage: Object.fromEntries(ALLE.map((a, k) => [a, leer ? {} : tage(i * 7 + k + 3, Math.min(0.97, q + (k - 1) * 0.07), l, a === 'zigaretten' ? 9 : 4)])) };
  });
  const ich = { id: ICH, name: 'Du', zeug: 'schal', leitung: n === 1, arten: ALLE, tage: Object.fromEntries(ALLE.map((a, k) => [a, tage(453 + k, 0.56, 0.03, a === 'zigaretten' ? 8 : 3)])) };
  if (lage === 'gleich') {
    if (andere[2]) andere[2].tage = Object.fromEntries(ALLE.map((a) => [a, gespiegelt(andere[0].tage[a])]));
    if (andere[1]) andere[1].tage = Object.fromEntries(ALLE.map((a) => [a, gespiegelt(ich.tage[a])]));
  }
  ich.leitung = true; if (andere[0]) andere[0].leitung = false;   // im Entwurf leitest du, sonst gäbe es beim Verwalten nichts zu sehen
  andere.splice(Math.floor(n * 0.6), 0, ich);
  return { name: lage === 'lang' ? 'Die Nachtschwärmer vom dritten Hinterhof' : 'Kellerkatzen', zeichen: 'pfote', code: 'MAUZ-27', leute: andere };
}

/** Stand einer Art im Zeitraum. Platz nur nach freien Tagen: gleiche Zahl, gleicher Platz. Ohne Einträge gibt es keinen Platz */
export function stand(b, art, n) {
  const ps = b.leute.filter((p) => p.arten.includes(art)), v = L.vergleich(ps.map((p) => ({ tage: p.tage[art] })), n, HEUTE);
  const alle = ps.map((p, i) => ({ ...p, du: p.id === ICH, frei: v.rauchfrei[i], da: v.eingetragen[i], serie: v.serien[i], summe: v.summen[i], n,
    reihe: v.tage.map((t) => t.werte[i]), stock: b.leute.indexOf(p) + 1 }));
  const mit = alle.filter((p) => p.da).sort((x, y) => y.frei - x.frei || y.da - x.da || y.serie - x.serie || x.name.localeCompare(y.name, 'de'));
  mit.forEach((p, i) => { p.platz = i && mit[i - 1].frei === p.frei ? mit[i - 1].platz : i + 1; });
  for (const p of mit) p.geteilt = mit.filter((x) => x.platz === p.platz).length > 1;
  // Gemeinsames Ziel: freie Tage aller im laufenden Monat, je Art für sich (nichts zählt über Arten zusammen)
  const monat = ps.reduce((s, p) => s + Array.from({ length: HEUTE.getDate() }, (_, i) => p.tage[art][vorTagen(i)]).filter((x) => x === 0).length, 0);
  return { alle, mit, ohne: alle.filter((p) => !p.da), vorn: mit.filter((p) => p.platz === 1), ich: alle.find((p) => p.du), monat, ziel: b.ziel || Math.max(10, Math.round(ps.length * 1.65) * 10), fern: b.leute.length - ps.length };
}

/** Eine laufende Bier-Challenge, Tag 5 von 14. Platz wie in der App (logik.js) */
export function challenge(b, dabei) {
  const c = { art: 'bier', beginn: vorTagen(4), dauer: 14 }, wer = b.leute.filter((p, i) => p.arten.includes('bier') && (p.id === ICH ? dabei : Object.keys(p.tage.bier).length && i % 4 !== 1));
  const s = L.challenge(c, wer.map((p) => ({ id: p.id, name: p.name, tage: p.tage.bier })), new Date(2027, 0, 21, 15));
  const reihe = s.reihe.map((r) => ({ ...wer.find((p) => p.id === r.id), ...r, du: r.id === ICH, geteilt: s.reihe.filter((x) => x.platz === r.platz).length > 1 }));
  return { ...c, tagNr: s.tagNr, reihe, ich: reihe.find((r) => r.du) };
}
