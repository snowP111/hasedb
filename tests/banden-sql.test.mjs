// Tests für supabase/umbau-banden.sql, rueckbau-banden.sql und sperre-preise.sql: vorher und nachher gleich, Rechte mit drei Banden und einer Person ohne, Beitritt, Austritt, Challenges, Mitteilungen.
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/banden-sql.test.mjs
// PGlite hat nur eine Verbindung: Der gleichzeitige Beitritt zum letzten Platz steht in tests/gleichzeitig-banden-sql.test.mjs.
import fs from 'node:fs';
import { HEUTE, BANDEN, ZURUECK, PREISE, AKTIV, konto, lies } from './banden-grundlage.mjs';
import { SQL, ALT } from './sql-grundlage.mjs';
import { ausTabellen, ausStand, kennt } from '../laden.js';
import { MOTIVE } from '../bande.js';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE), { btree_gist } = await import(process.env.PGLITE.replace(/index\.js$/, 'contrib/btree_gist.js'));
let gut = 0, schlecht = 0;
process.on('uncaughtException', (e) => { console.log('ABBRUCH:', e.code, e.message, String(e.where || '').slice(0, 300), String(e.query || '').slice(0, 300), (e.stack || '').split('\n').filter((z) => /tests\//.test(z)).slice(-2).join('')); process.exit(1); });
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, String(x).slice(0, 600)); } };
const gleich = (n, ist, soll) => { const a = JSON.stringify(ist), b = JSON.stringify(soll); let i = 0; while (i < a?.length && a[i] === b?.[i]) i++; ok(n, a === b, a === b ? '' : `${a?.slice(Math.max(0, i - 60), i + 120)}\n   statt ${b?.slice(Math.max(0, i - 60), i + 120)}`); };
let db;
const q = async (s) => (await db.query(s)).rows;
const [A, B, C, D, E, F, G, H] = Array.from({ length: 8 }, (_, i) => konto(i + 1));
async function als(wer, tu, rolle = 'authenticated') {
  await db.exec(`set role ${rolle}; select set_config('request.jwt.claim.sub', '${wer || ''}', false)`);
  try { return await (typeof tu === 'string' ? q(tu) : tu()); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)"); }
}
/** Fehlertext oder '' */
const geht = async (wer, s, rolle) => { try { await als(wer, s, rolle); return ''; } catch (e) { return `${e.code} ${e.message}`; } };
const ruf = async (wer, f) => (await als(wer, `select public.${f} as x`))[0].x;
const nein = (m) => /^42501/.test(m);
const TAG = "(now() at time zone 'Europe/Berlin')::date";
async function neueDb(n) {
  db = new PGlite({ extensions: { btree_gist } });
  for (const [i, s] of HEUTE.entries()) { await db.exec(s); if (!i) await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, timestamptz '2026-01-01' + i * interval '1 day' from generate_series(1, ${n}) i`); }
}
/** Einträge, Ziele, Orte, Sorten und Geräte für alle Konten, jedes mit eigenen Werten. Konto 1 und 2 teilen die Sortenliste wie Lucas und patong */
const fuelle = (n) => db.exec(`
  insert into public.profile (user_id, gruppe, name, snoop) select id, case when id = '${B}' then '${A}' else id end, 'Person ' || right(id::text, 2), case when right(id::text, 1) in ('1', '3') then 'krone' end from auth.users where right(id::text, 1) <> '4' on conflict do nothing;
  insert into public.rauchtage (user_id, datum, anzahl) select u.id, ${TAG} - t, (abs(hashtext(u.id::text || t)) % 4) * (abs(hashtext(t || u.id::text)) % 2) from auth.users u, generate_series(0, 200) t where abs(hashtext(u.id::text || 'da' || t)) % 10 > 1;
  insert into public.zaehltage (user_id, datum, art, anzahl) select u.id, ${TAG} - t, a, (abs(hashtext(u.id::text || t || a)) % 5) * (abs(hashtext(a || t || u.id::text)) % 2) from auth.users u, generate_series(0, 200) t, unnest(array['bier', 'zigaretten']) a where abs(hashtext(a || u.id::text || t)) % 10 > 2;
  insert into public.gewohnheiten (user_id, art, verfolgt, preis) select u.id, a, a <> 'zigaretten' or right(u.id::text, 1) = '1', 1.5 + length(a) from auth.users u, unnest(array['gras', 'bier', 'zigaretten']) a where right(u.id::text, 1) <> '2';
  insert into public.ziele (user_id, art, ab, ziel, grenze) select u.id, 'bier', ${TAG} - 40, 'hoechstens', 2 from auth.users u union all select u.id, 'bier', ${TAG} - 10, 'aufhoeren', null from auth.users u;
  insert into public.hases (name, thc, terpene, gruppe) select 'Sorte ' || right(p.user_id::text, 2) || i, 15 + i, 'Myrcen', p.gruppe from public.profile p, generate_series(1, 3) i;
  insert into public.reviews (hase_id, user_id, text) select h.id, p.user_id, 'Review ' || p.user_id || h.id from public.hases h join public.profile p on p.gruppe = h.gruppe;
  insert into public.orte (user_id, name, lat, lon, geteilt) select u.id, 'Ort ' || g || right(u.id::text, 2), 48, 11, g from auth.users u, unnest(array[true, false]) g;
  insert into public.geraete (user_id, adresse, p256dh, auth, erinnerung, challenges, seit) select id, 'https://web.push.apple.com/' || id, 'B' || repeat('x', 86), repeat('y', 22), true, true, now() - interval '9 days' from auth.users;`);

/** Genau die Abfragen von v37 in holeStand und karte.js */
const V37 = {
  hases: 'select id, name, thc, terpene, bestrahlt from public.hases order by id', reviews: 'select hase_id, user_id, text, geaendert from public.reviews order by hase_id, user_id',
  rauchtage: 'select user_id, datum::text, anzahl from public.rauchtage order by user_id, datum', profile: 'select user_id, name, gruppe from public.profile order by user_id', zubehoer: 'select user_id, snoop from public.profile order by user_id',
  challenges: `select c.id, c.ersteller, c.beginn::text, c.dauer, c.erstellt, c.auswertung, c.art, (select coalesce(jsonb_agg(jsonb_build_object('user_id', t.user_id) order by t.user_id), '[]') from public.challenge_teilnahme t where t.challenge_id = c.id) as challenge_teilnahme from public.challenges c order by erstellt desc limit 2`,
  zaehltage: 'select user_id, datum::text, art, anzahl from public.zaehltage order by user_id, datum, art', gewohnheiten: 'select user_id, art, verfolgt, preis::float from public.gewohnheiten order by user_id, art',
  ziele: 'select user_id, art, ab::text, ziel, grenze from public.ziele order by user_id, art, ab', orte: 'select * from public.orte order by erstellt, id' };
const sieht = (wer) => als(wer, async () => { const r = {}; for (const [k, s] of Object.entries(V37)) r[k] = await q(s); return r; });
const laden = (wer, basis = null, mehr = '') => als(wer, async () => (await db.query(`select public.stand_laden($1${mehr}) as s`, [JSON.stringify(kennt(basis))])).rows[0].s);
const altStand = ({ zaehltage, gewohnheiten, ziele, orte, ...r }) => ausTabellen({ ...r, mehr: { zaehltage, gewohnheiten, ziele }, challengeFehlt: false, alleArten: true });
const TABELLEN = ['rauchtage', 'zaehltage', 'gewohnheiten', 'ziele', 'profile', 'hases', 'reviews', 'orte', 'geraete', 'challenge_teilnahme', 'challenge_mitteilungen'];
const alles = async () => { const r = {}; for (const t of TABELLEN) r[t] = (await q(`select to_jsonb(x)::text as z from public.${t} x order by 1`)).map((x) => x.z); r.challenges = (await q("select (to_jsonb(x) - 'bande' - 'raum')::text as z from public.challenges x order by 1")).map((x) => x.z); r.konten = (await q('select id::text from auth.users order by 1')).map((x) => x.id); return r; };
const sortiert = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortiert(o[k])])) : Array.isArray(o) ? o.map(sortiert) : o instanceof Date ? o.toISOString() : o);

// ================================================================ Fehlt ein älterer Umbau, ändert sich nichts
{
  db = new PGlite({ extensions: { btree_gist } }); await db.exec(HEUTE[0]); let m = ''; try { await db.exec(BANDEN); } catch (e) { m = e.message; await db.exec('rollback'); }
  ok('Voraussetzung fehlt: klare Meldung', /umbau-gruppen\.sql/.test(m) && /nichts geändert/.test(m), m);
  await neueDb(1); await db.exec('alter table public.geraete drop column zuletzt_zeit'); m = ''; try { await db.exec(BANDEN); } catch (e) { m = e.message; await db.exec('rollback'); }
  ok('umbau-boris.sql fehlt: klare Meldung, keine Tabelle angelegt', /umbau-boris\.sql/.test(m) && (await q("select to_regclass('public.banden') is null as x"))[0].x, m);
}

// ================================================================ Vorher und nachher gleich: vier Konten, wie heute
await neueDb(4); await fuelle(4);
await db.exec(`insert into public.challenges (ersteller, beginn, dauer, erstellt, art) values ('${A}', ${TAG} - 130, 20, now() - interval '131 days', 'bier');
  insert into public.challenge_teilnahme select id, u from public.challenges, unnest(array['${A}', '${B}', '${C}']::uuid[]) u`);
await als(B, `select public.challenge_starten(${TAG}, 14)`); await als(A, `insert into public.challenge_teilnahme select id, '${A}' from public.challenges where beginn = ${TAG}`);
const vorher = {}, zeilen = await alles(); for (const p of [A, B, C, D]) vorher[p] = await sieht(p);
ok('der Vergleich hat Inhalt', vorher[D].rauchtage.length > 500 && vorher[D].challenges.length === 2 && vorher[A].reviews.length && vorher[C].orte.length === 5, JSON.stringify(Object.values(vorher[D]).map((x) => x.length)));
await db.exec(BANDEN);
gleich('Prüfabfrage: fünfmal true', Object.values((await q(AKTIV))[0]), [true, true, true, true, true]);
gleich('keine Zeile fehlt oder ist geändert, in keiner Tabelle', await alles(), zeilen);
for (const p of [A, B, C, D]) {
  const nach = await sieht(p); for (const k of Object.keys(V37)) gleich(`v37 sieht mit neuem SQL dasselbe wie vorher: Konto ${p.slice(-1)}, ${k}`, nach[k], vorher[p][k]);
  // Die neue App: derselbe Stand, nur bei den anderen ohne Preise und mit 90 Tagen
  const roh = await laden(p), { stand } = ausStand(roh), soll = altStand(vorher[p]), von = (await q(`select (${TAG} - 89)::text as x`))[0].x;
  for (const [u, w] of Object.entries(soll.mehr.gewohnheiten)) if (u !== p) for (const x of Object.values(w)) x.preis = null;
  const kurz = (t) => Object.fromEntries(Object.entries(t).map(([u, x]) => [u, u === p ? x : Object.fromEntries(Object.entries(x).filter(([k]) => k >= von))]));
  soll.tage = kurz(soll.tage); for (const a of Object.keys(soll.mehr.tage)) soll.mehr.tage[a] = kurz(soll.mehr.tage[a]);
  const zeit = (x) => ({ ...x, challenges: x.challenges.map(({ tage, bande, raum, ...c }) => ({ ...c, erstellt: +new Date(c.erstellt), auswertung: +new Date(c.auswertung) })), hases: x.hases.map((h) => ({ ...h, reviews: h.reviews.map((r) => ({ ...r, geaendert: +new Date(r.geaendert) })) })) });
  const { vor, praegt, bande, orteVon, ...ist } = zeit(stand), { vor: v0, praegt: p0, ...s } = zeit(soll);
  for (const k of Object.keys(s)) gleich(`v38 zeigt dasselbe: Konto ${p.slice(-1)}, ${k}`, sortiert(ist[k]), sortiert(s[k]));
  ok('fremde Preise stehen nirgends in der Antwort, die eigenen schon', Object.entries(roh.personen).every(([u, x]) => Object.values(x.gewohnheiten || {}).every((w) => (u === p) === (w.preis !== null))));
}
gleich('alle vier sind in einer Bande, Leitung hat das älteste Konto', (await q('select b.leitung, count(*)::int n from public.banden b join public.bande_mitglieder m on m.bande = b.id group by 1')), [{ leitung: A, n: 4 }]);
const code1 = (await q('select code from public.bande_codes'))[0].code;
await als(D, 'select public.bande_verlassen()'); await db.exec(BANDEN);
ok('zweiter Lauf: niemand kommt zurück, Code bleibt', (await q('select count(*)::int n from public.bande_mitglieder'))[0].n === 3 && (await q('select code from public.bande_codes'))[0].code === code1);
{ let m = ''; try { await db.exec(ZURUECK); } catch (e) { m = e.message; await db.exec('rollback'); } ok('Rückweg bricht ab, solange jemand ohne Bande ist', /Abgebrochen/.test(m) && (await q("select to_regclass('public.banden') is not null as x"))[0].x, m); }
await ruf(D, `bande_beitreten('${code1}')`);
// D war kurz weg und machte nirgends mit: Der Rückweg muss alles wie vorher zeigen
await db.exec(PREISE); await db.exec(ZURUECK);
gleich('Rückweg: keine Zeile fehlt', await alles(), zeilen);
for (const p of [A, B, C, D]) gleich('Rückweg: alle sehen dasselbe wie vorher, Konto ' + p.slice(-1), await sieht(p), vorher[p]);
gleich('Rückweg: Zeitplan alle 15 Minuten, Geheimnis noch da', await q("select schedule, command like '%vault.decrypted_secrets%' as v, (select count(*)::int from vault.secrets) as n from cron.job"), [{ schedule: '*/15 * * * *', v: true, n: 1 }]);
ok('Rückweg: starten geht wieder nur einmal', /^23P01/.test(await geht(C, `select public.challenge_starten(${TAG}, 3)`)));
const rest = await q("select proname from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'bande\\_%' or proname like 'meine\\_%' or proname like '%portion' or proname in ('stand_laden', 'preis_setzen')) and proname <> 'meine_gruppe'"); gleich('Rückweg: keine Funktion bleibt übrig', rest, []);
await db.exec(BANDEN); gleich('danach lässt sich der Umbau wieder ausführen', Object.values((await q(AKTIV))[0]), [true, true, true, true, true]);
for (const [d, n] of [['umbau-alle-arten', 'challenge_starten'], ['umbau-challenge-mitteilungen', 'challenge_belegen'], ['umbau-boris', 'geraete_belegen']]) { const f = lies(d).match(new RegExp(`create or replace function public\\.${n}\\([\\s\\S]*?\\$\\$;\\n`))[0]; ok('Rückweg enthält die Funktion wortgleich: ' + d, ZURUECK.includes(f)); }

// ================================================================ Drei Banden und eine Person ohne: A, B, C · D, E · F · G ohne
await neueDb(8); await db.exec(`delete from auth.users where id = '${H}'`); await fuelle(7); await db.exec(BANDEN);
for (const p of [D, E, F, G]) await als(p, 'select public.bande_verlassen()');
await als(D, "select public.bande_gruenden('Zweite', 'mond')"); await ruf(E, `bande_beitreten('${(await q("select code from public.bande_codes c join public.banden b on b.id = c.bande where b.name = 'Zweite'"))[0].code.toLowerCase().replace(/(.{5})/, '$1-')}')`); await als(F, "select public.bande_gruenden('Dritte', 'fisch')");
const GRUPPEN = { [A]: [A, B, C], [B]: [A, B, C], [C]: [A, B, C], [D]: [D, E], [E]: [D, E], [F]: [F], [G]: [G] }, ALLE = Object.keys(GRUPPEN);
for (const p of [A, D, F, G]) await als(p, `select public.challenge_starten(${TAG} + 1, 5, 'bier')`);
gleich('vier Challenges zur gleichen Zeit: drei Banden und eine Person allein', (await q('select count(*)::int n from public.challenges'))[0].n, 4);
ok('je Bande höchstens eine', /^23P01/.test(await geht(B, `select public.challenge_starten(${TAG} + 2, 5)`)) && /^23P01/.test(await geht(G, `select public.challenge_starten(${TAG} + 2, 5)`)));
await als(E, `insert into public.challenge_teilnahme select id, '${E}' from public.challenges`);
await db.exec(`insert into public.bande_ziele (bande, art, monat, tage) select id, 'bier', date_trunc('month', now())::date, 50 from public.banden`);
const personenIn = async (wer, t, sp = 'user_id') => [...new Set((await als(wer, `select ${sp} as u from public.${t}`)).map((x) => x.u))].sort();
for (const p of ALLE) {
  const wir = GRUPPEN[p], n = p.slice(-1);
  for (const t of ['rauchtage', 'zaehltage', 'gewohnheiten', 'ziele']) gleich(`${t}: Konto ${n} sieht nur die eigene Bande`, await personenIn(p, t), wir.filter((x) => t !== 'gewohnheiten' || x !== B));   // B hat dort keine Zeile
  gleich(`Namen und Zubehör: Konto ${n}`, await personenIn(p, 'profile'), wir.filter((x) => x !== D));
  gleich(`Geräte: Konto ${n} nur die eigenen`, await personenIn(p, 'geraete'), [p]);
  const orte = (await als(p, 'select user_id, geteilt from public.orte')).map((x) => x.user_id.slice(-1) + (x.geteilt ? 'g' : 'p')).sort(), gruppe = [A, B].includes(p) ? [A, B] : [p];
  gleich(`Orte: Konto ${n} sieht geteilte der Bande und alle der Sortengruppe`, orte, [...new Set([...wir.map((x) => x.slice(-1) + 'g'), ...gruppe.flatMap((x) => [x.slice(-1) + 'g', x.slice(-1) + 'p'])])].sort());
  gleich(`Challenges: Konto ${n}`, (await als(p, 'select ersteller from public.challenges')).map((x) => wir.includes(x.ersteller)), [true]);
  ok(`Teilnahmen: Konto ${n}`, (await personenIn(p, 'challenge_teilnahme')).every((x) => wir.includes(x)));
  const hat = p === G ? 0 : 1; gleich(`Bande, Code, Ziel: Konto ${n}`, [(await als(p, 'select * from public.banden')).length, (await als(p, 'select * from public.bande_codes')).length, (await als(p, 'select * from public.bande_ziele')).length], [hat, hat, hat]);
  gleich(`Mitglieder: Konto ${n}`, await personenIn(p, 'bande_mitglieder'), hat ? wir : []);
  const s = await laden(p); gleich(`stand_laden: Konto ${n}`, Object.keys(s.personen).sort(), wir); gleich('… Bande', s.bande ? s.bande.mitglieder.slice().sort() : null, hat ? wir : null);
  ok('… kein fremdes Konto kommt irgendwo vor', ALLE.filter((x) => !wir.includes(x) && !gruppe.includes(x)).every((x) => !JSON.stringify(s).includes(x)), n);
  // Schreiben: alles Fremde geht nicht, auch in der eigenen Bande
  for (const x of ALLE.filter((y) => y !== p).slice(0, 3)) {
    for (const t of ['rauchtage', 'zaehltage', 'ziele', 'gewohnheiten']) { const sp = { rauchtage: 'anzahl = 9', zaehltage: 'anzahl = 9', ziele: "ziel = 'keins', grenze = null", gewohnheiten: 'preis = 9' }[t]; gleich(`fremde ${t} ändern trifft nichts`, await als(p, `update public.${t} set ${sp} where user_id = '${x}' returning user_id`), []); }
    for (const t of ['rauchtage', 'zaehltage', 'orte']) gleich(`fremde ${t} löschen trifft nichts`, await als(p, `delete from public.${t} where user_id = '${x}' returning user_id`), []);
    ok('für andere eintragen: verboten', nein(await geht(p, `insert into public.rauchtage (user_id, datum, anzahl) values ('${x}', '2020-01-01', 0)`)));
  }
}
ok('Schreiben hat bei niemandem etwas geändert', !(await q("select 1 from public.rauchtage where anzahl = 9 or datum = '2020-01-01' union all select 1 from public.gewohnheiten where preis = 9")).length);
ok('fremde Challenge löschen, auch ohne Bedingung: trifft nur die eigene', await als(D, async () => { await db.exec('begin; delete from public.challenges'); await db.exec('reset role'); const n = (await q('select count(*)::int n from public.challenges'))[0].n; await db.exec('rollback'); return n === 3; }));
await db.exec(`update public.challenges set ersteller = '${G}' where ersteller = '${F}'`); await als(G, 'delete from public.challenges');
gleich('… auch nicht über einen alten Ersteller-Eintrag in einer fremden Bande', (await q(`select count(*)::int n from public.challenges where bande = (select id from public.banden where name = 'Dritte')`))[0].n, 1);
for (const t of ['banden', 'bande_mitglieder', 'bande_codes', 'bande_ziele', 'beitritt_versuche']) for (const s of [`delete from public.${t}`, `insert into public.${t} default values`, `update public.${t} set ${{ banden: "name = 'x'", bande_mitglieder: `user_id = '${G}'`, bande_codes: "code = 'AAAAAAAAAA'", bande_ziele: 'tage = 1', beitritt_versuche: 'zeit = now()' }[t]}`, `truncate public.${t}`]) ok('direkt schreiben: verboten: ' + s, nein(await geht(A, s)));
ok('Versuche liest niemand', nein(await geht(A, 'select * from public.beitritt_versuche')));

// ---------------------------------------------------------------- Ohne Anmeldung nichts
const FUNKTIONEN = (await q("select p.oid::regprocedure::text as f, p.proname as n, p.pronargs as z, p.pronargdefaults as d, p.prorettype = 'trigger'::regtype as t from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'bande%' or p.proname like 'meine%' or p.proname like 'erinnerung%' or p.proname like 'challenge%' or p.proname like 'geraete%' or p.proname in ('stand_laden', 'preis_setzen'))"));
ok('es gibt alle Funktionen', FUNKTIONEN.length >= 27, FUNKTIONEN.length);
const APP = ['stand_laden', 'challenge_starten', 'meine_banden', 'meine_leute', 'meine_gruppe', 'meine_gruppe_leute', 'meine_sorten', 'meine_challenges', 'meine_preise', 'preis_setzen', 'bande_gruenden', 'bande_ansehen', 'bande_beitreten', 'bande_verlassen', 'bande_entfernen', 'bande_leitung_abgeben', 'bande_aendern', 'bande_code_neu', 'bande_ziel_setzen'];
for (const f of FUNKTIONEN) {
  const darf = async (r) => (await q(`select has_function_privilege('${r}', '${f.f}', 'execute') as x`))[0].x;
  ok('ohne Anmeldung nicht aufrufbar: ' + f.f, !(await darf('anon'))); ok('angemeldet nur, was die App braucht: ' + f.f, (await darf('authenticated')) === APP.includes(f.n)); if (f.n !== 'meine_gruppe') ok('Server nur Mitteilungen: ' + f.f, (await darf('service_role')) === /^(geraete|challenge)_(belegen|portion)$/.test(f.n));
}
for (const f of ["bande_gruenden('x')", "bande_ansehen('x')", "bande_beitreten('x')", 'bande_verlassen()', `bande_entfernen('${B}')`, `bande_leitung_abgeben('${B}')`, "bande_aendern('x', 'mond')", 'bande_code_neu()', "bande_ziel_setzen('bier', '2027-01-01', 3)", 'stand_laden()', "preis_setzen('bier', 1)", `challenge_starten(${TAG}, 3)`]) ok('angemeldet ohne Person: ' + f, nein(await geht('', `select public.${f}`)));
for (const f of ['meine_leute', 'meine_banden', 'meine_gruppe_leute', 'meine_sorten', 'meine_challenges']) gleich(f + ' ohne Person: leer', await ruf('', f + '()'), []);
ok('keine App-Funktion nimmt ein Konto, außer als Ziel der Leitung', !(await q("select proname from pg_proc where pronamespace = 'public'::regnamespace and proname = any (array['" + APP.join("','") + "']) and pg_get_function_arguments(oid) like '%uuid%' and proname not in ('bande_entfernen', 'bande_leitung_abgeben')")).length);
ok('gruppe_von verrät nichts mehr', nein(await geht(G, `select public.gruppe_von('${A}')`)));

// ---------------------------------------------------------------- Ältere Dateien drehen nichts zurück, auch nicht als alte Kopie
const offenFuer = async () => { let n = 0; for (const t of ['rauchtage', 'zaehltage', 'gewohnheiten', 'ziele', 'profile', 'challenges', 'challenge_teilnahme', 'orte', 'reviews']) { const sp = t === 'challenges' ? 'ersteller' : 'user_id'; n += (await als(G, `select 1 from public.${t} where ${sp} <> '${G}'`)).length; } return n; };
const nurDatei = (d) => lies(d).replace(/^create extension.*$/gm, '').replace("text := 'HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN'", "text := 'geheim'");
for (const d of ['umbau-zwei-personen', 'umbau-gruppen', 'umbau-snoop', 'umbau-erinnerung', 'umbau-challenge', 'umbau-challenge-mitteilungen', 'umbau-gewohnheiten', 'umbau-alle-arten', 'umbau-boris']) { await db.exec(nurDatei(d)); gleich('danach sieht G weiter niemanden: ' + d, await offenFuer(), 0); }
ok('Funktionen und Zeitplan bleiben neu', Object.values((await q(AKTIV))[0]).every(Boolean), JSON.stringify((await q(AKTIV))[0]));
for (const k of 'ECMGNB') { await db.exec(ALT[k]); gleich('alte Kopie aus dem SQL Editor öffnet nichts: ' + k, await offenFuer(), 0); }
await db.exec(BANDEN); ok('einmal neu ausgeführt: wieder alles aktiv', Object.values((await q(AKTIV))[0]).every(Boolean));

// ---------------------------------------------------------------- Reviews: schneller geschrieben, in allen Fällen dasselbe Ergebnis
{
  await db.exec(`insert into public.reviews (hase_id, user_id, text) select h.id, u.id, 'quer' from public.hases h, auth.users u on conflict do nothing`);   // auch zu Sorten fremder Gruppen, so wie es nur die Verwaltung könnte
  await db.exec(`update public.profile set gruppe = '${C}' where user_id = '${E}'; delete from public.profile where user_id = '${F}'; update public.hases set gruppe = '${G}' where id = (select min(id) from public.hases)`);   // Gruppe über zwei Banden, Konto ohne Profil, Sorte gewechselt
  const neu = {}; for (const p of ALLE) neu[p] = await als(p, V37.reviews); const orteNeu = {}; for (const p of ALLE) orteNeu[p] = await als(p, `select id from public.orte where not geteilt order by id`);
  await db.exec(`begin; drop policy "reviews: nur eigene Gruppe" on public.reviews; drop policy "reviews: Gruppe lesen" on public.reviews; grant execute on function public.gruppe_von(uuid) to authenticated;
    create policy alt on public.reviews for select to authenticated using (exists (select 1 from public.hases h where h.id = hase_id and h.gruppe = public.meine_gruppe()));
    drop policy "orte: nur Bande und Gruppe" on public.orte; drop policy "orte: Bande lesen" on public.orte; create policy alt on public.orte for select to authenticated using (auth.uid() = user_id or public.gruppe_von(user_id) = public.meine_gruppe())`);
  for (const p of ALLE) { gleich('Reviews: alte und neue Regel gleich, Konto ' + p.slice(-1), neu[p], await als(p, V37.reviews)); gleich('private Orte: alte und neue Regel gleich, Konto ' + p.slice(-1), orteNeu[p], await als(p, `select id from public.orte where not geteilt order by id`)); }
  ok('… und der Vergleich unterscheidet die Konten', new Set(ALLE.map((p) => JSON.stringify(neu[p]))).size >= 5 && neu[F].length === 0 + (await q(`select count(*)::int n from public.reviews r join public.hases h on h.id = r.hase_id where h.gruppe = '${F}'`))[0].n);
  await db.exec('rollback');
  const r = await laden(E); ok('Name einer Person aus der Sortengruppe ohne gemeinsame Bande: Review ja, Name nein', r.sorten.reviews.some((x) => x.user_id === C) && !r.personen[C] && !(await als(E, `select 1 from public.profile where user_id = '${C}'`)).length);
}

// ---------------------------------------------------------------- Preise: harte Sperre erst später
{
  ok('davor liest v37 die Preise ohne Fehler', !(await geht(B, V37.gewohnheiten))); await db.exec(PREISE); await db.exec(PREISE);
  ok('danach verboten', nein(await geht(B, V37.gewohnheiten)) && nein(await geht(B, 'select * from public.gewohnheiten'))); const s = (await laden(C)).personen;
  ok('v38 lädt weiter und kennt den eigenen Preis', s[C].gewohnheiten.bier.preis === 5.5 && s[A].gewohnheiten.bier.preis === null && s[A].gewohnheiten.bier.verfolgt === true);
  const up = (sp, w) => geht(C, `insert into public.gewohnheiten (user_id, art, ${sp}) values ('${C}', 'bier', ${w}) on conflict (user_id, art) do update set user_id = excluded.user_id, art = excluded.art, ${sp} = excluded.${sp}`);
  ok('Preis und „verfolgt“ speichern geht weiter', [await geht(C, "select public.preis_setzen('bier', 7)"), await up('verfolgt', true)].join('') === '' && /^23514/.test(await geht(C, "select public.preis_setzen('bier', -1)")) && (await laden(C)).personen[C].gewohnheiten.bier.preis === 7);
  ok('meine_preise liefert nur eigene', (await als(C, 'select * from public.meine_preise()')).length === 3); await db.exec(lies('umbau-gewohnheiten')); ok('ein neuer Lauf von umbau-gewohnheiten.sql öffnet sie nicht', nein(await geht(B, V37.gewohnheiten)));
}

// ================================================================ Gründen, beitreten, verlassen, entfernen
await neueDb(60); await db.exec('delete from auth.users where id > \'' + konto(40) + "'"); await fuelle(40); await db.exec(BANDEN); await db.exec("insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(41, 60) i");
const mitglieder = async (wer) => (await laden(wer)).bande?.mitglieder ?? null, code = async (wer) => (await laden(wer)).bande.code;
const K = code; ok('Code: 10 Zeichen ohne 0, O, 1, I', /^[A-HJ-NP-Z2-9]{10}$/.test(await K(A)));
gleich('spätere Konten beginnen ohne Bande', await mitglieder(konto(41)), null);
{ const c = new Set(), z = new Set(); for (let i = 0; i < 400; i++) { const x = (await q('select public.bande_zufallscode() x'))[0].x; c.add(x); for (const b of x) z.add(b); } ok('Codes: 400 verschiedene, alle 32 Zeichen kommen vor', c.size === 400 && z.size === 32); }
const N1 = konto(41), N2 = konto(42), N3 = konto(43);
for (const [n, z] of [["''", "'mond'"], ["repeat('x', 41)", "'mond'"], ["'x'", "'quatsch'"], ["E'a\\nb'", "'mond'"]]) ok('Gründen mit falschem Namen oder Zeichen', /^23514/.test(await geht(N1, `select public.bande_gruenden(${n}, ${z})`)), n);
for (const m of Object.keys(MOTIVE)) ok('Zeichen der App ist erlaubt: ' + m, !(await geht(A, `select public.bande_aendern('Erste', '${m}')`))); ok('Motive: App und Datenbank gleich viele', BANDEN.match(/zeichen in \(([^)]*)\)/)[1].split(',').length === Object.keys(MOTIVE).length);
await ruf(N1, "bande_gruenden('  Neue  ', 'mond')"); gleich('Name ohne Leerzeichen am Rand, Leitung hat, wer gründet', await laden(N1).then((s) => [s.bande.name, s.bande.leitung, s.bande.mitglieder]), ['Neue', N1, [N1]]);
ok('nur eine Bande je Person', /^23505/.test(await geht(N1, "select public.bande_gruenden('Noch eine', 'mond')"))); gleich('beitreten mit Bande', await ruf(N1, `bande_beitreten('${await K(A)}')`), { status: 'schon' }); gleich('eigener Code', await ruf(N1, `bande_ansehen('${await K(N1)}')`).then((x) => x.status), 'dabei');
gleich('ansehen zeigt Name, Zeichen und Zahl, keine Personen', await ruf(N2, `bande_ansehen(' ${(await K(N1)).toLowerCase()} ')`), { name: 'Neue', status: 'ok', zeichen: 'mond', mitglieder: 1 });
gleich('beitreten', await ruf(N2, `bande_beitreten('${await K(N1)}')`), { status: 'ok' }); gleich('beide sehen sich', [await mitglieder(N1), Object.keys((await laden(N2)).personen)], [[N1, N2], [N1, N2]]);
for (const f of [`bande_entfernen('${N1}')`, `bande_leitung_abgeben('${N2}')`, "bande_aendern('x', 'mond')", 'bande_code_neu()', "bande_ziel_setzen('bier', '2027-01-01', 3)"]) ok('nur die Leitung: ' + f, nein(await geht(N2, `select public.${f}`)));
for (const f of [`bande_entfernen('${A}')`, `bande_leitung_abgeben('${A}')`]) ok('Leitung nur in der eigenen Bande: ' + f, /^P0002/.test(await geht(N1, `select public.${f}`)));
ok('sich selbst entfernen', /^22023/.test(await geht(N1, `select public.bande_entfernen('${N1}')`)));
await ruf(N1, "bande_ziel_setzen('bier', '2027-01-17', 40)"); await ruf(N1, "bande_ziel_setzen('bier', '2027-01-02', 45)"); gleich('Ziel gilt für den Monat, das Mitglied sieht es', (await laden(N2)).bande.ziele, [{ art: 'bier', tage: 45, monat: '2027-01-01' }]); ok('unsinniges Ziel', /^23514/.test(await geht(N1, "select public.bande_ziel_setzen('bier', '2027-01-02', 0)"))); await ruf(N1, "bande_ziel_setzen('bier', '2027-01-02', null)"); gleich('Ziel wieder weg', (await laden(N2)).bande.ziele, []);
// Entfernen: sofort unsichtbar in beide Richtungen, der alte Code gilt nicht mehr
await als(N1, `select public.challenge_starten(${TAG}, 5)`); await als(N2, `insert into public.challenge_teilnahme select id, '${N2}' from public.challenges`); await db.exec(`insert into public.rauchtage (user_id, datum, anzahl) values ('${N1}', ${TAG}, 0), ('${N2}', ${TAG}, 1)`);
const alterCode = await K(N1), b2 = ausStand(await laden(N2)).basis; await ruf(N1, `bande_entfernen('${N2}')`);
gleich('entfernt: sieht nur noch sich', await laden(N2, b2).then((s) => [Object.keys(s.personen), s.bande, s.challenges]), [[N2], null, []]); gleich('… die anderen sehen die Person nicht mehr', await laden(N1).then((s) => [Object.keys(s.personen), s.challenges[0].challenge_teilnahme]), [[N1], [{ user_id: N1 }]]);
gleich('… auch direkt nicht', [await als(N2, `select 1 from public.rauchtage where user_id = '${N1}'`), await als(N1, `select 1 from public.rauchtage where user_id = '${N2}'`)], [[], []]); ok('… eigene Einträge bleiben', (await laden(N2)).personen[N2].tage.gras); gleich('… der alte Code gilt nicht mehr', await ruf(N2, `bande_beitreten('${alterCode}')`), { status: 'falsch' });
const neuerCode = await ruf(N1, 'bande_code_neu()'); ok('Code erneuern', neuerCode !== alterCode && neuerCode === await K(N1));
// Leitung geht, das älteste Mitglied übernimmt. Die letzte Person löst auf
await ruf(N2, `bande_beitreten('${neuerCode}')`); await ruf(N3, `bande_beitreten('${neuerCode}')`); await als(N3, `insert into public.challenge_teilnahme select id, '${N3}' from public.challenges`); await ruf(N1, 'bande_verlassen()');
gleich('Leitung geht: das älteste Mitglied übernimmt', await laden(N3).then((s) => [s.bande.leitung, s.bande.mitglieder]), [N2, [N2, N3]]); gleich('… ihre Challenge läuft für die anderen weiter, ohne sie', (await laden(N3)).challenges.map((c) => [c.ersteller, c.challenge_teilnahme]), [[null, [{ user_id: N3 }]]]);
await ruf(N2, `bande_leitung_abgeben('${N3}')`); gleich('Leitung abgeben', (await laden(N2)).bande.leitung, N3); await db.exec(`delete from auth.users where id = '${N3}'`); gleich('Konto der Leitung gelöscht: die nächste Person übernimmt', await laden(N2).then((s) => [s.bande.leitung, s.bande.mitglieder]), [N2, [N2]]);
await ruf(N2, 'bande_verlassen()'); gleich('letzte Person geht: Bande, Code und Challenges sind weg', await q("select (select count(*)::int from public.banden where name = 'Neue') b, (select count(*)::int from public.bande_codes) c, (select count(*)::int from public.challenges) s"), [{ b: 0, c: 1, s: 0 }]); ok('nochmal verlassen', /^P0002/.test(await geht(N2, 'select public.bande_verlassen()')));
// Allein begonnene Challenge: kommt beim Gründen mit, ruht beim Beitreten
await als(N1, `select public.challenge_starten(${TAG}, 5)`); gleich('ohne Bande: Challenge allein', (await laden(N1)).challenges.length, 1); await ruf(N1, "bande_gruenden('Wieder', 'haus')"); gleich('Gründen nimmt sie mit', (await laden(N1)).challenges.map((c) => c.bande !== null), [true]); await ruf(N1, 'bande_verlassen()');
await als(N2, `select public.challenge_starten(${TAG}, 5)`); await ruf(N2, `bande_beitreten('${await K(A)}')`); gleich('Beitreten: die eigene ruht, niemand sieht sie', [(await laden(N2)).challenges, (await laden(A)).challenges], [[], []]); await ruf(N2, 'bande_verlassen()'); gleich('… und ist danach wieder da', (await laden(N2)).challenges.length, 1);
// Niemand sonst macht mit: Die Challenge blockiert die Bande nicht
await als(B, `select public.challenge_starten(${TAG}, 90)`); await ruf(B, 'bande_verlassen()'); ok('verlassene Challenge ohne Teilnehmer blockiert nichts', !(await geht(C, `select public.challenge_starten(${TAG}, 5)`))); await ruf(B, `bande_beitreten('${await K(A)}')`);
// 50 Plätze
{ const c = await K(A); for (let i = 44; i <= 53; i++) gleich('Beitritt ' + i, (await ruf(konto(i), `bande_beitreten('${c}')`)).status, 'ok'); gleich('Platz 51 gibt es nicht', [await ruf(konto(54), `bande_beitreten('${c}')`), (await ruf(konto(54), `bande_ansehen('${c}')`)).status], [{ status: 'voll' }, 'voll']); gleich('genau 50', (await mitglieder(A)).length, 50);
  await ruf(konto(53), 'bande_verlassen()'); gleich('ein Platz frei: geht wieder', await ruf(konto(54), `bande_beitreten('${c}')`), { status: 'ok' }); }
// Code erraten
{ const X = konto(55), c = await K(A); await ruf(X, `bande_ansehen('')`); for (let i = 0; i < 9; i++) gleich('falscher Code', (await ruf(X, `bande_${i % 2 ? 'ansehen' : 'beitreten'}('AAAAAAAA${i + 2 > 9 ? 'AB' : 'A' + (i + 2)}')`)).status, 'falsch');
  gleich('nach 10 falschen ist Schluss, auch mit dem richtigen', [await ruf(X, `bande_beitreten('${c}')`), await ruf(X, `bande_ansehen('${c}')`)], [{ status: 'zu_viele' }, { status: 'zu_viele' }]); gleich('andere Konten betrifft das nicht', (await ruf(konto(56), `bande_ansehen('${c}')`)).status, 'voll'); ok('gründen geht trotzdem', !(await geht(X, "select public.bande_gruenden('Meine', 'stern')"))); await ruf(X, 'bande_verlassen()');
  await db.exec("update public.beitritt_versuche set zeit = zeit - interval '61 minutes'"); gleich('nach einer Stunde wieder', (await ruf(X, `bande_ansehen('${c}')`)).status, 'voll'); ok('leerer und sehr langer Code', (await ruf(X, 'bande_ansehen(null)')).status === 'falsch' && (await ruf(X, `bande_ansehen(repeat('x', 100000))`)).status === 'falsch'); }

// ================================================================ Mitteilungen
{
  const um = (t) => `((${TAG} + time '${t}') at time zone 'Europe/Berlin')`, portion = (t, n = 100, nach = 'null') => als('', `select * from public.geraete_portion(${n}, ${nach}, ${um(t)})`, 'service_role');
  await db.exec(`truncate public.challenges cascade; delete from public.rauchtage where datum = ${TAG}; delete from public.zaehltage where datum = ${TAG}; update public.geraete set zuletzt_zeit = null, zuletzt_erinnert = null`);
  const n = (await q('select count(*)::int n from public.geraete'))[0].n, laeufe = async (t) => (await q(`select public.erinnerung_laeufe(${um(t)}) x`))[0].x; gleich('Zeitplan ruft nur, wenn etwas fällig ist', [await laeufe('10:00'), await laeufe('14:29'), await laeufe('14:30'), await laeufe('15:00')], [0, 0, 1, 0]);
  gleich('außerhalb der Fenster nichts', (await portion('15:00')).length, 0);
  // Dieselben Geräte wie die alte Fassung aus umbau-boris.sql
  await db.exec(`insert into public.rauchtage (user_id, datum, anzahl) select id, ${TAG}, 0 from auth.users where right(id::text, 1) in ('2', '5'); insert into public.zaehltage (user_id, datum, art, anzahl) select id, ${TAG}, 'bier', 0 from auth.users where right(id::text, 1) in ('5', '7')`);
  await db.exec('begin'); await db.exec(ALT.B.replace(/^(begin|commit);$/gm, '')); const alt = (await q(`select id, rest_sekunden from public.geraete_belegen(${um('14:40')}) order by id`)); await db.exec('rollback');
  const neu = []; let nach = 'null', runden = 0; for (;;) { const p = await portion('14:40', 7, nach); neu.push(...p); runden++; if (p.length < 7) break; nach = `'${p.map((x) => x.id).sort().at(-1)}'`; }
  gleich('in Portionen dieselben Geräte wie bisher in einem Zug, keins doppelt', neu.map((x) => ({ id: x.id, rest_sekunden: x.rest_sekunden })).sort((a, b) => (a.id < b.id ? -1 : 1)), alt); ok('… wirklich in mehreren Portionen', runden > 3 && alt.length > 20 && alt.length < n, `${runden} ${alt.length} ${n}`);
  gleich('zweiter Lauf im selben Fenster: nichts', [(await portion('14:45')).length, await laeufe('14:45')], [0, 0]); ok('um 21:00 wieder', (await als('', `select * from public.geraete_belegen(${um('21:05')})`, 'service_role')).length === alt.length);
  // Challenge: nur an die eigene Bande
  const X = konto(41), Y = konto(42); await db.exec(`delete from public.geraete where right(user_id::text, 2) in ('41', '42'); insert into public.geraete (user_id, adresse, p256dh, auth, erinnerung, challenges) select u, 'https://web.push.apple.com/z' || u, 'B' || repeat('x', 86), repeat('y', 22), false, true from unnest(array['${X}', '${Y}']::uuid[]) u; insert into public.profile (user_id, gruppe, name) values ('${X}', '${X}', 'Xaver') on conflict do nothing`);
  await ruf(X, "bande_gruenden('Zwei', 'herz')"); await ruf(Y, `bande_beitreten('${await K(X)}')`); await als(X, `select public.challenge_starten(${TAG}, 1, 'bier')`); await als(konto(56), `select public.challenge_starten(${TAG}, 1)`);
  gleich('fällige Challenge ruft den Zeitplan', await laeufe('10:00'), 1); const ch = (t, tag = 0) => als('', `select * from public.challenge_portion(3, ${um(t)} + interval '${tag} days')`, 'service_role');
  const z = await ch('10:00'); gleich('Einladung nur an die eigene Bande, nicht an die startende Person', z.map((x) => [x.art, x.adresse.slice(-2), x.name, x.ab_heute]), [['neu', '42', 'Xaver', true]]); gleich('keine zweimal, und der Zeitplan ruht wieder', [(await ch('10:01')).length, await laeufe('10:01')], [0, 0]);
  await als(Y, `insert into public.challenge_teilnahme select id, '${Y}' from public.challenges`); await db.exec("update public.challenges set erstellt = erstellt - interval '1 day'"); gleich('Ende nur an Teilnehmer der Bande', (await ch('12:30', 1)).map((x) => [x.art, x.adresse.slice(-2)]).sort(), [['ende', '41'], ['ende', '42']]);
  await als(A, `select public.challenge_starten(${TAG}, 1)`); const gross = await ch('11:00'); gleich('große Bande: alle anderen, niemand doppelt', [gross.length, new Set(gross.map((x) => x.id)).size], [(await q(`select count(*)::int n from public.geraete g where challenges and user_id in (select user_id from public.bande_mitglieder where bande = (select bande from public.bande_mitglieder where user_id = '${A}')) and user_id <> '${A}'`))[0].n, gross.length]);
}
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`);
process.exit(schlecht ? 1 : 0);
