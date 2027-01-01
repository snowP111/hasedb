// Tests für stand_laden (supabase/umbau-banden.sql) und laden.js: Serie, Rekord, Wochentage, Aussehen des Katers und Challenge der anderen kommen zum selben
// Ergebnis wie logik.js mit allen Einträgen. Dazu das Laden nur dessen, was sich geändert hat. Aufruf wie tests/banden-sql.test.mjs
// Mehr Zufall: … SAAT=7 RUNDEN=5 node tests/banden-laden-sql.test.mjs
import { createRequire } from 'node:module';
import { HEUTE, BANDEN, konto } from './banden-grundlage.mjs';
import { ausTabellen, ausStand, kennt, ortSichtbar } from '../laden.js';
import { verfolgte, ALLE } from '../arten.js';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE), { btree_gist } = await import(process.env.PGLITE.replace(/index\.js$/, 'contrib/btree_gist.js')), L = createRequire(import.meta.url)('../logik.js');
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; if (schlecht < 25) console.log('FEHLER:', n, String(x).slice(0, 500)); } };
const gleich = (n, ist, soll) => ok(n, JSON.stringify(ist) === JSON.stringify(soll), `${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`);
process.on('uncaughtException', (e) => { console.log('ABBRUCH:', e.message, String(e.where || '').slice(0, 300), (e.stack || '').split('\n').filter((z) => /tests\//.test(z)).join('')); process.exit(1); });
const PERSONEN = 40, ICH = konto(1), saat0 = +(process.env.SAAT || 1), runden = +(process.env.RUNDEN || 2);
const db = new PGlite({ extensions: { btree_gist } }), q = async (s, p) => (await db.query(s, p)).rows;
for (const [i, s] of HEUTE.entries()) { await db.exec(s); if (!i) await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, ${PERSONEN}) i`); }
await db.exec(BANDEN);
const als = async (wer, tu) => { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${wer}', false)`); try { return await tu(); } finally { await db.exec('reset role'); } };
const laden = (wer, basis, heute = null, arten = ALLE) => als(wer, async () => (await q('select public.stand_laden($1, $2, $3) as s', [JSON.stringify(kennt(basis)), heute, arten]))[0].s);
const heute = (await q("select (now() at time zone 'Europe/Berlin')::date::text as x"))[0].x, H = L.ausIso(heute);
const mehrReihen = async (t, sp, zeilen) => { for (let i = 0; i < zeilen.length; i += 4000) await db.query(`insert into public.${t} (${sp.join()}) select * from jsonb_to_recordset($1::jsonb) as x(${sp.map((s) => `${s} ${{ user_id: 'uuid', datum: 'date', ab: 'date', anzahl: 'int', grenze: 'int', verfolgt: 'boolean' }[s] || 'text'}`).join()})`, [JSON.stringify(zeilen.slice(i, i + 4000))]); };
const voll = async () => { const z = async (t, s, o) => q(`select ${s} from public.${t} order by ${o}`); return ausTabellen({ hases: [], reviews: [], rauchtage: await z('rauchtage', 'user_id, datum::text, anzahl', '1, 2'), profile: [], zubehoer: [], challenges: [],
  mehr: { zaehltage: await z('zaehltage', 'user_id, datum::text, art, anzahl', '1, 2, 3'), gewohnheiten: await z('gewohnheiten', 'user_id, art, verfolgt, null as preis', '1, 2'), ziele: await z('ziele', 'user_id, art, ab::text, ziel, grenze', '1, 2, 3') } }); };
const tageVon = (s, p, art) => (art === 'gras' ? s.tage : s.mehr.tage[art] || {})[p] || {};
const kater = (s, p, h) => L.aussehen(verfolgte(s.mehr.gewohnheiten[p]).map((art) => ({ art, tage: tageVon(s, p, art), ziele: (s.mehr.ziele[p] || {})[art] || [] })), h, s.praegt[p]);

const gefordert = { mitVor: 0, ohneWirkung: 0, look: new Set() };
for (let lauf = 0; lauf < runden; lauf++) {
  let z = (saat0 + lauf) * 7919; const w = () => { z = (z * 48271) % 2147483647; return z / 2147483647; }, aus = (a) => a[Math.floor(w() * a.length)];
  await db.exec('truncate public.rauchtage, public.zaehltage, public.gewohnheiten, public.ziele');
  const r = [], t = [], g = [], zi = [];
  for (let i = 1; i <= PERSONEN; i++) {
    const p = konto(i), zwilling = i % 2 === 0, lang = zwilling ? aus([150, 260, 420, 700]) : aus([5, 40, 88, 89, 90, 91, 119, 120, 121, 150, 200, 260, 420, 700]), fehlt = aus([0, 0, 0.1, 0.4, 0.8]), gleichauf = w() < 0.5, zuerst = aus(ALLE), wechsel = 95 + Math.floor((lang - 115) * w());   // Zwilling: anfangs führt eine Art, danach laufen alle gleich. Dann entscheidet allein, wer früher führte
    for (const art of ALLE) { const v = zwilling ? w() * 0.6 : w(); if (v < 0.75) g.push({ user_id: p, art, verfolgt: v < 0.62 }); for (let n = Math.floor(w() * 3); n > 0; n--) { const ziel = aus(['aufhoeren', 'hoechstens', 'keins']), ab = L.plusIso(heute, -Math.floor(w() * lang)); if (!zi.some((x) => x.user_id === p && x.art === art && x.ab === ab)) zi.push({ user_id: p, art, ab, ziel, grenze: ziel === 'hoechstens' ? 1 + Math.floor(w() * 3) : null }); } }
    const grund = w(), anteil = Object.fromEntries(ALLE.map((a) => [a, gleichauf ? grund : w()])); let pause = 0;
    for (let n = lang; n >= 0; n--) {
      if (w() < 0.02) for (const a of ALLE) anteil[a] = gleichauf ? Math.min(1, Math.max(0, grund + (w() - 0.5) * 0.3)) : aus([0, 0, 0.05, 0.3, 0.6, 1]);
      if (w() < 0.005) pause = Math.floor(w() * 50); if (pause-- > 0) continue;
      const heuteGleich = w() < grund, luecke = w() < fehlt;
      for (const a of ALLE) { if (zwilling && w() > 0.01 ? luecke : w() < fehlt) continue; const zeile = { user_id: p, datum: L.plusIso(heute, -n), anzahl: (zwilling && w() > 0.02 ? (n > wechsel ? a === zuerst : heuteGleich) : w() < anteil[a]) ? 4 : 0 }; if (a === 'gras') r.push(zeile); else t.push({ ...zeile, art: a }); }
    }
  }
  await mehrReihen('rauchtage', ['user_id', 'datum', 'anzahl'], r); await mehrReihen('zaehltage', ['user_id', 'datum', 'art', 'anzahl'], t); await mehrReihen('gewohnheiten', ['user_id', 'art', 'verfolgt'], g); await mehrReihen('ziele', ['user_id', 'art', 'ab', 'ziel', 'grenze'], zi);
  const alles = await voll(), a = await laden(ICH, null), { stand } = ausStand(a, null), look = new Set(); let mitVor = 0, ohneWirkung = 0;
  gleich('eigene Einträge vollständig', [Object.keys(stand.tage[ICH] || {}).length, Object.keys(tageVon(stand, ICH, 'bier')).length], [Object.keys(alles.tage[ICH] || {}).length, Object.keys(tageVon(alles, ICH, 'bier')).length]);
  ok('von den anderen höchstens 90 Tage', Object.entries(stand.tage).every(([p, x]) => p === ICH || Object.keys(x).every((k) => k >= L.plusIso(heute, -89))));
  // Auch an den Tagen danach, solange das Gerät ohne Netz mit diesem Stand weiterrechnet
  for (let i = 2; i <= PERSONEN; i++) for (const spaeter of [0, 1, 2, 9, 31]) {
    const p = konto(i), h = L.plusTage(H, spaeter), vor = stand.vor[p] || {};
    for (const art of ALLE) {
      const x = L.rauch(tageVon(stand, p, art), h, vor[art]), y = L.rauch(tageVon(alles, p, art), h); if (vor[art]) mitVor++;
      gleich(`Serie, Rekord, Wochentage: Lauf ${lauf}, Konto ${i}, ${art}, +${spaeter}`, [x.serie, x.rekord, x.proWochentag()], [y.serie, y.rekord, y.proWochentag()]);
    }
    const k = kater(stand, p, h), soll = kater(alles, p, h); look.add(soll.look + soll.stufe); gleich(`Kater: Lauf ${lauf}, Konto ${i}, +${spaeter}`, k, soll);
    if (JSON.stringify(kater({ ...stand, praegt: {} }, p, h)) !== JSON.stringify(soll)) ohneWirkung++;
  }
  gefordert.mitVor += mitVor; gefordert.ohneWirkung += ohneWirkung; for (const x of look) gefordert.look.add(x); if (process.env.LAUT) console.log({ lauf, mitVor, look: [...look].join(' '), 'ohne praegt falsch': ohneWirkung, zeilen: r.length + t.length });
}

// ---------------------------------------------------------------- Lange Serie, auch genau an der Grenze der 90 Tage, und wer nur ältere Einträge hat
await db.exec('truncate public.rauchtage, public.zaehltage, public.gewohnheiten, public.ziele');
const reihe = (p, von, bis, n = 0) => db.exec(`insert into public.rauchtage (user_id, datum, anzahl) select '${p}', date '${heute}' - t, ${n} from generate_series(${bis}, ${von}) t`);
await reihe(konto(2), 500, 0); await reihe(konto(3), 400, 90); await reihe(konto(4), 400, 91); await reihe(konto(4), 89, 1); await reihe(konto(5), 300, 200); await reihe(konto(6), 90, 90); await reihe(konto(7), 90, 90, 2); await reihe(konto(7), 89, 0);
{ const s = ausStand(await laden(ICH, null), null).stand, serie = (n) => { const x = L.rauch(s.tage[konto(n)] || {}, H, (s.vor[konto(n)] || {}).gras); return [x.serie, x.rekord]; };
  gleich('Serien über die Grenze', [2, 3, 4, 5, 6, 7].map(serie), [[501, 501], [0, 311], [89, 310], [0, 101], [0, 1], [90, 90]]); ok('wer nur ältere Einträge hat, steht weiter im Vergleich', konto(5) in s.tage && !(konto(9) in s.tage)); }

// ---------------------------------------------------------------- Challenge, die weit zurückliegt
await db.exec(`insert into public.challenges (ersteller, beginn, dauer, erstellt, bande) select '${konto(2)}', date '${heute}' - 300, 60, date '${heute}' - 301, id from public.banden; insert into public.challenge_teilnahme select id, x from public.challenges, unnest(array['${ICH}', '${konto(2)}', '${konto(5)}', '${konto(3)}']::uuid[]) x`);
await reihe(ICH, 290, 100, 1);
{ const roh = await laden(ICH, null), s = ausStand(roh, null).stand, al = await voll(), c = s.challenges[0], mit = (st, x) => L.challenge(c, c.challenge_teilnahme.map((p) => ({ id: p.user_id, name: '', tage: { ...(x ? (c.tage || {})[p.user_id] : {}), ...tageVon(st, p.user_id, c.art) } })), new Date());
  gleich('Ergebnis wie mit allen Einträgen', mit(s, true), mit(al)); ok('… und dafür kommen nur ihre Tage', Object.values(c.tage).every((x) => Object.keys(x).every((k) => k >= L.plusIso(heute, -300) && k < L.plusIso(heute, -240)))); ok('ohne diese Tage wäre es falsch', JSON.stringify(mit(s, false)) !== JSON.stringify(mit(al))); }

// ---------------------------------------------------------------- Nur, was sich geändert hat
await db.exec(`insert into public.profile (user_id, gruppe, name) select id, id, 'P' from auth.users on conflict do nothing; insert into public.hases (name, gruppe) values ('Eins', '${ICH}'); insert into public.reviews (hase_id, user_id, text) select id, '${ICH}', 'gut' from public.hases`);
let e = ausStand(await laden(ICH, null), null);
const weiter = async (aendern, wer, sorten = false) => { if (aendern) await db.exec(aendern); const a = await laden(ICH, e.basis), neu = ausStand(a, e.basis), ganz = ausStand(await laden(ICH, null), null); gleich('nur Geändertes kommt: ' + (aendern || 'nichts').slice(0, 60), [Object.entries(a.personen).filter(([, x]) => 'tage' in x).map(([p]) => +p.slice(-3)).sort(), !!a.sorten.hases], [wer, sorten]); gleich('… und zusammengesetzt ist es wie neu geladen', neu, ganz); e = neu; return JSON.stringify(a).length; };
const klein = await weiter('', []); ok('eine Antwort ohne Neues ist klein', klein < 9000, klein);
await weiter(`update public.rauchtage set anzahl = 3 where user_id = '${konto(2)}' and datum = '${heute}'`, [2]); await weiter(`delete from public.rauchtage where user_id = '${konto(2)}' and datum = '${heute}'`, [2]); await weiter(`insert into public.zaehltage (user_id, datum, art, anzahl) values ('${ICH}', '${heute}', 'bier', 1)`, [1]);
await weiter(`update public.rauchtage set anzahl = 1 where user_id = '${konto(3)}' and datum = date '${heute}' - 200`, [3]);   // liegt vor den 90 Tagen, ändert aber den Rekord
await weiter(`update public.profile set snoop = 'krone' where user_id = '${konto(4)}'`, [4]); await weiter(`insert into public.ziele (user_id, art, ab, ziel) values ('${konto(5)}', 'gras', '${heute}', 'aufhoeren')`, [5]); await weiter(`update public.reviews set text = 'sehr gut'`, [], true); await weiter('delete from public.reviews', [], true);
await weiter(`delete from public.bande_mitglieder where user_id = '${konto(6)}'`, []); ok('wer ausgetreten ist, fehlt ganz', !JSON.stringify(e).includes(konto(6))); await weiter(`insert into public.bande_mitglieder select id, '${konto(6)}' from public.banden`, [6]);
ok('am nächsten Tag kommen alle neu, das Fenster ist gewandert', Object.values((await laden(ICH, e.basis, L.plusIso(heute, 1))).personen).filter((x) => 'tage' in x).length >= 6); gleich('Kalendertag des Geräts höchstens einen Tag daneben', [(await laden(ICH, null, '2031-01-01')).heute, (await laden(ICH, null, '2020-01-01')).heute], [L.plusIso(heute, 1), L.plusIso(heute, -1)]);
ok('passt die Antwort nicht zu dem, was das Gerät hat: neu laden', ausStand(await laden(ICH, e.basis), null) === null); ok('kaputte Angaben stören nicht', ausStand(await als(ICH, async () => (await q(`select public.stand_laden('{"x": 1, "sorten": [2]}') s`))[0].s), null) !== null);
// ---------------------------------------------------------------- Gemerkte Orte
const von = { leute: ['a', 'b'], gruppe: ['a', 'c'] }, o = (user_id, geteilt) => ortSichtbar({ user_id, geteilt }, 'a', von); gleich('Orte: eigene, geteilte der Bande, alle der Sortengruppe', [o('a', false), o('b', true), o('b', false), o('c', false), o('d', true)], [true, true, false, true, false]); ok('ohne neues SQL bleibt alles', ortSichtbar({ user_id: 'd', geteilt: true }, 'a', undefined));
ok('die Daten fordern die Regeln wirklich', gefordert.mitVor > 200 && gefordert.look.size >= 6 && gefordert.ohneWirkung >= 5, `${gefordert.mitVor} ${gefordert.ohneWirkung} ${[...gefordert.look]}`);   // über alle Läufe: In einem einzelnen kann der Zufall sie auslassen
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`);
process.exit(schlecht ? 1 : 0);
