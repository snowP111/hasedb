// Tests für supabase/umbau-gewohnheiten.sql gegen PGlite (PostgreSQL als WebAssembly) mit drei Konten. Es liegt nicht im Repo:
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/gewohnheiten-sql.test.mjs
// PGlite hat nur eine Verbindung: Wirklich gleichzeitige Schreiber sind hier NICHT geprüft, nur nacheinander.
import fs from 'node:fs';
import { ALLE } from '../arten.js';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const sql = fs.readFileSync(new URL('../supabase/umbau-gewohnheiten.sql', import.meta.url), 'utf8');
const db = new PGlite(), [L, P, M] = ['1', '2', '3'].map((z) => `${z.repeat(8)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(12)}`);
const q = async (s) => (await db.query(s)).rows;
// Supabase nachgestellt, samt der automatischen Rechte für neue Tabellen. rauchtage wie in umbau-zwei-personen.sql
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ('${L}'), ('${P}'), ('${M}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  create table public.rauchtage (user_id uuid not null default auth.uid(), datum date not null, anzahl int not null, primary key (user_id, datum)); alter table public.rauchtage enable row level security;
  create policy "rauchtage: alle lesen" on public.rauchtage for select to authenticated using (true);
  create policy "rauchtage: eigene anlegen" on public.rauchtage for insert to authenticated with check (auth.uid() = user_id);
  create policy "rauchtage: eigene ändern" on public.rauchtage for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
  create policy "rauchtage: eigene löschen" on public.rauchtage for delete to authenticated using (auth.uid() = user_id);
  insert into public.rauchtage values ('${L}', '2026-12-30', 3), ('${P}', '2026-12-30', 0);`);
const rauch = async () => JSON.stringify([await q(`select * from public.rauchtage order by 1, 2`), await q(`select * from pg_policies where tablename = 'rauchtage' order by policyname`), await q(`select grantee, privilege_type from information_schema.role_table_grants where table_name = 'rauchtage' order by 1, 2`), await q(`select column_name, data_type, column_default, is_nullable from information_schema.columns where table_name = 'rauchtage' order by 1`)]);
const vorher = await rauch(); let hinweise = 0; await db.listen('pgrst', () => { hinweise++; });
await db.exec(sql); ok('rauchtage unverändert', await rauch() === vorher); ok('die Schnittstelle lädt neu', hinweise === 1, hinweise);

async function als(wer, s) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${wer || ''}', false); set role ${wer ? 'authenticated' : 'anon'};`);
  try { const r = await db.query(s); return { rows: r.rows, n: r.rows.length }; } catch (e) { return { code: e.code, text: e.message }; } finally { await db.exec('reset role'); }
}
const code = async (n, wer, s, c) => { const r = await als(wer, s); ok(n, r.code === c, JSON.stringify(r)); };
const geht = async (n, wer, s, zeilen = 1) => { const r = await als(wer, s); ok(n, r.n === zeilen, JSON.stringify(r)); return r; };
const HEUTE = `(now() at time zone 'Europe/Berlin')::date`;
const zt = (wer, art, n, tag = '2026-12-31') => `insert into public.zaehltage (user_id, datum, art, anzahl) values ('${wer}', '${tag}', '${art}', ${n}) returning datum`;

// Eintragen, lesen, ändern: wie die App es schickt
for (const art of ALLE.filter((a) => a !== 'gras')) for (const wer of [L, P, M]) await geht(`${art} eintragen`, wer, zt(wer, art, 2));
await geht('alle lesen alles', M, `select * from public.zaehltage`, 6);
await code('ein Eintrag je Person, Tag und Art', L, zt(L, 'bier', 5), '23505');
await geht('Ändern nur auf bekanntem Stand', L, `update public.zaehltage set anzahl = 3 where user_id = '${L}' and art = 'bier' and datum = '2026-12-31' and anzahl = 2 returning datum`);
await geht('veralteter Stand trifft nichts', L, `update public.zaehltage set anzahl = 3 where user_id = '${L}' and art = 'bier' and datum = '2026-12-31' and anzahl = 2 returning datum`, 0);
ok('andere Art bleibt stehen', (await q(`select anzahl from public.zaehltage where user_id = '${L}' and art = 'zigaretten'`))[0].anzahl === 2);
await geht('weitere Art ohne Umbau', L, zt(L, 'kaffee', 1)); await geht('und wieder weg', L, `delete from public.zaehltage where user_id = '${L}' and art = 'kaffee' returning datum`);
await geht('0 und 200 gehen', L, `insert into public.zaehltage (datum, art, anzahl) values ('2026-12-01', 'bier', 0), ('2026-12-02', 'bier', 200) returning user_id`, 2);
// Grenzen
for (const n of [-1, 201, 100000]) await code(`Anzahl ${n}`, L, zt(L, 'bier', n, '2026-11-01'), '23514');
await code('Anzahl leer', L, zt(L, 'bier', 'null', '2026-11-01'), '23502'); await code('ändern über die Grenze', L, `update public.zaehltage set anzahl = 201 where user_id = '${L}'`, '23514');
for (const a of ['gras', 'Bier', '', 'b', 'bier.x', 'x'.repeat(21)]) await code(`Art „${a}“`, L, zt(L, a, 1, '2026-11-01'), '23514');
// Fremdes
await code('für andere eintragen', L, zt(P, 'bier', 1, '2026-11-01'), '42501'); await geht('Fremdes ändern trifft nichts', L, `update public.zaehltage set anzahl = 9 where user_id = '${P}' returning datum`, 0);
await geht('Fremdes löschen trifft nichts', L, `delete from public.zaehltage where user_id = '${P}' returning datum`, 0); await code('Eintrag verschenken', L, `update public.zaehltage set user_id = '${P}' where user_id = '${L}' and datum = '2026-12-01'`, '42501');
await code('leeren', L, 'truncate public.zaehltage', '42501');

// Auswahl und Preis: Jedes Feld lässt sich einzeln schreiben
const wahl = (wer, art, feld, w, fuer = wer) => als(wer, `insert into public.gewohnheiten (user_id, art, ${feld}) values ('${fuer}', '${art}', ${w}) on conflict (user_id, art) do update set user_id = excluded.user_id, art = excluded.art, ${feld} = excluded.${feld} returning verfolgt, preis::float as preis`);
await wahl(L, 'bier', 'verfolgt', true); let r = await wahl(L, 'bier', 'preis', 1.5); ok('Preis lässt „verfolgt“ stehen', r.rows?.[0].verfolgt === true && r.rows[0].preis === 1.5, JSON.stringify(r));
r = await wahl(L, 'bier', 'verfolgt', false); ok('Ausschalten lässt den Preis und alle Einträge stehen', r.rows?.[0].preis === 1.5 && (await q(`select 1 from public.zaehltage where user_id = '${L}' and art = 'bier'`)).length === 3, JSON.stringify(r));
r = await wahl(L, 'gras', 'preis', 5); ok('Gras bleibt an', r.rows?.[0].verfolgt === true, JSON.stringify(r));
for (const p of [-1, 1000.5]) ok(`Preis ${p}`, (await wahl(L, 'bier', 'preis', p)).code === '23514'); ok('Preis ist freiwillig', (await wahl(L, 'bier', 'preis', null)).n === 1);
ok('fremde Auswahl', (await wahl(L, 'bier', 'verfolgt', true, P)).code === '42501'); await geht('alle sehen sie', M, 'select * from public.gewohnheiten', 2); await code('löschen gibt es nicht', L, 'delete from public.gewohnheiten', '42501');

// Ziele
const ziel = (wer, tage, z, g, fuer = wer, art = 'bier') => als(wer, `insert into public.ziele (user_id, art, ab, ziel, grenze) values ('${fuer}', '${art}', ${HEUTE} + (${tage}), '${z}', ${g}) on conflict (user_id, art, ab) do update set user_id = excluded.user_id, art = excluded.art, ab = excluded.ab, ziel = excluded.ziel, grenze = excluded.grenze returning ziel`);
ok('Ziel ab heute', (await ziel(L, 0, 'hoechstens', 3)).n === 1); ok('am selben Tag noch einmal geändert', (await ziel(L, 0, 'aufhoeren', null)).n === 1 && (await q('select * from public.ziele')).length === 1); ok('auch für Gras', (await ziel(L, 0, 'keins', null, L, 'gras')).n === 1);
for (const [z, g] of [['hoechstens', null], ['hoechstens', 0], ['hoechstens', 201], ['aufhoeren', 1], ['keins', 1], ['mehr', null]]) ok(`Ziel ${z} ${g}`, (await ziel(L, 0, z, g)).code === '23514');
for (const t of [-2, 2]) ok(`Ziel ab ${t} Tagen`, (await ziel(L, t, 'hoechstens', 3)).code === '42501'); ok('fremdes Ziel', (await ziel(L, 0, 'hoechstens', 3, P)).code === '42501');
await db.exec(`insert into public.ziele values ('${L}', 'bier', '2026-11-01', 'hoechstens', 9)`);
await geht('altes Ziel ändern trifft nichts', L, `update public.ziele set grenze = 1 where ab = '2026-11-01' returning ab`, 0); await code('neues Ziel nicht zurückdatieren', L, `update public.ziele set ab = '2026-10-01' where ab = ${HEUTE} and art = 'bier'`, '42501');
await code('Ziel löschen', L, 'delete from public.ziele', '42501'); await geht('alle sehen sie', P, 'select * from public.ziele', 3);

// Ohne Anmeldung nichts, und nur die nötigen Rechte
for (const t of ['zaehltage', 'gewohnheiten', 'ziele']) { await code(`anon liest ${t}`, null, `select * from public.${t}`, '42501'); await code(`anon schreibt ${t}`, null, `delete from public.${t}`, '42501'); }
const rechte = async (wer) => (await q(`select table_name || ':' || string_agg(lower(privilege_type), ',' order by privilege_type) as r from information_schema.role_table_grants where grantee = '${wer}' and table_name in ('zaehltage', 'gewohnheiten', 'ziele') group by table_name order by 1`)).map((x) => x.r).join(' ');
ok('Rechte ausdrücklich', await rechte('authenticated') === 'gewohnheiten:insert,select,update zaehltage:delete,insert,select,update ziele:insert,select,update', await rechte('authenticated')); ok('anon hat keine', await rechte('anon') === '', await rechte('anon'));

// v32 daneben: schreibt nur rauchtage, genau wie bisher
await geht('v32 trägt Gras ein', P, `insert into public.rauchtage (user_id, datum, anzahl) values ('${P}', '2026-12-31', 1) returning datum`); await geht('v32 ändert Gras', P, `update public.rauchtage set anzahl = 2 where user_id = '${P}' and datum = '2026-12-31' and anzahl = 1 returning datum`);
ok('Bier von Zweiter unberührt', (await q(`select anzahl from public.zaehltage where user_id = '${P}' and art = 'bier'`))[0].anzahl === 2);

// Mehrfach ausführbar: nichts geht verloren
const alles = async () => JSON.stringify([await q('select * from public.zaehltage order by 1, 2, 3'), await q('select * from public.gewohnheiten order by 1, 2'), await q('select * from public.ziele order by 1, 2, 3'), await q(`select tablename, policyname, cmd, qual, with_check from pg_policies order by 1, 2`), await rechte('authenticated'), await rechte('anon'), await rauch()]);
const a = await alles(); await db.exec(sql); await db.exec(sql); ok('dreimal ausgeführt, alles unverändert', await alles() === a);
await db.exec(`delete from auth.users where id = '${M}'`); ok('Konto gelöscht: Einträge gehen mit', (await q(`select 1 from public.zaehltage where user_id = '${M}'`)).length === 0);
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
