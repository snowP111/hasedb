// Tests für supabase/umbau-challenge.sql gegen PGlite (PostgreSQL als WebAssembly). Es liegt nicht im Repo:
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/challenge-sql.test.mjs
// PGlite hat nur eine Verbindung: Zwei wirklich gleichzeitige Starts sind hier NICHT geprüft, nur zwei nacheinander.
import fs from 'node:fs';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const sql = fs.readFileSync(new URL('../supabase/umbau-challenge.sql', import.meta.url), 'utf8');
const db = new PGlite(), [L, P, M] = ['1', '2', '3'].map((z) => `${z.repeat(8)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(12)}`);
const q = async (s) => (await db.query(s)).rows;

// Supabase nachgestellt, samt der automatischen Rechte für neue Tabellen und Funktionen
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ('${L}'), ('${P}'), ('${M}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table public.rauchtage (user_id uuid, datum date, anzahl int, primary key (user_id, datum)); alter table public.rauchtage enable row level security;
  create policy "rauchtage: alle lesen" on public.rauchtage for select to authenticated using (true);`);
const uebrige = async () => JSON.stringify([await q(`select * from pg_policies where tablename = 'rauchtage'`), await q(`select grantee, privilege_type from information_schema.role_table_grants where table_name = 'rauchtage' order by 1, 2`)]);
const vorher = await uebrige();
await db.exec(sql); await db.exec(sql);
ok('zweimal ausführbar, rauchtage unverändert', await uebrige() === vorher);

/** Als angemeldete Person: { rows, n } oder { code, text }. wer = null: ohne Anmeldung (anon). */
async function als(wer, s) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${wer || ''}', false); set role ${wer ? 'authenticated' : 'anon'};`);
  try { const r = await db.query(s); return { rows: r.rows, n: r.rows.length }; } catch (e) { return { code: e.code, text: e.message }; } finally { await db.exec('reset role'); }
}
const HEUTE = `(now() at time zone 'Europe/Berlin')::date`;
const start = (wer, tage, dauer) => als(wer, `select public.challenge_starten(${tage === null ? 'null' : `${HEUTE} + (${tage})`}, ${dauer}) as id`);
const mit = (wer, c, fuer = wer) => als(wer, `insert into public.challenge_teilnahme (challenge_id, user_id) values ('${c}', '${fuer}')`);
const raus = (wer, c, wen = wer) => als(wer, `delete from public.challenge_teilnahme where challenge_id = '${c}' and user_id = '${wen}' returning user_id`);
const weg = (wer, c) => als(wer, `delete from public.challenges where id = '${c}' returning id`);
const dabei = async (c) => (await q(`select user_id from public.challenge_teilnahme where challenge_id = '${c}' order by 1`)).map((r) => r.user_id);
const leeren = () => db.exec('delete from public.challenges');
/** Als Verwalter in der Zeit verschieben: beginn und Anlegezeit um n Tage zurück. */
const zurueck = (c, n) => db.exec(`update public.challenges set beginn = beginn - ${n}, erstellt = erstellt - interval '${n} days' where id = '${c}'`);

// Starten: Grenzen, Ersteller, Sperrzeit
for (const [n, tage, dauer, geht] of [['heute', 0, 7, 1], ['morgen', 1, 14, 1], ['in 30 Tagen', 30, 30, 1], ['1 Tag', 0, 1, 1], ['100 Tage', 0, 100, 1],
  ['gestern', -1, 7, 0], ['in 31 Tagen', 31, 7, 0], ['ohne Datum', null, 7, 0], ['0 Tage', 0, 0, 0], ['-5 Tage', 0, -5, 0], ['101 Tage', 0, 101, 0], ['ohne Dauer', 0, 'null', 0]]) {
  const r = await start(L, tage, dauer); ok('Start ' + n, geht ? r.n === 1 : r.code === '22023', JSON.stringify(r)); await leeren();
}
let c = (await start(L, 1, 7)).rows[0].id;
let z = (await q(`select ersteller, beginn = ${HEUTE} + 1 as morgen, erstellt between now() - interval '1 minute' and now() as jetzt, auswertung = (beginn + 7 + time '12:00') at time zone 'Europe/Berlin' as mittag from public.challenges`))[0];
ok('Ersteller, Anlegezeit und Auswertung setzt die Datenbank', z.ersteller === L && z.morgen && z.jetzt && z.mittag, JSON.stringify(z));
ok('wer startet, macht mit', (await dabei(c)).join() === L);

// Höchstens eine
let r = await start(P, 0, 7); ok('zweite abgelehnt, mit verständlichem Text', r.code === '23P01' && /schon eine Challenge/.test(r.text), JSON.stringify(r));
ok('auch nicht dieselbe Person', (await start(L, 30, 1)).code === '23P01');
ok('von der abgelehnten bleibt nichts übrig', (await q('select 1 from public.challenges')).length === 1 && (await dabei(c)).join() === L);
ok('die Datenbank selbst sperrt, nicht nur die Funktion', await db.exec(`insert into public.challenges (beginn, dauer) values (${HEUTE}, 3)`).then(() => false, (e) => e.code === '23P01'));

// Nichts davon lässt sich umgehen
const verboten = async (n, wer, s) => { const x = await als(wer, s); ok(n, x.code === '42501', JSON.stringify(x)); };
await verboten('direkt anlegen', P, `insert into public.challenges (beginn, dauer) values (${HEUTE}, 7)`);
await verboten('direkt anlegen für andere', P, `insert into public.challenges (ersteller, beginn, dauer, erstellt) values ('${L}', ${HEUTE} + 90, 7, now() + interval '1 year')`);
for (const f of ['beginn = beginn + 1', 'dauer = 1', `ersteller = '${L}'`, 'erstellt = now()', 'auswertung = default']) await verboten('ändern: ' + f, L, `update public.challenges set ${f}`);
await verboten('leeren', L, 'truncate public.challenges cascade');
await verboten('Teilnahme leeren', L, 'truncate public.challenge_teilnahme');
await verboten('fremde Person eintragen', L, `insert into public.challenge_teilnahme values ('${c}', '${P}')`);
await verboten('auch nicht als Teil mehrerer Zeilen', P, `insert into public.challenge_teilnahme values ('${c}', '${P}'), ('${c}', '${M}')`);
await verboten('Teilnahme umschreiben', L, `update public.challenge_teilnahme set user_id = '${P}'`);
await verboten('umschreiben über on conflict', L, `insert into public.challenge_teilnahme values ('${c}', '${L}') on conflict (challenge_id, user_id) do update set user_id = '${P}'`);
ok('nach allen Versuchen unverändert', (await dabei(c)).join() === L && (await q('select 1 from public.challenges')).length === 1);

// anon
for (const s of ['select * from public.challenges', 'select * from public.challenge_teilnahme', `select public.challenge_starten(${HEUTE}, 7)`, 'delete from public.challenges', `insert into public.challenge_teilnahme values ('${c}', '${P}')`]) await verboten('anon: ' + s.slice(0, 40), null, s);
await db.exec(`select set_config('request.jwt.claim.sub', '', false); set role authenticated;`);
ok('ohne Person kein Start', await db.query(`select public.challenge_starten(${HEUTE}, 7)`).then(() => false, (e) => e.code === '42501')); await db.exec('reset role');

// Mitmachen, verlassen, löschen
ok('andere sehen sie', (await als(P, 'select * from public.challenges')).n === 1 && (await als(P, 'select * from public.challenge_teilnahme')).n === 1);
ok('mitmachen vor dem Start', !(await mit(P, c)).code && (await dabei(c)).join() === [L, P].join());
ok('niemand trägt andere aus', (await raus(P, c, L)).n === 0 && (await raus(L, c, P)).n === 0 && (await dabei(c)).length === 2);
ok('verlassen', (await raus(P, c)).n === 1);
ok('löschen nur, wer sie angelegt hat', (await weg(P, c)).n === 0 && (await q('select 1 from public.challenges')).length === 1);
await zurueck(c, 1); ok('mitmachen am Starttag', !(await mit(P, c)).code);
await zurueck(c, 1); ok('mitmachen am zweiten Tag nicht mehr', (await mit(M, c)).code === '42501');
ok('verlassen während sie läuft', (await raus(P, c)).n === 1); ok('danach kein Zurück', (await mit(P, c)).code === '42501');
ok('wer sie gestartet hat, kann auch nur verlassen', (await raus(L, c)).n === 1 && (await q('select 1 from public.challenges')).length === 1);
ok('und danach noch löschen', (await weg(L, c)).n === 1);

// Nach der Auswertung steht das Ergebnis, eine neue ist möglich
c = (await start(L, 0, 7)).rows[0].id; await mit(P, c); await zurueck(c, 9);
ok('Auswertung vorbei: verlassen geht nicht', (await raus(P, c)).n === 0); ok('Auswertung vorbei: löschen geht nicht', (await weg(L, c)).n === 0);
ok('Ergebnis bleibt', (await dabei(c)).length === 2);
const c2 = (await start(P, 0, 7)).rows?.[0].id; ok('danach geht eine neue', !!c2); ok('die alte bleibt daneben', (await q('select 1 from public.challenges')).length === 2);

// Am Tag danach: bis 12:00 noch gesperrt. Die Uhr lässt sich nicht stellen, darum gilt je nach Uhrzeit des Tests das eine oder das andere.
await leeren(); c = (await start(L, 0, 1)).rows[0].id; await zurueck(c, 1);
const vormittag = (await q(`select extract(hour from now() at time zone 'Europe/Berlin') < 12 as v`))[0].v;
r = await start(P, 0, 7); ok('Folgetag ' + (vormittag ? 'vor 12:00: gesperrt' : 'nach 12:00: frei'), vormittag ? r.code === '23P01' : r.n === 1, JSON.stringify(r));

// Auswertung um 12:00 Berliner Zeit, auch nach der Zeitumstellung und unabhängig von der Zeitzone der Sitzung
for (const zone of ['UTC', 'America/New_York']) for (const [b, d, soll] of [['2027-01-10', 7, '2027-01-17T11:00:00.000Z'], ['2027-03-25', 3, '2027-03-28T10:00:00.000Z'], ['2027-10-24', 7, '2027-10-31T11:00:00.000Z'], ['2027-12-30', 3, '2028-01-02T11:00:00.000Z']]) {
  await leeren(); await db.exec(`set timezone = '${zone}'`);
  const a = (await q(`insert into public.challenges (beginn, dauer, erstellt) values ('${b}', ${d}, '2027-01-01') returning auswertung`))[0].auswertung.toISOString(); ok(`Auswertung ${b} (${zone})`, a === soll, a);
}
await db.exec(`set timezone = 'UTC'`);

// Konto gelöscht
await leeren(); c = (await start(L, 0, 7)).rows[0].id; await mit(P, c);
await db.exec(`delete from auth.users where id = '${L}'`);
z = await q('select id, ersteller from public.challenges');
ok('Konto der startenden Person gelöscht: läuft für die anderen weiter', z.length === 1 && z[0].ersteller === null && (await dabei(c)).join() === P);
ok('dann kann sie niemand löschen', (await weg(P, c)).n === 0); ok('mitmachen und verlassen gehen weiter', !(await mit(M, c)).code && (await raus(P, c)).n === 1);
await db.exec(sql); ok('erneutes Ausführen lässt die laufende stehen', (await dabei(c)).join() === M);

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
