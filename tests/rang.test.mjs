// Rechnung hinter dem Vergleich: Rangfolge, gemeinsames Ziel, Vorschlag und wann gefeiert wird.  Aufruf: node tests/rang.test.mjs
import { createRequire } from 'node:module';
import * as V from '../vergleich.js';
const L = createRequire(import.meta.url)('../logik.js'); let gut = 0, schlecht = 0;
const gleich = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) gut++; else { schlecht++; console.log('FEHLER:', n, '→', JSON.stringify(a), '≠', JSON.stringify(b)); } }, wahr = (n, a, x = '') => { if (a) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const H = new Date(2027, 0, 20), iso = (vor) => L.iso(new Date(2027, 0, 20 - vor));
/** werte = von heute rückwärts, null = nichts eingetragen */
const p = (name, werte, o = {}) => ({ id: name, name, zaehlt: true, ziele: [], nr: 0, tage: Object.fromEntries(werte.map((w, i) => [iso(i), w]).filter((x) => x[1] !== null)), ...o });
const namen = (l) => l.map((x) => (x ? x.name : '…'));

// Rangfolge
{ const r = V.rangfolge(L, [p('Du', [0, 0, 1, 1], { du: true }), p('A', [0, 0, 0, 1]), p('B', [1, 1, 0, 0]), p('C', [1, 1, 1, 0]), p('D', []), p('E', [0, 0], { zaehlt: false })], 7, H);
  gleich('nach freien Tagen, Gleichstand teilt den Platz', r.mit.map((x) => [x.name, x.platz, x.geteilt]), [['A', 1, false], ['Du', 2, true], ['B', 2, true], ['C', 4, false]]);
  gleich('ohne Einträge und „zählt das nicht“ stehen für sich', [namen(r.leer), namen(r.fern)], [['D'], ['E']]); gleich('ohne Einträge: kein Platz', r.leer[0].platz, undefined); }
{ const r = V.rangfolge(L, [p('Du', [null, 0, 0, 0, 0, 0, 0], { du: true }), p('A', [0, 0, 0, null, 0, 0, 0])], 7, H); gleich('heute offen fehlt noch nicht, ein vergangener Tag schon', r.mit.map((x) => [x.name, x.luecke]), [['Du', false], ['A', true]]); }
gleich('allein: kein Platz', V.rangfolge(L, [p('Du', [0], { du: true })], 7, H).mit[0].platz, 0);
gleich('auf den Türmen', [0, 1, 2, 3, 4, 5, 30].map((n) => V.aufTuermen({ length: n })), [0, 1, 2, 3, 4, 3, 3]);
{ const L30 = Array.from({ length: 27 }, (_, i) => ({ name: String(i), du: i === 15 })); gleich('gekürzt: Anfang und Nachbarn', namen(V.gekuerzt(L30, 5)), ['0', '1', '2', '3', '4', '…', '14', '15', '16', '…'].slice(0, 9)); gleich('alle', V.gekuerzt(L30, 5, true).length, 27); gleich('kurze Liste bleibt ganz', V.gekuerzt(L30.slice(0, 10), 5).length, 10); }
{ const r = V.rangfolge(L, [p('Du', [0, 0], { du: true }), p('A', [0, 0]), p('B', [0]), p('C', [1]), p('D', [2]), p('X', [1])], 7, H), t = V.tuerme(r, 'gras', { b: 90, max: 200, kb: 80 }); gleich('zwei auf Platz 1: zwei Fahnen', (t.match(/v-fahne/g) || []).length, 2); wahr('Platz 4 steht nirgends bei anderen', !/Platz [4-9]/.test(V.liste(r, 'gras', true) + t)); }
wahr('Namen sind Text', !/<img/.test(V.zeile(V.rangfolge(L, [p('<img src=x>', [0]), p('Du', [1], { du: true })], 7, H).mit[0], 'gras')));

// Fenster in den Zeilen: ohne Farbe unterscheidbar, wenige Knoten
{ const z = (w, ziele) => V.streifen(V.rangfolge(L, [p('A', w, { ziele }), p('B', [0])], w.length > 30 ? 90 : 7, H).mit.find((x) => x.name === 'A'), 'gras').match(/ d="[^"]*"/g).map((d) => d.length > 5), ziel = [{ ab: '2026-01-01', ziel: 'hoechstens', grenze: 3 }];
  const frei = z([0, 0, 0, 0, 0, 0, 0]), zu = z([5, 5, 5, 5, 5, 5, 5]), offen = z([0, null, null, null, null, null, null]), drin = z([2, 2, 2, 2, 2, 2, 2], ziel); wahr('frei, in der Grenze, nicht frei und offen sind andere Formen', new Set([frei, drin, zu, offen].map(String)).size === 4, [frei, drin, zu, offen].join(' | '));
  const voll = V.streifen(V.rangfolge(L, [p('A', Array(90).fill(0))], 90, H).mit[0], 'gras'), halb = V.streifen(V.rangfolge(L, [p('A', Array.from({ length: 90 }, (_, i) => i % 2))], 90, H).mit[0], 'gras'); wahr('90 Tage: Füllhöhe zeigt die freien Tage', voll !== halb && (voll.match(/<path/g) || []).length === 3); }

// Gemeinsames Ziel
const M = '2027-01';
{ const leute = [p('Du', [0, 0, 1]), p('A', Array(25).fill(0)), p('B', [0, 0, 0], { zaehlt: false })], g = V.gemeinsam(leute, [{ art: 'gras', monat: '2027-01-01', tage: 30 }], 'gras', M, iso(0)); gleich('nur dieser Monat, nur wer mitzählt', [g.summe, g.mit, g.ziel, g.vorschlag, g.geschafft], [22, 2, 30, false, false]);
  gleich('Ziel anderer Art oder anderen Monats gilt nicht', [V.gemeinsam(leute, [{ art: 'bier', monat: '2027-01-01', tage: 30 }, { art: 'gras', monat: '2026-12-01', tage: 9 }], 'gras', M, iso(0)).vorschlag], [true]); gleich('ausgetreten: die Tage fehlen', V.gemeinsam(leute.slice(0, 1), [], 'gras', M, iso(0)).summe, 2); }
{ const monat = (q) => Array.from({ length: 51 }, (_, i) => (i < 20 ? null : (i % 10) < q * 10 ? 0 : 1)), v = (n, q, o) => V.vorschlag(Array.from({ length: n }, (_, i) => p('P' + i, q === null ? [] : monat(q), o)), M);
  wahr('mehr Leute, größeres Ziel', v(4, 0.5) < v(12, 0.5) && v(12, 0.5) < v(30, 0.5), [v(4, 0.5), v(12, 0.5), v(30, 0.5)].join()); wahr('besserer Vormonat, größeres Ziel', v(4, 0.3) < v(4, 0.7)); wahr('immer erreichbar', [1, 2, 4, 30, 50].every((n) => v(n, 1) <= n * 31 && v(n, 1) <= 1550)); gleich('ohne Vormonat die Hälfte', v(4, null), 60);
  const mit = [...Array.from({ length: 4 }, (_, i) => p('P' + i, monat(0.5))), p('X', monat(1), { zaehlt: false })]; gleich('wer die Art nicht zählt, ändert nichts', V.vorschlag(mit, M), v(4, 0.5)); gleich('Monat davor', [V.monatDavor('2027-01'), V.monatDavor('2027-03')], ['2026-12', '2027-02']); }

// Wann gefeiert wird
{ const g = (je, ziel, vorschlag = false) => { const summe = Object.values(je).reduce((a, x) => a + x, 0); return { je, ziel, summe, vorschlag, geschafft: summe >= ziel }; }, kenn = ['a', 'b'];
  let f = V.feierPruefen(g({ a: 5, b: 4 }, 10), null, null); gleich('erster Blick: nur merken', f.los, false); f = V.feierPruefen(g({ a: 6, b: 4 }, 10), f.merke, kenn); gleich('neuer freier Tag füllt den Mond: Feier', f.los, true);
  f = V.feierPruefen(g({ a: 7, b: 4 }, 10), f.merke, kenn); gleich('nur einmal', f.los, false); f = V.feierPruefen(g({ a: 7 }, 10), f.merke, ['a']); f = V.feierPruefen(g({ a: 10 }, 10), f.merke, ['a']); gleich('nach einem Austritt nicht noch einmal', f.los, false);
  gleich('schon voll beim ersten Blick: keine Feier', V.feierPruefen(g({ a: 9, b: 9 }, 10), null, null).los, false);
  f = V.feierPruefen(g({ a: 5, b: 4, neu: 8 }, 10), { je: { a: 5, b: 4 }, aus: false }, kenn); gleich('jemand kommt dazu: Mond voll, noch keine Feier', f.los, false); gleich('beim nächsten neuen freien Tag', V.feierPruefen(g({ a: 5, b: 5, neu: 8 }, 10), f.merke, [...kenn, 'neu']).los, true); gleich('auch wenn die neue Person ihn hat', V.feierPruefen(g({ a: 5, b: 4, neu: 9 }, 10), f.merke, [...kenn, 'neu']).los, true);
  gleich('zugleich dazugekommen und ein neuer Tag, aber nur mit ihr voll: wartet', V.feierPruefen(g({ a: 6, b: 4, neu: 8 }, 15), { je: { a: 5, b: 4 }, aus: false }, kenn).los, false); gleich('Ziel gesenkt: wartet', V.feierPruefen(g({ a: 5, b: 4 }, 8), { je: { a: 5, b: 4 }, aus: false }, kenn).los, false);
  gleich('Vorschlag wird nicht gefeiert', V.feierPruefen(g({ a: 9, b: 9 }, 10, true), { je: { a: 8, b: 9 }, aus: false }, kenn).los, false); gleich('neuer Monat auf bekanntem Gerät: der erste freie Tag zählt', V.feierPruefen(g({ a: 1, b: 0 }, 1), null, kenn).los, true); }

// 50 Personen, 90 Tage: schnell genug
{ const viele = Array.from({ length: 50 }, (_, i) => p('P' + i, Array.from({ length: 90 }, (_, t) => (t * 7 + i) % 3), { du: !i })), t = performance.now(); const r = V.rangfolge(L, viele, 90, H); V.liste(r, 'gras', true); const ms = performance.now() - t; wahr('50 Personen unter 150 ms', ms < 150, ms.toFixed(0) + ' ms'); console.log(`50 Personen, 90 Tage: ${ms.toFixed(0)} ms`); }
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
