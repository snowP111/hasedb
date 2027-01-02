// Tests für laden.js: Stand aus Tabellen und aus stand_laden sind gleich, nur Geändertes wird übertragen, Ausgetretene verschwinden. Aufruf: node tests/laden.test.mjs
// Ob die Zahlen aus der Datenbank stimmen, prüft banden-laden-sql.test.mjs.
import fs from 'node:fs';
import { Nachbau, RUFE, LUCAS, PATONG } from './nachbau.mjs';
import { ausTabellen, ausStand, kennt, ortSichtbar } from '../laden.js';
let gut = 0, schlecht = 0; const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const lies = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sort = (o) => (Array.isArray(o) ? o.map(sort) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sort(o[k])])) : o), gleich = (a, b) => JSON.stringify(sort(a)) === JSON.stringify(sort(b));
const DRITTE = '33333333-3333-4333-8333-333333333333';

// Der Nachbau kennt dieselben Funktionen mit denselben Angaben wie das SQL, und die App ruft nur solche
const sql = lies('supabase/umbau-banden.sql') + lies('supabase/umbau-anstupsen.sql');
for (const [f, a] of Object.entries(RUFE)) { const m = sql.match(new RegExp(`create or replace function public\\.${f}\\(([^]*?)\\)\\s*returns`)); ok('SQL: ' + f, !!m && gleich([...m[1].matchAll(/\bp_\w+/g)].map((x) => x[0]), a), m && m[1]); }
for (const m of lies('app.js').matchAll(/rpc\('(\w+)'(?:, \{([^}]*)\})?/g)) if (m[1] !== 'challenge_starten') ok('App ruft ' + m[1], !!RUFE[m[1]] && [...(m[2] || '').matchAll(/(p_\w+):/g)].every((x) => RUFE[m[1]].includes(x[1])), m[2]);

const DB = new Nachbau({ hases: [{ id: 1, name: 'A', thc: 20, terpene: '', bestrahlt: null }, { id: 2, name: 'B', thc: null, terpene: '', bestrahlt: true }], reviews: [{ hase_id: 1, user_id: LUCAS, text: 'gut', geaendert: null }, { hase_id: 2, user_id: PATONG, text: ' ', geaendert: null }],
  profile: [{ user_id: LUCAS, name: 'L', gruppe: LUCAS, snoop: 'hut' }, { user_id: PATONG, name: 'P', gruppe: LUCAS, snoop: null }, { user_id: DRITTE, name: 'D', gruppe: DRITTE, snoop: null }], challenges: [] });
DB.banden = [{ id: 'b', name: 'Unsere Bande', zeichen: 'pfote', leitung: LUCAS, mitglieder: [LUCAS, PATONG, DRITTE], code: 'ABCDEFGHJK' }];
DB.setz(LUCAS, '2027-01-01', 2); DB.setz(PATONG, '2027-01-01', 0); DB.setz(DRITTE, '2026-12-31', 1); DB.setzArt(PATONG, 'bier', '2027-01-01', 3); DB.verfolge(LUCAS, 'gras', true, 5); DB.verfolge(PATONG, 'bier', true, 2.5); DB.ziele = [{ user_id: PATONG, art: 'bier', ab: '2026-12-01', ziel: 'hoechstens', grenze: 2 }];
const ruf = (wer, basis) => DB.ruf('stand_laden', wer, { p_kennt: kennt(basis) }), hole = (wer, basis) => JSON.parse(ruf(wer, basis).text);

// Derselbe Stand auf beiden Wegen, außer fremden Preisen
const T = DB.tabellen, zeilen = (l, felder) => [...l].map(([k, anzahl]) => ({ ...Object.fromEntries(k.split('|').map((w, i) => [felder[i], w])), anzahl }));
const alt = ausTabellen({ hases: T.hases, reviews: T.reviews, rauchtage: zeilen(DB.tage, ['user_id', 'datum']), profile: T.profile, zubehoer: T.profile, challenges: [], challengeFehlt: false, alleArten: true,
  mehr: { zaehltage: zeilen(DB.arten, ['user_id', 'datum', 'art']), gewohnheiten: DB.wahl, ziele: DB.ziele } });
let e = ausStand(hole(LUCAS), null);
{ const { bande, orteVon, ...neu } = structuredClone(e.stand); ok('beide Wege: gleicher Stand', !gleich(neu, alt) && (() => { const a = structuredClone(alt); a.mehr.gewohnheiten[PATONG].bier.preis = null; return gleich(neu, a); })(), JSON.stringify(neu).slice(0, 300)); ok('Bande und Orte-Rechte dabei', bande.name === 'Unsere Bande' && orteVon.leute.length === 3 && orteVon.gruppe.length === 2); }
ok('fremder Preis kommt nicht, der eigene schon', e.stand.mehr.gewohnheiten[PATONG].bier.preis === null && e.stand.mehr.gewohnheiten[LUCAS].gras.preis === 5);

// Nur Geändertes
const erste = structuredClone(e); let a = hole(LUCAS, e.basis);
ok('nichts neu: nur Marken', Object.values(a.personen).every((x) => gleich(Object.keys(x), ['marke'])) && !a.sorten.hases && JSON.stringify(a).length < JSON.stringify(hole(LUCAS)).length / 2);
let f = ausStand(a, e.basis); ok('nichts neu: derselbe Stand', gleich(f.stand, erste.stand));
f.stand.tage[LUCAS]['2027-01-01'] = 99; f.stand.hases[0].name = 'X'; f.stand.hases[0].reviews.length = 0; f.stand.profile[PATONG] = 'X'; f.stand.mehr.ziele[PATONG].bier[0].grenze = 9;
ok('Änderungen der App am Stand treffen die Basis nicht', gleich(ausStand(hole(LUCAS, f.basis), f.basis).stand, erste.stand));
DB.setz(PATONG, '2027-01-01', 4); a = hole(LUCAS, e.basis); ok('eine Person neu: nur sie kommt ganz', 'tage' in a.personen[PATONG] && !('tage' in a.personen[DRITTE]) && !('tage' in a.personen[LUCAS]));
e = ausStand(a, e.basis); ok('eine Person neu: steht da', e.stand.tage[PATONG]['2027-01-01'] === 4 && e.stand.tage[DRITTE]['2026-12-31'] === 1);
ok('Marke passt nicht zur Basis: neu laden', ausStand(a, null) === null && ausStand({ ...a, personen: { ...a.personen, [LUCAS]: { marke: 'x' } } }, e.basis) === null && ausStand({ ...a, sorten: { marke: 'x' } }, e.basis) === null);

// Austritt: beim nächsten Laden ist nichts mehr von den anderen da
DB.ruf('bande_verlassen', DRITTE, {}); e = ausStand(hole(LUCAS, e.basis), e.basis);
ok('jemand tritt aus: ganz weg', !JSON.stringify(e).includes(DRITTE) && e.stand.orteVon.leute.length === 2);
e = ausStand(hole(DRITTE), null); ok('ohne Bande: nur ich', gleich(Object.keys(e.stand.profile), [DRITTE]) && e.stand.bande === null && !JSON.stringify(e.stand.tage).includes(LUCAS) && e.stand.mehr !== null);
ok('ohne Anmeldung nichts', ruf(null).status === 401); DB.banden = null; ok('Umbau fehlt: PGRST202', ruf(LUCAS).status === 404 && JSON.parse(ruf(LUCAS).text).code === 'PGRST202');

// Person ohne Profilzeile und Übertrag
const roh = (o) => ({ name: null, gruppe: null, snoop: null, tage: null, gewohnheiten: null, ziele: null, vor: null, praegt: null, marke: 'm', ...o }), leer = { sorten: { hases: [], reviews: [], marke: 's' }, challenges: [], gruppe: ['ich'], bande: null };
e = ausStand({ ...leer, personen: { ich: roh({}), a: roh({ name: 'A', gruppe: 'a', vor: { gras: { bis: 'x', serie: 1, rekord: 2, woche: [] } }, praegt: { bis: 'x', art: 'gras' } }) } }, null).stand;
ok('ohne Profil: kein Name, kein Absturz', !('ich' in e.profile) && !('ich' in e.gruppe)); ok('nur ältere Einträge: gehört weiter in den Vergleich', gleich(e.tage.a, {}) && e.vor.a.gras.rekord === 2 && e.praegt.a.art === 'gras');

// Gemerkte Orte
const von = { leute: ['ich', 'b'], gruppe: ['ich', 'g'] };
for (const [n, o, soll] of [['eigener', { user_id: 'ich' }, true], ['privat, gleiche Sortenliste', { user_id: 'g', geteilt: false }, true], ['für die Bande', { user_id: 'b', geteilt: true }, true], ['privat aus der Bande', { user_id: 'b', geteilt: false }, false], ['von Ausgetretenen', { user_id: 'x', geteilt: true }, false]]) ok('Ort ' + n, ortSichtbar(o, 'ich', von) === soll);
ok('Ort: ohne Umbau bleibt alles', ortSichtbar({ user_id: 'x' }, 'ich', undefined));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
