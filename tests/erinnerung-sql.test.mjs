// Tests für supabase/umbau-erinnerung.sql gegen PGlite (PostgreSQL als WebAssembly). Es liegt nicht im Repo:
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/erinnerung-sql.test.mjs
// Nachgestellt sind pg_cron, pg_net und Vault. Echte Überschneidung zweier Läufe geht hier nicht (nur eine Verbindung).
import fs from 'node:fs';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const roh = fs.readFileSync(new URL('../supabase/umbau-erinnerung.sql', import.meta.url), 'utf8');
const sql = roh.replace(/^create extension.*$/gm, ''), mit = (g) => sql.replace("text := 'HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN'", `text := '${g}'`);
const db = new PGlite(), L = '11111111-1111-1111-1111-111111111111', P = '22222222-2222-2222-2222-222222222222';
const q = async (s, p) => (await db.query(s, p)).rows;
const geht = async (s) => { try { await db.query(s); return ''; } catch (e) { return e.message; } };

// Supabase nachgestellt, samt der automatischen Rechte für neue Tabellen und Funktionen
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ('${L}'), ('${P}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table public.rauchtage (user_id uuid, datum date, anzahl int, primary key (user_id, datum)); alter table public.rauchtage enable row level security;
  create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
  create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(s text, n text, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
  create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
  create schema cron; create table cron.job (jobname text primary key, schedule text, command text);
  create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = s, command = c; select 1::bigint $$;
  create schema net; create table net.rufe (url text, headers jsonb, body jsonb);
  create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.rufe values (url, headers, body); select 1::bigint $$;
`);

let fehler = ''; try { await db.exec(sql); } catch (e) { fehler = e.message; await db.exec('rollback'); }
ok('Platzhalter vergessen: klare Meldung, nichts geändert', /Platzhalter/.test(fehler) && (await q("select to_regclass('public.geraete') t"))[0].t === null, fehler);
await db.exec(mit('geheim-1'));
const APPLE = 'https://web.push.apple.com/', K = 'B' + 'x'.repeat(86), A = 'y'.repeat(22);
/** Als Rolle ausführen, danach zurück. */
async function als(rolle, wer, tu) { await db.exec(`set role ${rolle}; select set_config('request.jwt.claim.sub', '${wer || ''}', false)`); try { return await tu(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)"); } }
const melde = (wer, a, o = '') => als('authenticated', wer, () => geht(`select public.geraet_anmelden('${APPLE}${a}', '${K}', '${A}', '18:00', '14:00'${o})`));
ok('Gerät anmelden', await melde(L, 'l1') === '' && await melde(P, 'p1') === '');
ok('neues Gerät gilt nicht als schon erinnert', (await q('select 1 from public.geraete where zuletzt_erinnert is null')).length === 2);
await db.exec("update public.geraete set zeit_woche = '19:15' where adresse like '%l1'");
await db.exec(mit('geheim-2')); await db.exec(sql);
ok('mehrfach ausführbar, Geräte und Uhrzeiten bleiben', (await q("select zeit_woche::text z from public.geraete where adresse like '%l1'"))[0].z === '19:15:00' && (await q('select count(*)::int n from public.geraete'))[0].n === 2);
ok('Geheimnis nur einmal, letzter echter Wert gilt', JSON.stringify(await q('select name, secret from vault.secrets')) === '[{"name":"hasebau_zeitplan","secret":"geheim-2"}]');
const jobs = await q('select * from cron.job'); await db.exec(jobs[0].command); const ruf = (await q('select * from net.rufe'))[0];
ok('ein Zeitplan, jede Viertelstunde, Geheimnis kommt aus Vault', jobs.length === 1 && jobs[0].schedule === '*/15 * * * *' && !/geheim-/.test(jobs[0].command) && ruf.headers['x-zeitplan-geheimnis'] === 'geheim-2' && ruf.url.endsWith('/functions/v1/erinnerung'));
ok('Datei enthält kein Geheimnis', /HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN/.test(roh));

// ---------------------------------------------------------------- Rechte
const nein = (m) => /permission denied/.test(m);
for (const r of ['anon', 'authenticated']) ok(r + ' darf nicht belegen', nein(await als(r, r === 'anon' ? '' : L, () => geht('select * from public.geraete_belegen()'))));
ok('anon darf nicht anmelden', nein(await als('anon', '', () => geht(`select public.geraet_anmelden('${APPLE}x', '${K}', '${A}', '18:00', '14:00')`))));
for (const s of ['select * from public.geraete', 'delete from public.geraete', "update public.geraete set zeit_woche = '10:00'", `insert into public.geraete (user_id, adresse, p256dh, auth) values ('${L}', '${APPLE}x', '${K}', '${A}')`]) ok('anon: ' + s.slice(0, 22), nein(await als('anon', '', () => geht(s))));
ok('service_role darf belegen, lesen, löschen', await als('service_role', '', () => geht("select * from public.geraete_belegen('2020-01-01 00:00+01')")) === '' && await als('service_role', '', () => geht('select * from public.geraete')) === '' && await als('service_role', '', () => geht("delete from public.geraete where adresse = 'x'")) === '');
const rechte = (await q(`select proname, proacl::text a, proconfig::text c, prosecdef s from pg_proc where proname in ('geraet_anmelden', 'geraete_belegen') order by 1`));
ok('Rechte genau wie gewollt, search_path fest', rechte.length === 2 && rechte.every((r) => r.s && /search_path/.test(r.c) && !/anon=|[{,]=/.test(r.a)) && /authenticated=X/.test(rechte[0].a) && !/service_role=/.test(rechte[0].a) && !/authenticated=/.test(rechte[1].a) && /service_role=X/.test(rechte[1].a), JSON.stringify(rechte));
const sicht = await als('authenticated', L, () => q('select user_id from public.geraete')); ok('sieht nur eigene Geräte', sicht.length === 1 && sicht[0].user_id === L);
await als('authenticated', L, () => geht("update public.geraete set zeit_woche = '05:00'")); await als('authenticated', L, () => geht("delete from public.geraete where adresse like '%p1'"));
ok('fremde nicht ändern oder löschen, eigene Uhrzeit schon', (await q("select zeit_woche::text z from public.geraete where adresse like '%p1'"))[0]?.z === '18:00:00' && (await q("select zeit_woche::text z from public.geraete where adresse like '%l1'"))[0].z === '05:00:00');
for (const s of [`user_id = '${P}'`, "adresse = 'https://web.push.apple.com/z'", 'zuletzt_erinnert = null', "auth = 'x'"]) ok('nicht direkt änderbar: ' + s.split(' ')[0], nein(await als('authenticated', L, () => geht('update public.geraete set ' + s))));
ok('direkt anlegen geht nicht', nein(await als('authenticated', L, () => geht(`insert into public.geraete (user_id, adresse, p256dh, auth) values ('${L}', '${APPLE}x', '${K}', '${A}')`))));
ok('ohne Person kein Gerät', /Nicht angemeldet/.test(await melde('', 'x')));
for (const a of ['https://boese.de/', 'http://web.push.apple.com/', 'https://push.apple.com.boese.de/', 'https://boesepush.apple.com/']) ok('Adresse abgelehnt: ' + a, /geraete_adresse/.test(await als('authenticated', L, () => geht(`select public.geraet_anmelden('${a}x', '${K}', '${A}', '18:00', '14:00')`))));
for (const z of ['18:10', '18:00:30', '24:00']) ok('nur Viertelstunden: ' + z, /viertelstunden/.test(await als('authenticated', L, () => geht(`select public.geraet_anmelden('${APPLE}x', '${K}', '${A}', '${z}', '14:00')`))));

// ---------------------------------------------------------------- Personenwechsel und neue Adresse
await db.exec("delete from public.geraete"); await melde(L, 'g'); await db.exec("update public.geraete set zuletzt_erinnert = '2026-12-01'"); await melde(P, 'g');
let z = await q('select user_id, zuletzt_erinnert::text d from public.geraete'); ok('gleiches Gerät, andere Person: gehört nur noch ihr', z.length === 1 && z[0].user_id === P && z[0].d === '2026-12-01');
await melde(P, 'neu', `, '${APPLE}g'`); z = await q('select adresse, zuletzt_erinnert::text d from public.geraete'); ok('neue Adresse ersetzt die alte, Tag bleibt', z.length === 1 && z[0].adresse.endsWith('neu') && z[0].d === '2026-12-01');
await melde(L, 'l', `, '${APPLE}neu'`); ok('fremde alte Adresse bleibt unberührt', (await q('select 1 from public.geraete')).length === 2);
await melde(L, 'l', ", null, '2099-01-01'"); ok('Tag aus der Zukunft wird gekappt', (await q("select zuletzt_erinnert <= (now() at time zone 'Europe/Berlin')::date k from public.geraete where adresse like '%/l'"))[0].k);

// ---------------------------------------------------------------- Fälligkeit (18:00 Mo–Fr, 14:00 Sa/So)
const frisch = async (o = '') => { await db.exec(`delete from public.geraete; delete from public.rauchtage; insert into public.geraete (user_id, adresse, p256dh, auth) values ('${L}', '${APPLE}l', '${K}', '${A}'); ${o}`); };
const belege = async (t) => als('service_role', '', () => q('select * from public.geraete_belegen($1)', [t]));
const faellig = async (n, t, soll, o) => { await frisch(o); const r = await belege(t); ok(`${n}: ${soll ? 'fällig' : 'nicht fällig'}`, r.length === (soll ? 1 : 0), t); return r[0]; };
const tag = (d, a, wer = L) => `insert into public.rauchtage values ('${wer}', '${d}', ${a});`;
await faellig('Montag 17:59', '2027-01-04 17:59:59+01', false); await faellig('Montag 18:00', '2027-01-04 18:00+01', true);
await faellig('Montag 23:59', '2027-01-04 23:59:59+01', true); await faellig('Montag 14:00', '2027-01-04 14:00+01', false);
await faellig('eingetragen', '2027-01-04 18:00+01', false, tag('2027-01-04', 2)); await faellig('rauchfrei eingetragen', '2027-01-04 18:00+01', false, tag('2027-01-04', 0));
await faellig('nur gestern eingetragen', '2027-01-04 18:00+01', true, tag('2027-01-03', 2)); await faellig('nur die andere Person hat eingetragen', '2027-01-04 18:00+01', true, tag('2027-01-04', 2, P));
await faellig('heute schon erinnert', '2027-01-04 20:00+01', false, "update public.geraete set zuletzt_erinnert = '2027-01-04';"); await faellig('gestern erinnert', '2027-01-04 18:00+01', true, "update public.geraete set zuletzt_erinnert = '2027-01-03';");
await faellig('Feiertag wie normaler Tag (Neujahr, Freitag) 14:00', '2027-01-01 14:00+01', false); await faellig('Neujahr 18:00', '2027-01-01 18:00+01', true);
// Freitag auf Samstag, Sonntag auf Montag
await frisch(); const lauf = []; for (const t of ['2027-01-08 17:45', '2027-01-08 18:00', '2027-01-08 18:15', '2027-01-09 00:00', '2027-01-09 13:45', '2027-01-09 14:00', '2027-01-09 18:00', '2027-01-10 13:45', '2027-01-10 14:00', '2027-01-11 00:00', '2027-01-11 14:00', '2027-01-11 18:00', '2027-01-11 18:00']) if ((await belege(t + '+01')).length) lauf.push(t.slice(8));
ok('Freitag 18, Samstag 14, Sonntag 14, Montag 18, je einmal', lauf.join() === '08 18:00,09 14:00,10 14:00,11 18:00', lauf.join());
// Mitternacht: verpasst bleibt verpasst
await faellig('Dienstag 00:00 nach offenem Montag', '2027-01-05 00:00+01', false); await faellig('23:30 UTC ist in Berlin schon morgen', '2027-01-04 23:30+00', false);
let r = await faellig('Montag 23:45', '2027-01-04 23:45+01', true); ok('Rest bis Mitternacht: 15 Minuten', r?.rest_sekunden === 900, r?.rest_sekunden);
// Zeitumstellung 28.03.2027 und 31.10.2027, beides Sonntage
await faellig('Sommerzeit 13:59', '2027-03-28 11:59+00', false); await faellig('Sommerzeit 14:00', '2027-03-28 12:00+00', true); await faellig('Winterzeit 13:59', '2027-10-31 12:59+00', false); await faellig('Winterzeit 14:00', '2027-10-31 13:00+00', true);
await faellig('Montag nach Sommerzeit 18:00', '2027-03-29 16:00+00', true); await faellig('Montag nach Winterzeit 17:00', '2027-11-01 16:00+00', false);
const nacht = "update public.geraete set zeit_ende = '00:00';";
r = await faellig('kurzer Tag ab 0 Uhr', '2027-03-28 00:00+01', true, nacht); ok('kurzer Tag hat 23 Stunden', r?.rest_sekunden === 23 * 3600); r = await faellig('langer Tag ab 0 Uhr', '2027-10-31 00:00+02', true, nacht); ok('langer Tag hat 25 Stunden', r?.rest_sekunden === 25 * 3600);
await faellig('Stunde doppelt: schon erinnert', '2027-10-31 02:30+01', false, "update public.geraete set zeit_ende = '02:30', zuletzt_erinnert = '2027-10-31';");
// je Gerät eigene Uhrzeit
await frisch(`insert into public.geraete (user_id, adresse, p256dh, auth, zeit_woche) values ('${L}', '${APPLE}l2', '${K}', '${A}', '20:30');`);
ok('zwei Geräte, zwei Uhrzeiten', (await belege('2027-01-04 18:00+01')).length === 1 && (await belege('2027-01-04 20:30+01')).map((x) => x.adresse).join() === APPLE + 'l2');

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
