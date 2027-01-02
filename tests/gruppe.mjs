// Eine erfundene Bande für die Tests und Bilder zum Vergleich: n Personen mit festem Zufall, du bist LUCAS. lage: '' · gleich · lang · leer
import { datenbank, iso, LUCAS } from './browser.mjs';
import { wurf } from '../welt/formen.js';
const NAMEN = ['Mira', 'Jonas', 'Tarik', 'Ben', 'Mara', 'Ida', 'Emre', 'Lotte', 'Nils', 'Aylin', 'Paul', 'Selma', 'Finn', 'Greta', 'Milan', 'Zoe', 'Karim', 'Hanna', 'Oskar', 'Leyla', 'Theo', 'Nora', 'Can', 'Frieda', 'Luis', 'Yuna', 'Anton', 'Elif', 'Jakob', 'Romy', 'Samu', 'Tilda', 'Umut', 'Vera', 'Willi', 'Xenia', 'Yusuf', 'Zara', 'Anouk', 'Bela', 'Carla', 'Deniz', 'Edda', 'Falk', 'Gesa', 'Hugo', 'Insa', 'Jaro', 'Kaja'];
const LANG = ['Maximiliane-Charlotte von Hohenberg', 'Bartholomäus Wieczorkowski', 'DachterrassenKaterMitMütze99', 'Anna-Lena Schmidt-Rottluff', 'Konstantinos Papadopoulos', 'Wilhelmine-Auguste', 'Abdurrahman Yıldırımoğlu'], ZEUG = ['', 'krone', 'brille', 'schal', 'muetze', 'fliege', 'zylinder'];
const MEHR = { zigaretten: 9, bier: 4 }, FEST = { Mira: [0.84, 0.01], Tarik: [0.7, 0.06], Jonas: [0.34, 0.16] };
export const id = (i) => `40000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
/** o: { lage, leitung = Nummer (0 = du), ziele, ohne = zählt niemand außer dir, nurGras = Personen, die kein Bier zählen, heute = Einträge auch für heute } */
export function gruppe(n, o = {}) {
  const DB = datenbank(); DB.tage.clear(); DB.arten.clear(); DB.alleArten = true; DB.tabellen.reviews = [];
  const leute = [LUCAS, ...NAMEN.slice(0, n - 1).map((x, i) => id(i + 1))], anzahl = o.tage ?? 95;
  DB.tabellen.profile = leute.map((p, i) => ({ user_id: p, name: i ? (o.lage === 'lang' && LANG[i - 1]) || NAMEN[i - 1] : 'Lucas', gruppe: p, snoop: i ? ZEUG[(i * 3 - 2) % 7] : 'schal' }));
  leute.forEach((p, i) => {
    const w = wurf(i + 21), [q, luecke] = i ? FEST[NAMEN[i - 1]] || [0.2 + w() * 0.62, w() * 0.22] : [0.56, 0.03], leer = i && (o.leer || []).includes(i);
    for (const a of ['zigaretten', 'bier']) if (!(a === 'bier' && (o.keinBier || []).includes(i))) DB.verfolge(p, a);
    for (const [k, a] of ['gras', 'zigaretten', 'bier'].entries()) { if (leer) continue; const z = wurf(o.lage === 'gleich' && i < 3 ? 500 + k : i * 7 + k + 3); for (let t = 0; t < anzahl; t++) { const x = z(), y = z(), m = z(); if (y < (o.lage === 'gleich' ? 0 : luecke) || (!t && i % 3 === 2)) continue; const wert = x < (o.lage === 'gleich' && i < 3 ? 0.6 : (o.lage === 'gleich' ? 0.3 : q) + (k - 1) * 0.07) ? 0 : 1 + Math.floor(m * (MEHR[a] || 4)); if (a === 'gras') DB.setz(p, iso(t), wert); else DB.setzArt(p, a, iso(t), wert); } }
  });
  DB.banden = o.ohneBande ? [] : [{ id: 'b0', name: o.name || (o.lage === 'lang' ? 'Die Nachtschwärmer vom dritten Hinterhof' : 'Kellerkatzen'), zeichen: o.zeichen || 'pfote', leitung: leute[o.leitung || 0], mitglieder: leute, code: 'ABCDEFGHJK', ziele: o.ziele || [] }];
  return DB;
}
/** Eine laufende Bier-Challenge, seit vier Tagen */
export const challenge = (DB, wer, o = {}) => { DB.tabellen.challenges = [{ id: 'c1', ersteller: wer[0], beginn: iso(4), dauer: 14, art: 'bier', challenge_teilnahme: wer.map((u) => ({ user_id: u })), ...o }]; return DB; };
