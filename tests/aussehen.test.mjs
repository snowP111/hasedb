// Tests für Boris' Aussehen: die Rechnung über 30 Tage (aussehen in logik.js) mit Grenzfällen, die Zeichnung jeder Stufe und die Worte dazu.  Aufruf: node tests/aussehen.test.mjs
import { createRequire } from 'node:module';
import { kater, katerSvg, HALTUNGEN, ZUBEHOER, FREMD, beschreibe, woher } from '../welt/figur.js';
const L = createRequire(import.meta.url)('../logik.js');
let gut = 0, schlecht = 0; const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const H = new Date(2027, 2, 31), tag = (i) => L.iso(L.plusTage(H, -i)), HOCH3 = [{ ab: '2020-01-01', ziel: 'hoechstens', grenze: 3 }], WEG = [{ ab: '2020-01-01', ziel: 'aufhoeren', grenze: null }];
/** Tage als Text, der letzte ist heute: 0 = frei, Zahl = Anzahl, - = offen */
const tage = (t) => Object.fromEntries([...t].map((c, i) => [tag(t.length - 1 - i), c]).filter((x) => x[1] !== '-').map(([k, c]) => [k, +c]));
const art = (a, t, ziele = []) => ({ art: a, tage: tage(t), ziele }), kurz = (a) => a.look + a.stufe + (a.augen ? '/' + a.augen : ''), wie = (...a) => kurz(L.aussehen(a, H)), mal = (c, n) => c.repeat(n), soll = (n, ist, s) => ok(n, ist === s, `${ist} statt ${s}`);
const teil = (schlechte, n) => mal('5', schlechte) + mal('0', n - schlechte);

// Wenige Tage, offene Tage
soll('ohne Einträge', wie(art('bier', '')), '0'); soll('ohne Arten', wie(), '0'); soll('6 Tage Bier: wie immer', wie(art('bier', mal('5', 6))), '0'); soll('6 freie Tage: wie immer', wie(art('bier', mal('0', 6))), '0');
soll('7 freie Tage: erster Glanz', wie(art('bier', mal('0', 7))), 'fit1'); soll('9 Tage Bier: noch nichts', wie(art('bier', mal('5', 9))), '0');
[[10, 1], [11, 2], [12, 3], [30, 3]].forEach(([n, s]) => soll(`${n} Tage Bier`, wie(art('bier', mal('5', n))), 'bier' + s));
soll('offene Tage zählen nicht mit', wie(art('bier', '5-----5----5-5--5-5-5-5-5-5-5-')), 'bier2'); soll('nur die letzten 30 Tage', wie(art('bier', mal('5', 40) + mal('-', 30))), '0'); soll('… auf den Tag genau', wie(art('bier', mal('5', 12) + mal('-', 18))), 'bier3'); soll('… einer fällt heraus', wie(art('bier', mal('5', 12) + mal('-', 19))), 'bier2');
soll('Einträge in der Zukunft zählen nicht', kurz(L.aussehen([{ art: 'bier', ziele: [], tage: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [tag(-1 - i), 5])) }], H)), '0');
// Grenzen des Anteils bei 28 Tagen: 25, 50 und 75 %
[[6, '0'], [7, 'bier1'], [13, 'bier1'], [14, 'bier2'], [20, 'bier2'], [21, 'bier3'], [28, 'bier3']].forEach(([s, w]) => soll(`${s} von 28`, wie(art('bier', teil(s, 28))), w));
// Was geschafft heißt
soll('in der Grenze ist geschafft', wie(art('bier', mal('3', 29), HOCH3)), 'fit3'); soll('darüber nicht', wie(art('bier', mal('4', 30), HOCH3)), 'bier3'); soll('ohne Ziel zählt nur frei', wie(art('bier', mal('1', 30))), 'bier3'); soll('ganz aufhören: eine ist nicht geschafft', wie(art('bier', mal('1', 30), WEG)), 'bier3');
soll('das Ziel gilt ab seinem Tag', wie(art('bier', mal('2', 30), [{ ab: tag(14), ziel: 'hoechstens', grenze: 2 }])), 'bier2'); soll('Ziel wieder abgeschaltet', wie(art('bier', mal('2', 30), [{ ab: '2020-01-01', ziel: 'hoechstens', grenze: 2 }, { ab: tag(6), ziel: 'keins', grenze: null }])), '0');
soll('heute in der Grenze zählt noch nicht', wie(art('bier', mal('0', 6) + '3', HOCH3)), '0'); soll('… frei ohne Grenze schon', wie(art('bier', mal('0', 7))), 'fit1'); soll('heute über der Grenze zählt sofort', wie(art('bier', mal('5', 9) + '4', HOCH3)), 'bier1');
// Glanz: 7, 14, 21 Tage, ein Ausrutscher kostet eine Stufe
[[13, 1], [14, 2], [20, 2], [21, 3], [30, 3]].forEach(([n, s]) => soll(`${n} freie Tage`, wie(art('bier', mal('0', n))), 'fit' + s)); soll('ein Ausrutscher nach 29 Tagen', wie(art('bier', mal('0', 29) + '5')), 'fit2'); soll('zwei', wie(art('bier', mal('0', 28) + '55')), 'fit1'); soll('drei', wie(art('bier', mal('0', 27) + '555')), '0');
soll('Glanz nur, wenn es bei jeder Art läuft', wie(art('gras', mal('0', 30)), art('bier', mal('0', 24) + '500000')), 'fit2'); soll('eine Art mit wenigen Einträgen nimmt ihn nicht', wie(art('gras', mal('0', 30)), art('bier', '5-5-5')), 'fit3');
// Mehrere Arten: nur der höchste Anteil, nichts zusammengezählt
soll('die Art mit dem höchsten Anteil prägt', wie(art('gras', mal('0', 30)), art('zigaretten', teil(10, 30)), art('bier', teil(20, 30))), 'bier2'); soll('dreimal 20 % sind nicht 60 %', wie(art('gras', teil(6, 30)), art('zigaretten', teil(6, 30)), art('bier', teil(6, 30))), '0');
soll('Gleichstand: feste Reihenfolge', wie(art('zigaretten', mal('5', 30)), art('bier', mal('5', 30))), 'zigaretten3'); soll('… mit Gras zuerst', kurz({ ...L.aussehen([art('gras', mal('5', 30)), art('bier', mal('5', 30))], H) }), 'gras3/3');
soll('7 Einträge überstimmen keine 30', wie(art('zigaretten', teil(20, 30)), art('bier', mal('5', 7))), 'zigaretten2');
// Kein Hin und Her: erst bei zwei Tagen Vorsprung
const Z15 = '555555555555555' + mal('0', 15); soll('ein Tag Vorsprung reicht nicht', wie(art('zigaretten', Z15), art('bier', mal('5', 14) + mal('0', 14) + '55')), 'zigaretten2'); soll('zwei Tage reichen', wie(art('zigaretten', Z15), art('bier', mal('5', 14) + mal('0', 13) + '555')), 'bier2');
{ const a = art('zigaretten', mal('50', 30)), b = art('bier', mal('05', 30)), sicht = []; for (let i = 20; i >= 0; i--) sicht.push(L.aussehen([a, b], L.plusTage(H, -i)).look); ok('immer abwechselnd: bleibt bei einer Art', new Set(sicht).size === 1, sicht.join()); }
ok('die Reihenfolge der Einträge ist egal', JSON.stringify(L.aussehen([{ art: 'bier', ziele: [], tage: Object.fromEntries(Object.entries(tage(teil(20, 30))).reverse()) }], H)) === JSON.stringify(L.aussehen([art('bier', teil(20, 30))], H)));
{ const a = [art('gras', teil(9, 30)), art('bier', teil(12, 30), HOCH3)], v = JSON.stringify(a); L.aussehen(a, H); ok('ändert nichts an den Einträgen', JSON.stringify(a) === v); }
// Heute Gras: mindestens Stufe 1 der roten Augen, nur heute
soll('heute Gras, sonst Bier', wie(art('gras', mal('0', 29) + '2'), art('bier', mal('5', 30))), 'bier3/1'); soll('heute Gras, sonst nichts', wie(art('gras', '1')), '0/1'); soll('heute Gras trotz Glanz', wie(art('gras', mal('0', 29) + '1')), 'fit2/1'); soll('morgen nicht mehr', kurz(L.aussehen([art('gras', mal('0', 29) + '1')], L.plusTage(H, 1))), 'fit2'); soll('heute rauchfrei', wie(art('gras', mal('0', 29) + '0')), 'fit3');
soll('auch in der Grenze', wie(art('gras', mal('0', 29) + '1', HOCH3)), 'fit3/1'); soll('Gras prägt schon: nicht doppelt', wie(art('gras', mal('5', 30))), 'gras3/3'); soll('wer Gras nicht verfolgt, hat keine roten Augen', wie(art('bier', mal('5', 30))), 'bier3');
// Ein einzelner Tag ändert höchstens eine Stufe: zufällige Verläufe, neuer Tag, Mitternacht, ein Tag nachgetragen oder geändert
{ let s = 4711; const z = () => (s = (s * 16807) % 2147483647) / 2147483647, zahl = (a) => (a.look === 'fit' ? a.stufe : -a.stufe), M = L.plusTage(H, 1), weit = { eintrag: 0, nacht: 0, nachtrag: 0 }, stufen = new Set();
  for (let n = 0; n < 20000; n++) { const lang = 8 + Math.floor(z() * 50), A = ['gras', 'zigaretten', 'bier'].slice(0, 1 + Math.floor(z() * 3)).map((a) => { const luecke = z() * z(), p = z() < 0.35 ? z() * 0.2 : z(), ab = z() < 0.5 ? Math.floor(z() * lang) : 0, t = {}; for (let i = lang; i > 0; i--) if (i <= lang - ab && z() >= luecke) t[tag(i)] = z() < p ? 5 : 0; return { art: a, tage: t, ziele: z() < 0.5 ? HOCH3 : [] }; });
    const B = structuredClone(A); for (const b of B) b.tage[tag(0)] = [0, 2, 5][Math.floor(z() * 3)]; const a = zahl(L.aussehen(A, H)), b = zahl(L.aussehen(B, H)), c = zahl(L.aussehen(B, M)), C = structuredClone(B), q = C[Math.floor(z() * C.length)].tage, k = tag(Math.floor(z() * 30)); if (z() < 0.3) delete q[k]; else q[k] = z() < 0.5 ? 0 : 5;
    stufen.add(b); weit.eintrag = Math.max(weit.eintrag, Math.abs(a - b)); weit.nacht = Math.max(weit.nacht, Math.abs(b - c)); weit.nachtrag = Math.max(weit.nachtrag, Math.abs(b - zahl(L.aussehen(C, H)))); }
  ok('ein Tag ändert höchstens eine Stufe', Object.values(weit).every((x) => x === 1), JSON.stringify(weit)); ok('alle sieben Stufen kommen vor', stufen.size === 7, [...stufen].join()); }
ok('mehrere Tage auf einmal dürfen mehr', wie(art('bier', mal('5', 9) + '---')) === '0' && wie(art('bier', mal('5', 12))) === 'bier3');
{ const weg = []; for (let n = 0; n <= 45; n++) { const t = (mal('5', 30) + mal('0', n)); weg.push(wie(art('bier', t))); } ok('alles geht wieder zurück, Stufe für Stufe', [...new Set(weg)].join() === 'bier3,bier2,bier1,0,fit1,fit2,fit3', [...new Set(weg)].join()); }

// Zeichnung: jede Stufe in jeder Haltung mit jedem Zubehör und jedem Fell
const LOOKS = [['', 0, 0], ...['bier', 'zigaretten', 'gras', 'fit'].flatMap((l) => [1, 2, 3].map((s) => [l, s, l === 'gras' ? s : 0])), ['bier', 3, 1], ['fit', 3, 1]], alle = new Set(); let heil = true;
for (const [look, stufe, augen] of LOOKS) for (const h of Object.keys(HALTUNGEN)) for (const zeug of ['', ...Object.keys(ZUBEHOER)]) for (const fell of [undefined, ...FREMD]) { const s = katerSvg(h, { look, stufe, augen, zeug, fell }); alle.add(s); if (/undefined|NaN|null/.test(s) || (s.match(/<g/g) || []).length !== (s.match(/<\/g>/g) || []).length || (zeug && !s.includes(`zeug-${zeug}`))) { heil = false; console.log(look, stufe, h, zeug); } }
ok('jede Kombination ist heil gezeichnet', heil);
// Im Schlaf sind die Augen zu, rote sieht man dann nicht
ok('jede Stufe sieht anders aus', alle.size === (LOOKS.length * 4 + LOOKS.length - 5) * 7 * 6, `${alle.size}`);
const augen = (h, o) => kater(h, o).match(/<g class="augen"[\s\S]*?<\/g><path[\s\S]*?<\/g>/)?.[0]; ok('rote Augen sind nicht die müden', new Set([augen('muede', {}), ...[1, 2, 3].flatMap((a) => [augen('fit', { augen: a }), augen('muede', { augen: a })])]).size === 7); ok('müde ist wach', /class="pupille"/.test(kater('muede'))); ok('keine Krümel', !/kruemel|#c98a4b/.test(kater('fit', { look: 'gras', stufe: 3, augen: 3 })));
ok('Gras ändert nur Augen und Blick', kater('fit').replace(/<g class="augen"[\s\S]*?data-m="mund-\w+">[\s\S]*?<\/g>/, '') === kater('fit', { look: 'gras', stufe: 3, augen: 3 }).replace(/<g class="augen"[\s\S]*?data-m="mund-\w+">[\s\S]*?<\/g>/, ''));
// Worte: kurz, freundlich, woher nur für den eigenen
const ER = (look, stufe, heute) => ({ look, stufe, heute });
soll('Sprachausgabe', beschreibe('muede', ER('bier', 1)), 'Boris ist müde und hat ein kleines Bäuchlein.'); soll('… wie immer', beschreibe('fragt', ER('', 0)), 'Boris fragt nach heute.'); soll('… nachts', beschreibe('fragt', ER('', 0), 'Boris', true), 'Boris fragt nach gestern.'); soll('… mit zweierlei', beschreibe('fit', ER('bier', 2, true), 'Der Kater von Ada'), 'Der Kater von Ada ist fit, hat einen runden Bauch und leicht gerötete Augen.'); soll('… schlafend keine roten Augen', beschreibe('schlaf', ER('gras', 3)), 'Boris schläft.');
soll('woher', woher(ER('bier', 1)), 'Das Bäuchlein kommt vom Bier der letzten 30 Tage.'); soll('woher, wie immer', woher(ER('', 0)), ''); soll('woher, nur heute', woher(ER('', 0, true)), 'Die roten Augen kommen vom Gras heute.');
const worte = ['bier', 'zigaretten', 'gras', 'fit'].flatMap((l) => [1, 2, 3].flatMap((s) => [woher(ER(l, s, l !== 'gras')), ...Object.keys(HALTUNGEN).map((h) => beschreibe(h, ER(l, s, l !== 'gras')))])); ok('kein Urteil, kein Ausrufezeichen', worte.every((t) => t.length < 130 && !/undefined|!|zu viel|leider|schlecht|krank|fett|dick|müsst|sollt|weniger/i.test(t)), worte.find((t) => /undefined|!|zu viel/.test(t)) || ''); ok('wer beschreibt, sagt nicht woher', worte.filter((t) => t.startsWith('Boris ')).every((t) => !/kommt|kommen|30 Tage/.test(t)));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
