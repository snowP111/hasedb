// Tests für supabase/umbau-challenge-mitteilungen.sql, auch im Zusammenspiel mit den beiden anderen Umbauten, gegen PGlite:
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/challenge-mitteilungen-sql.test.mjs
// Nachgestellt sind pg_cron, pg_net, Vault und die Rollen von Supabase. PGlite hat nur eine Verbindung: Zwei wirklich
// gleichzeitige Läufe sind hier NICHT geprüft, nur zwei direkt nacheinander.
import fs from 'node:fs';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const lies = (d) => fs.readFileSync(new URL(`../supabase/${d}.sql`, import.meta.url), 'utf8');
const roh = lies('umbau-erinnerung'), SQL = {
  E: roh.replace(/^create extension.*$/gm, '').replace("text := 'HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN'", "text := 'geheim'"),
  C: lies('umbau-challenge'), M: lies('umbau-challenge-mitteilungen') };
const [L, P, M, N] = ['1', '2', '3', '4'].map((z) => `${z.repeat(8)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(12)}`);
const APPLE = 'https://web.push.apple.com/', K = 'B' + 'x'.repeat(86), A = 'y'.repeat(22);
let db;
const q = async (s, p) => (await db.query(s, p)).rows;
const geht = async (s) => { try { await db.query(s); return ''; } catch (e) { return e.message; } };
async function neueDb() {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ('${L}'), ('${P}'), ('${M}'), ('${N}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table public.rauchtage (user_id uuid, datum date, anzahl int, primary key (user_id, datum)); alter table public.rauchtage enable row level security;
    create table public.profile (user_id uuid primary key references auth.users (id) on delete cascade, name text not null);
    create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
    create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
    create function vault.create_secret(s text, n text, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
    create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
    create schema cron; create table cron.job (jobname text primary key, schedule text, command text);
    create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = s, command = c; select 1::bigint $$;`);
}
async function als(rolle, wer, tu) { await db.exec(`set role ${rolle}; select set_config('request.jwt.claim.sub', '${wer || ''}', false)`); try { return await tu(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)"); } }
const alt = (wer, a, o = '') => als('authenticated', wer, () => geht(`select public.geraet_anmelden('${APPLE}${a}', '${K}', '${A}', '18:00', '14:00'${o})`));
const neu = (wer, a, e, c, o = '') => als('authenticated', wer, () => geht(`select public.geraet_eintragen('${APPLE}${a}', '${K}', '${A}', '18:00', '14:00', ${e}, ${c}${o})`));
const schalter = async (a) => { const [z] = await q(`select erinnerung e, challenges c from public.geraete where adresse = '${APPLE}${a}'`); return z ? `${+z.e}${+z.c}` : '-'; };
const erinnert = async (t) => (await als('service_role', '', () => q('select adresse from public.geraete_belegen($1)', [t]))).map((z) => z.adresse.slice(APPLE.length)).sort().join();
const nein = (m) => /permission denied/.test(m);

// ---------------------------------------------------------------- Reihenfolge der Dateien
const teil = (s, f) => { const i = s.indexOf(`create or replace function public.${f}(`); return s.slice(i, s.indexOf(';', s.indexOf(`grant execute on function public.${f}(`, i))); };
for (const f of ['geraet_anmelden', 'geraete_belegen']) ok(f + ' steht wortgleich in beiden Dateien', teil(SQL.E, f).length > 500 && teil(SQL.E, f) === teil(SQL.M, f));
for (const [vor, satz] of [['', /umbau-erinnerung/], ['E', /umbau-challenge\.sql/], ['C', /umbau-erinnerung/]]) {
  await neueDb(); for (const d of vor) await db.exec(SQL[d]);
  let m = ''; try { await db.exec(SQL.M); } catch (e) { m = e.message; await db.exec('rollback'); }
  ok('Voraussetzung fehlt (vorher: ' + (vor || 'nichts') + '): klare Meldung', satz.test(m), m);
}
await neueDb(); await db.exec(SQL.E); await db.exec(SQL.E);
ok('umbau-erinnerung.sql allein: anmelden und erinnern geht', await alt(L, 'l') === '' && await erinnert('2027-01-04 18:00+01') === 'l');
ok('umbau-erinnerung.sql allein: Adresswechsel geht', await alt(L, 'l2', `, '${APPLE}l'`) === '' && (await q('select 1 from public.geraete')).length === 1);

const bild = async () => JSON.stringify([
  await q("select proname, prosrc, proacl::text a, proconfig::text c, prosecdef from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^(geraet|challenge)' order by 1"),
  await q("select table_name, column_name, column_default, is_nullable from information_schema.columns where table_schema = 'public' and table_name ~ '^(geraet|challenge)' order by 1, 2"),
  await q("select relname, relacl::text a, relrowsecurity r from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1"),
  await q("select attrelid::regclass::text t, attname, attacl::text a from pg_attribute where attacl is not null and attrelid::regclass::text ~ 'geraete' order by 1, 2"),
  await q('select tablename, policyname, qual, with_check from pg_policies order by 1, 2'), await q('select jobname, schedule, command from cron.job'),
  await q('select adresse, zeit_woche::text w, erinnerung, challenges from public.geraete order by 1'), await q('select count(*) from public.challenges'), await q('select challenge_id, art from public.challenge_mitteilungen')]);
for (const folge of ['ECM', 'EMC', 'CEM', 'CME', 'MEC', 'MCE']) {
  await neueDb(); await db.exec(SQL.E); await alt(L, 'l'); await alt(P, 'p'); await db.exec("update public.geraete set zeit_woche = '19:15'");
  await db.exec(SQL.C); await db.exec(SQL.M);
  ok('vorhandene Geräte: beide an, Uhrzeit bleibt', await schalter('l') === '11' && (await q("select 1 from public.geraete where zeit_woche = '19:15'")).length === 2);
  await neu(P, 'p', true, false); await neu(M, 'm', false, true); await alt(N, 'n');
  ok('neues Gerät über die alte Anmeldung: Challenges aus', await schalter('n') === '10');
  await als('authenticated', L, () => q("select public.challenge_starten((now() at time zone 'Europe/Berlin')::date + 1, 7)"));
  await db.exec("insert into public.challenge_mitteilungen select id, 'neu' from public.challenges");
  const vorher = await bild(); let gleich = true;
  for (const d of folge) { await db.exec(SQL[d]); if (await bild() !== vorher) { gleich = false; console.log('  abweichend nach', d); } }
  ok('zweiter Lauf ' + folge + ': alles wie vorher, Schalter auch', gleich && [await schalter('l'), await schalter('p'), await schalter('m'), await schalter('n')].join() === '11,10,01,10');
  await alt(N, 'spaeter'); ok('danach: neues Gerät hat Challenges aus', await schalter('spaeter') === '10');
  ok('danach: Erinnerung beachtet den Schalter', await erinnert('2027-01-04 20:00+01') === 'l,n,p,spaeter');
}

// ---------------------------------------------------------------- Anmelden und Schalter
await db.exec('delete from public.geraete; delete from public.challenges');
await neu(L, 'a', false, true); ok('nur Challenges', await schalter('a') === '01');
await alt(L, 'a'); ok('alte App meldet dasselbe Gerät: Schalter bleiben', await schalter('a') === '01');
await alt(L, 'b', `, '${APPLE}a'`); ok('alte App mit neuer Adresse: Schalter ziehen um', await schalter('b') === '01' && await schalter('a') === '-');
await neu(L, 'c', true, false); await alt(L, 'c', `, '${APPLE}b'`); ok('beide Adressen da: eine bleibt', await schalter('c') === '10' && await schalter('b') === '-');
await neu(L, 'c', false, true); await alt(P, 'c'); ok('Gerät geht an andere Person: ihre Vorgaben', await schalter('c') === '10' && (await q('select user_id from public.geraete'))[0].user_id === P);
await neu(L, 'd', true, true, `, '${APPLE}c'`); ok('fremde alte Adresse bleibt unberührt', await schalter('c') === '10' && await schalter('d') === '11');
for (const [e, c] of [['false', 'false'], ['null', 'null'], ['false', 'null']]) ok(`beide aus (${e}, ${c}) geht nur über Löschen`, /Schalter/.test(await neu(L, 'd', e, c)));
await db.exec("update public.geraete set zuletzt_erinnert = '2026-12-01'"); await neu(L, 'd', false, true); await neu(L, 'd', true, true); ok('Schalter ändern: Tag der letzten Erinnerung bleibt', (await q("select zuletzt_erinnert::text d from public.geraete where adresse like '%d'"))[0].d === '2026-12-01');

// ---------------------------------------------------------------- Rechte
for (const r of ['anon', 'authenticated']) {
  ok(r + ' darf nicht belegen', nein(await als(r, L, () => geht('select * from public.challenge_belegen()'))));
  for (const s of ['select * from public.challenge_mitteilungen', 'delete from public.challenge_mitteilungen', 'update public.geraete set challenges = true']) ok(r + ': ' + s, nein(await als(r, L, () => geht(s))));
}
ok('anon darf nicht eintragen', nein(await als('anon', '', () => geht(`select public.geraet_eintragen('${APPLE}x', '${K}', '${A}', '18:00', '14:00', true, true)`))));
ok('ohne Person kein Gerät', /Nicht angemeldet/.test(await neu('', 'x', true, true)));
ok('service_role darf nur über die Funktion', await als('service_role', '', () => geht("select * from public.challenge_belegen('2020-01-01 03:00+01')")) === '' && nein(await als('service_role', '', () => geht('select * from public.challenge_mitteilungen'))));
const fest = await q("select proname, prosecdef s, proconfig::text c from pg_proc where proname in ('challenge_belegen', 'geraet_eintragen')"); ok('search_path fest', fest.length === 2 && fest.every((f) => f.s && /search_path/.test(f.c)));

// ---------------------------------------------------------------- Fälligkeit und Empfänger. Lucas startet, Patong macht mit, M und N nicht.
/** Neue Challenge ab 10.01.2027 für 14 Tage (letzter Tag 23.01., Auswertung 24.01. 12:00). Geräte: je Person eins, dazu m2 ohne Challenges. */
async function frisch(o = '', beginn = '2027-01-10', dauer = 14) {
  await db.exec(`delete from public.challenges; delete from public.geraete; delete from public.profile; delete from public.rauchtage;
    insert into public.profile values ('${L}', 'Lucas');
    insert into public.challenges (ersteller, beginn, dauer, erstellt) values ('${L}', '${beginn}', ${dauer}, '2027-01-05 12:00+01');
    insert into public.challenge_teilnahme select id, u::uuid from public.challenges, unnest(array['${L}', '${P}']) u;`);
  for (const [w, a, c] of [[L, 'l', true], [P, 'p', true], [M, 'm', true], [M, 'm2', false], [N, 'n', true]]) await neu(w, a, true, c);
  if (o) await db.exec(o);
}
const belege = (t) => als('service_role', '', () => q('select *, beginn::text b from public.challenge_belegen($1)', [t]));
const wer = (l) => l.map((z) => z.art + ':' + z.adresse.slice(APPLE.length)).sort().join();
async function pruefe(n, t, soll, o, ...c) { await frisch(o, ...c); const w = wer(await belege(t)); ok(n, w === soll, w); }
const NEU = 'neu:m,neu:n', ENDE = 'ende:l,ende:p';

await frisch(); let z = await belege('2027-01-05 12:15+01');
ok('neu: alle mit Schalter außer Ersteller und Teilnehmern', wer(z) === NEU, wer(z));
ok('neu: Angaben aus der Datenbank, gilt bis 22:00', z[0].name === 'Lucas' && z[0].b === '2027-01-10' && z[0].dauer === 14 && z[0].ab_heute === false && z[0].rest_sekunden === 9.75 * 3600 && z[0].p256dh === K && z[0].auth === A);
ok('zwei Läufe nacheinander: der zweite bekommt nichts', !(await belege('2027-01-05 12:15+01')).length && !(await belege('2027-01-06 12:00+01')).length);
await neu(M, 'm2', true, true); ok('Schalter später eingeschaltet: kein Nachzügler', !(await belege('2027-01-06 12:00+01')).length);
await pruefe('21:59 noch', '2027-01-05 21:59+01', NEU); 
for (const t of ['2027-01-05 22:00+01', '2027-01-05 23:45+01', '2027-01-06 00:00+01', '2027-01-06 07:59+01']) {
  await pruefe('nachts nichts: ' + t, t, ''); ok('… aber um 8:00', wer(await belege('2027-01-06 08:00+01')) === NEU);
}
await pruefe('Sommerzeit: 7:59 nichts', '2027-07-01 07:59+02', '', '', '2027-07-02'); ok('Sommerzeit: 8:00', wer(await belege('2027-07-01 08:00+02')) === NEU);
await frisch(); await belege('2027-01-05 23:00+01'); await db.exec('delete from public.challenges'); ok('bis 8:00 gelöscht: nichts', !(await belege('2027-01-06 08:00+01')).length);
await frisch(); await db.exec(`insert into public.challenge_teilnahme select id, '${M}' from public.challenges`); ok('bis 8:00 beigetreten: keine Einladung mehr', wer(await belege('2027-01-06 08:00+01')) === 'neu:n');
await frisch(); z = await belege('2027-01-10 09:00+01'); ok('am Starttag noch, „ab heute“', wer(z) === NEU && z[0].ab_heute === true);
await pruefe('Mitmachen vorbei: nichts', '2027-01-11 08:00+01', '');
await pruefe('nach 22:00 für heute gestartet: nachts nichts', '2027-01-05 22:15+01', '', '', '2027-01-05'); ok('… und um 8:00 ist das Mitmachen vorbei', !(await belege('2027-01-06 08:00+01')).length);
await frisch(`delete from public.profile`); z = await belege('2027-01-05 13:00+01'); ok('ohne Profil: Name leer, geht trotzdem raus', wer(z) === NEU && z[0].name === null);
await frisch(); await db.exec(`update public.challenges set ersteller = null`); z = await belege('2027-01-05 13:00+01'); ok('Konto der startenden Person gelöscht', wer(z) === NEU && z[0].name === null);
await frisch('delete from public.geraete'); ok('niemand da', !(await belege('2027-01-05 13:00+01')).length); await neu(M, 'm', true, true); ok('gilt trotzdem als verschickt', !(await belege('2027-01-05 13:15+01')).length);

await pruefe('letzter Tag: noch nichts', '2027-01-23 20:00+01', ''); await pruefe('Tag danach 11:59: nichts', '2027-01-24 11:59+01', '');
await frisch(); z = await belege('2027-01-24 12:00+01'); ok('Tag danach ab 12:00: nur wer mitmacht', wer(z) === ENDE, wer(z)); ok('ende: gilt bis Mitternacht', z[0].rest_sekunden === 12 * 3600);
ok('ende: höchstens einmal', !(await belege('2027-01-24 12:15+01')).length);
await pruefe('Tag danach 23:45: noch', '2027-01-24 23:45+01', ENDE); await pruefe('einen Tag später: nichts nachholen', '2027-01-25 00:00+01', ''); await pruefe('… auch mittags nicht', '2027-01-25 12:00+01', '');
await frisch(); await belege('2027-01-05 13:00+01'); ok('neu und ende sind getrennt belegt', wer(await belege('2027-01-24 12:00+01')) === ENDE);
await frisch(); await db.exec('delete from public.challenges'); ok('gelöscht: kein Ende', !(await belege('2027-01-24 12:00+01')).length);
await frisch(`delete from public.challenge_teilnahme where user_id = '${P}'`); ok('verlassen: kein Ende', wer(await belege('2027-01-24 12:00+01')) === 'ende:l');
await pruefe('Umstellung auf Sommerzeit: 11:59', '2027-03-28 11:59+02', '', '', '2027-03-14'); ok('Umstellung auf Sommerzeit: 12:00', wer(await belege('2027-03-28 12:00+02')) === ENDE);

// ---------------------------------------------------------------- Beide Schalter in jeder Kombination
for (const [e, c] of [[true, false], [false, true], [true, true]]) {
  await frisch(`delete from public.geraete`); await neu(M, 'x', e, c);
  ok(`Erinnerung ${e}, Challenges ${c}`, await erinnert('2027-01-05 18:00+01') === (e ? 'x' : '') && wer(await belege('2027-01-05 18:00+01')) === (c ? 'neu:x' : ''));
}
await frisch(); await als('authenticated', M, () => geht(`delete from public.geraete where adresse = '${APPLE}m'`)); ok('beide aus: Zeile weg, nichts kommt', wer(await belege('2027-01-05 18:00+01')) === 'neu:n');

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
