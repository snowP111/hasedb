// Was beim Öffnen gezeigt wird und ob jede Version einen Eintrag hat. Aufruf: node tests/neues.test.mjs
import fs from 'node:fs';
import { NEUES, wasZeigen, gesehenAus, GESEHEN } from '../neues.js';
import { rundgang, hilfe } from '../rundgang.js';
let gut = 0, schlecht = 0; const ok = (n, b, mehr = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, mehr); } }, gleich = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + ' statt ' + JSON.stringify(b));
const lies = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), version = +lies('sw.js').match(/V = '(\d+)'/)[1];

// Zur aktuellen Version gehört ein Eintrag, auch ein leerer zählt
ok(`neues.js hat einen Eintrag für Version ${version} (nichts Sichtbares: [])`, Array.isArray(NEUES[version]));
ok('kein Eintrag für eine Version, die es noch nicht gibt', Object.keys(NEUES).every((v) => +v <= version));
const html = lies('index.html') + lies('app.js') + lies('vergleich.js'), satz = (t) => /^[A-ZÄÖÜ„].*[.“]$/.test(t) && t.length <= 110;
for (const [v, l] of Object.entries(NEUES)) { ok(`${v}: höchstens drei Punkte`, l.length <= 3); for (const p of l) { ok(`${v}: vollständig`, p.rang > 0 && satz(p.text) && satz(p.dort) && ['start', 'kalender', 'vergleich', 'ich'].includes(p.ansicht), JSON.stringify(p)); ok(`${v}: ein Satz`, p.text.split(/[.!?](?= )/).length === 1); } }

// Wer sieht was
const N = { 40: [{ rang: 2, text: 'a' }, { rang: 1, text: 'b' }], 41: [], 42: [{ rang: 1, text: 'c' }, { rang: 3, text: 'd' }], 43: [{ rang: 2, text: 'e' }] }, was = (gesehen, v, eintraege) => { const r = wasZeigen({ gesehen, version: v, eintraege, neues: N }); return Array.isArray(r) ? r.map((p) => p.text).join('') : r; };
gleich('neues Konto', was(null, 43, false), 'rundgang'); gleich('Rundgang stand noch aus, inzwischen ein Eintrag', was(0, 43, true), 'rundgang');
gleich('nutzt die App schon: „Neu“, kein Rundgang', was(null, 40, true), 'ba'); gleich('eine Version', was(42, 43, true), 'e'); gleich('mehrere: das Wichtigste, Neueres zuerst, höchstens drei', was(39, 43, true), 'cbe');
gleich('leerer Eintrag: nichts', was(40, 41, true), null); gleich('schon gesehen', was(43, 43, true), null); gleich('gesehen ohne Einträge', was(43, 43, false), null); gleich('zurück auf eine alte Version', was(43, 42, true), null); gleich('ohne Version', was(null, NaN, true), null);
gleich('Gespeichertes lesen', ['40', '0', null, '', 'x', '-1', '4.5'].map(gesehenAus), [40, 0, null, null, null, null, null]); ok('je Konto', GESEHEN('a') !== GESEHEN('b'));

// Rundgang und Hilfe: kurz, je ein Ziel
for (const bande of ['da', 'allein', 'keine', 'fehlt']) {
  const lage = { bande, fenster: ['drin', 'drueber', 'offen'], serie: true, fehlt: true, woher: '' }, r = rundgang(lage);
  ok(`${bande}: fünf Schritte`, r.length === 5); gleich(`${bande}: Reihenfolge`, r.map((s) => s.ansicht), ['start', 'start', 'kalender', 'vergleich', 'ich']);
  const woerter = r.map((s) => s.text).join(' ').split(/\s+/).length; ok(`${bande}: unter einer Minute (180 Wörter je Minute, 3 s je Schritt)`, woerter / 3 + r.length * 3 < 60, woerter);
  ok(`${bande}: Gründen und Beitreten nur ohne Bande`, /Gründe.*tritt/.test(r[3].text) === (bande === 'keine'));
  for (const s of [...r, ...Object.values(hilfe).flatMap((f) => f(lage))]) ok(`${bande}: Satz und Ziel`, s.ziel && /^[A-ZÄÖÜ].*\.$/.test(s.text) && s.text.length < 190, s.text);
}
const alles = JSON.stringify(Object.values(hilfe).flatMap((f) => f({ bande: 'da', fenster: ['frei'], serie: true, fehlt: true, woher: '' })));
for (const [was, r] of Object.entries({ Uhrzeiten: /14:30 und 21:00/, 'Ausschalten löscht nichts': /Einträge bleiben/, 'woher das Aussehen kommt': /letzten 30 Tagen/, 'Bande sieht Boris': /Bande sieht mich/, Datei: /als Datei/ })) ok('aus „Ich“ weggefallen, steht im Fragezeichen: ' + was, r.test(alles));
for (const q of new Set([...alles.matchAll(/#([a-z][\w-]+)/g)].map((t) => t[1]))) ok('Stelle gibt es: #' + q, html.includes(`id="${q}"`));

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
