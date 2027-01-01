// Tests für supabase/umbau-alle-arten.sql im Zusammenspiel mit den älteren Umbauten, gegen PGlite (PostgreSQL als WebAssembly):
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/alle-arten-sql.test.mjs
// PGlite hat nur eine Verbindung: Wirklich gleichzeitige Starts prüft tests/gleichzeitig-sql.test.mjs.
import { SQL, ALT, AKTIV, GRUNDLAGE, KONTEN } from './sql-grundlage.mjs';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const gleich = (n, ist, soll) => ok(n, JSON.stringify(ist) === JSON.stringify(soll), `${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`);
const [L, P, M, N] = KONTEN, APPLE = 'https://web.push.apple.com/', K = 'B' + 'x'.repeat(86), A = 'y'.repeat(22), HEUTE = "(now() at time zone 'Europe/Berlin')::date";
let db;
const q = async (s, p) => (await db.query(s, p)).rows;
const geht = async (s) => { try { await db.query(s); return ''; } catch (e) { return `${e.code} ${e.message}`; } };
const neueDb = async (folge = '', aus = SQL) => { db = new PGlite(); await db.exec(GRUNDLAGE); for (const d of folge) await db.exec(aus[d]); };
async function als(rolle, wer, tu) { await db.exec(`set role ${rolle}; select set_config('request.jwt.claim.sub', '${wer || ''}', false)`); try { return await tu(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)"); } }
const aktiv = async () => Object.values((await q(AKTIV))[0]).map(Number).join('');
const nein = (m) => /^42501/.test(m);

// ---------------------------------------------------------------- Voraussetzungen und Reihenfolge
for (const [vor, satz] of [['', /umbau-erinnerung/], ['G', /umbau-erinnerung/], ['EG', /umbau-challenge\.sql/], ['ECG', /umbau-challenge-mitteilungen/], ['ECM', /umbau-gewohnheiten/]]) {
  await neueDb(vor); let m = ''; try { await db.exec(SQL.N); } catch (e) { m = e.message; await db.exec('rollback'); }
  ok('Voraussetzung fehlt (vorher: ' + (vor || 'nichts') + '): klare Meldung', satz.test(m) && /nichts geändert/.test(m), m);
  ok('… und nichts geändert', /^0/.test(await aktiv()) && !(await q("select 1 from information_schema.columns where table_name = 'challenges' and column_name = 'art'")).length);
}
ok('ALT ist wirklich ohne Abfrage, SQL mit', ['E', 'C', 'M'].every((d) => SQL[d].includes('$wenn$') && !ALT[d].includes('$wenn$') && /function public\.(challenge_starten|geraete_belegen)\(/.test(ALT[d])));

// So sieht die Datenbank heute aus: Umbauten von früher, Geräte, eine laufende und eine beendete Challenge
await neueDb('ECMG', ALT);
const melde = (wer, a, e = true, c = true) => als('authenticated', wer, () => geht(`select public.geraet_eintragen('${APPLE}${a}', '${K}', '${A}', '18:00', '14:00', ${e}, ${c})`));
await melde(L, 'l'); await melde(P, 'p', false, true); await db.exec("update public.geraete set zeit_woche = '19:15', zuletzt_erinnert = '2026-12-31'");
await db.exec(`insert into public.challenges (ersteller, beginn, dauer, erstellt) values ('${L}', '2026-01-01', 7, '2025-12-30');
  insert into public.challenge_teilnahme select id, '${L}' from public.challenges`);
await als('authenticated', L, () => q(`select public.challenge_starten(${HEUTE}, 14)`));
const inhalt = async () => JSON.stringify([await q('select id, ersteller, beginn::text, dauer, erstellt::text, auswertung::text from public.challenges order by erstellt'), await q('select * from public.challenge_teilnahme order by 1, 2'), await q('select * from public.geraete order by adresse'), await q('select * from cron.job'), await q('select name, secret from vault.secrets')]);
const felder = async () => JSON.stringify(await q("select proname, pg_get_function_arguments(oid) a, pg_get_function_result(oid) r from pg_proc where proname in ('geraete_belegen', 'challenge_belegen', 'geraet_eintragen', 'geraet_anmelden') order by 1")), FELDER = await felder();
const davor = await inhalt(); gleich('vorher nicht aktiv', await aktiv(), '000');
await db.exec(SQL.N);
gleich('danach aktiv', await aktiv(), '111'); ok('die Funktion „erinnerung“ sieht vorher und nachher dieselben Felder: alte und neue laufen mit beidem', await felder() === FELDER); ok('Challenges, Geräte, Zeitplan und Geheimnis unverändert', await inhalt() === davor);
gleich('laufende und beendete Challenge bleiben Gras', (await q('select distinct art from public.challenges')).map((z) => z.art), ['gras']);

const bild = async () => JSON.stringify([await inhalt(),
  await q("select oid::regprocedure::text f, prosrc, proacl::text a, proconfig::text c, prosecdef from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^(geraet|challenge)' order by 1"),
  await q("select table_name, column_name, column_default, is_nullable from information_schema.columns where table_schema = 'public' order by 1, 2"),
  await q("select conrelid::regclass::text t, conname, pg_get_constraintdef(oid) d from pg_constraint where connamespace = 'public'::regnamespace order by 1, 2"),
  await q("select relname, relacl::text a, relrowsecurity r from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1"),
  await q('select tablename, policyname, cmd, qual, with_check from pg_policies order by 1, 2')]);
const mische = (s) => (s.length < 2 ? [s] : [...s].flatMap((c, i) => mische(s.slice(0, i) + s.slice(i + 1)).map((r) => c + r)));
const soll = await bild(); let abweichend = '';
for (const folge of mische('ECMGN')) for (const d of folge) { await db.exec(SQL[d]); if (!abweichend && await bild() !== soll) abweichend = folge + ' nach ' + d; }
ok('alle 120 Reihenfolgen der fünf Dateien: jedes Mal alles wie vorher', !abweichend, abweichend);
for (const folge of mische('ECMG').filter((f) => f.indexOf('M') > f.indexOf('E') && f.indexOf('M') > f.indexOf('C'))) { await neueDb(folge); await db.exec(SQL.N); gleich('neue Datenbank, ' + folge + 'N', await aktiv(), '111'); }

// Alte Kopien aus dem SQL Editor: Die Abfrage zeigt es, noch einmal ausführen heilt es
for (const [d, zeigt] of [['E', '110'], ['M', '110'], ['C', '101']]) { await db.exec(ALT[d]); gleich('alte Kopie ' + d + ': die Abfrage zeigt es', await aktiv(), zeigt); await db.exec(SQL.N); gleich('… und der neue Umbau heilt es', await aktiv(), '111'); }

// ---------------------------------------------------------------- Challenge starten
const start = (wer, rest, rolle = 'authenticated') => als(rolle, wer, () => geht(`select public.challenge_starten(${rest})`));
const art = async () => (await q('select art, dauer from public.challenges')).map((z) => z.art + z.dauer).join(), leer = () => db.exec('delete from public.challenges');
await leer(); ok('nur eine Funktion mit dem Namen', (await q("select 1 from pg_proc where proname = 'challenge_starten'")).length === 1);
gleich('v34 startet mit zwei Angaben', await start(L, `p_beginn => ${HEUTE}, p_dauer => 7`), ''); gleich('… und es ist Gras', await art(), 'gras7');
ok('eine zweite für eine andere Art geht nicht', /^23P01/.test(await start(P, `p_beginn => ${HEUTE} + 3, p_dauer => 7, p_art => 'bier'`))); gleich('es bleibt bei einer', await art(), 'gras7');
for (const a of ['gras', 'zigaretten', 'bier']) { await leer(); gleich('v35 startet ' + a, await start(P, `p_beginn => ${HEUTE}, p_dauer => 3, p_art => '${a}'`), ''); gleich('… mit dieser Art', await art(), a + '3'); }
ok('wer startet, macht mit', (await q('select user_id from public.challenge_teilnahme')).map((z) => z.user_id).join() === P);
await leer(); for (const a of ["''", "'Bier'", "'a'", "'<b>'", "'" + 'x'.repeat(21) + "'", 'null']) ok('Art abgelehnt: ' + a, /^22023/.test(await start(L, `${HEUTE}, 7, ${a}`))); gleich('nichts angelegt', await art(), '');
for (const [b, d] of [[HEUTE + ' - 1', 7], [HEUTE + ' + 31', 7], [HEUTE, 0], [HEUTE, 101]]) ok(`Grenzen wie bisher: ${d}`, /^22023/.test(await start(L, `${b}, ${d}, 'bier'`)));
await start(L, `${HEUTE}, 7, 'bier'`);
gleich('mitmachen kann jeder, auch wer Bier nicht verfolgt', await als('authenticated', M, () => geht(`insert into public.challenge_teilnahme select id, '${M}' from public.challenges`)), '');
ok('zweites Mitmachen: 23505, nichts doppelt', /^23505/.test(await als('authenticated', M, () => geht(`insert into public.challenge_teilnahme select id, '${M}' from public.challenges`))) && (await q('select 1 from public.challenge_teilnahme')).length === 2);

// ---------------------------------------------------------------- Rechte
ok('anon startet nicht', nein(await start('', `${HEUTE}, 7, 'bier'`, 'anon'))); ok('ohne Person kein Start', nein(await start('', `${HEUTE}, 7, 'bier'`)));
for (const s of ["update public.challenges set art = 'gras'", `insert into public.challenges (ersteller, beginn, dauer, art) values ('${L}', ${HEUTE}, 7, 'bier')`]) ok('nicht direkt: ' + s.slice(0, 22), nein(await als('authenticated', L, () => geht(s))));
gleich('Art ist für alle lesbar', await als('authenticated', N, async () => (await q('select art from public.challenges'))[0].art), 'bier'); ok('anon liest nichts', nein(await als('anon', '', () => geht('select art from public.challenges'))));
for (const r of ['anon', 'authenticated']) ok(r + ' darf nicht belegen', nein(await als(r, L, () => geht('select * from public.geraete_belegen()'))));
ok('search_path fest, security definer', (await q("select prosecdef s, proconfig::text c from pg_proc where proname in ('challenge_starten', 'geraete_belegen')")).every((f) => f.s && /search_path/.test(f.c)));

// ---------------------------------------------------------------- Erinnerung: wer wird erinnert? Montag, 04.01.2027, 18:00
const belege = async (t = '2027-01-04 18:00+01') => (await als('service_role', '', () => q('select adresse, rest_sekunden r from public.geraete_belegen($1)', [t]))).map((z) => z.adresse.slice(APPLE.length)).sort().join();
const wahl = (wer, a, an) => `insert into public.gewohnheiten (user_id, art, verfolgt) values ('${wer}', '${a}', ${an}) on conflict (user_id, art) do update set verfolgt = ${an};`;
const tag = (a, n = 0, wer = L, d = '2027-01-04') => (a === 'gras' ? `insert into public.rauchtage values ('${wer}', '${d}', ${n});` : `insert into public.zaehltage values ('${wer}', '${d}', '${a}', ${n});`);
const frisch = async (o = '') => { await db.exec('delete from public.geraete; delete from public.rauchtage; delete from public.zaehltage; delete from public.gewohnheiten; update public.geraete set zuletzt_erinnert = null;'); await melde(L, 'l'); await db.exec(o); };
const pruefe = async (n, soll, ...o) => { await frisch(o.join('')); gleich(n, await belege(), soll ? 'l' : ''); };
const G0 = wahl(L, 'gras', false), G1 = wahl(L, 'gras', true), Z1 = wahl(L, 'zigaretten', true), B1 = wahl(L, 'bier', true), B0 = wahl(L, 'bier', false);
await pruefe('keine Zeile: Gras fehlt', true); await pruefe('keine Zeile: Gras da', false, tag('gras'));
await pruefe('nur Bier, fehlt', true, G0, B1); await pruefe('nur Bier, da', false, G0, B1, tag('bier', 2)); await pruefe('Gras aus: fehlendes Gras zählt nicht', false, G0, B1, tag('bier'));
await pruefe('Bier aus: zählt nicht', false, B0, tag('gras')); await pruefe('Zeile nur für Bier: Gras gilt weiter', true, B1, tag('bier'));
await pruefe('drei Arten, nichts da', true, G1, Z1, B1); await pruefe('drei Arten, alles da', false, G1, Z1, B1, tag('gras', 1), tag('zigaretten'), tag('bier', 3));
for (const fehlt of ['gras', 'zigaretten', 'bier']) await pruefe('drei Arten, es fehlt nur ' + fehlt, true, Z1, B1, ...['gras', 'zigaretten', 'bier'].filter((a) => a !== fehlt).map((a) => tag(a)));
await pruefe('alles aus (zwei Geräte zugleich): gilt wie in der App als Gras', true, G0, B0); await pruefe('… Gras da', false, G0, B0, tag('gras'));
await pruefe('nur gestern eingetragen', true, G0, B1, tag('bier', 1, L, '2027-01-03')); await pruefe('andere Person zählt nicht', true, G0, B1, tag('bier', 1, P), wahl(P, 'bier', true));
await pruefe('Schalter aus: nie', false, Z1, B1, 'update public.geraete set erinnerung = false;');
await frisch(Z1 + B1); await melde(L, 'l2'); await melde(P, 'p'); await db.exec(`update public.geraete set zeit_woche = '20:00' where adresse like '%l2'; ${tag('gras', 0, P)}`);
gleich('drei Arten fehlen: eine Erinnerung je Gerät, zur eigenen Uhrzeit', [await belege(), await belege('2027-01-04 18:15+01'), await belege('2027-01-04 20:00+01'), await belege('2027-01-04 23:45+01')], ['l', '', 'l2', '']);
await frisch(B1); gleich('nach der Erinnerung nur eins eingetragen: keine zweite', [await belege(), (await db.exec(tag('gras')), await belege('2027-01-04 19:00+01'))], ['l', '']);
await frisch(G0 + B1); gleich('Uhrzeiten wie bisher: 17:59 nein, Samstag 14:00 ja', [await belege('2027-01-04 17:59+01'), await belege('2027-01-09 13:59+01'), await belege('2027-01-09 14:00+01')], ['', '', 'l']);

// ---------------------------------------------------------------- Tag der Umstellung: weder doppelt noch gar nicht
/** schritte: Uhrzeit = ein Lauf des Zeitplans, sonst ein Umbau. Liefert die Uhrzeiten, zu denen etwas kam. */
async function umstellung(o, ...schritte) {
  await db.exec(ALT.E + ALT.M + ALT.C); await db.exec('drop function public.challenge_starten(date, integer, text)'); gleich('Ausgangslage ist die alte Fassung', await aktiv(), '000'); await frisch(o);
  const kam = []; for (const s of schritte) { if (s.length === 1) await db.exec(SQL[s]); else if (await belege((s.includes(' ') ? s : '2027-01-04 ' + s) + '+01')) kam.push(s); } return kam;
}
gleich('vor dem Umbau erinnert: heute nicht noch einmal, morgen wieder', await umstellung('', '17:45', '18:00', 'N', '18:15', '23:45', '2027-01-05 17:45', '2027-01-05 18:00', '2027-01-05 18:15'), ['18:00', '2027-01-05 18:00']);
gleich('Umbau vor der Uhrzeit: genau eine', await umstellung('', '12:00', 'N', '17:45', '18:00', '18:15'), ['18:00']);
gleich('Umbau zwischen zwei Läufen, mehrfach', await umstellung(Z1 + B1, '17:45', 'N', 'N', '18:00', 'N', '18:15', 'E', 'M', '18:30'), ['18:00']);
gleich('Lauf um 18:00 fiel wegen des Umbaus aus: der nächste holt ihn nach', await umstellung('', '17:45', 'N', '18:15', '18:30'), ['18:15']);
gleich('Gras da, Bier fehlt: kommt nach dem Umbau, einmal', await umstellung(B1 + tag('gras'), '18:00', 'N', '18:15', '18:30'), ['18:15']);
gleich('Gras aus, alt erinnert: nach dem Umbau nicht noch einmal', await umstellung(G0 + B1, '18:00', 'N', '18:15', '23:45'), ['18:00']);
gleich('alles da: gar keine', await umstellung(B1 + tag('gras') + tag('bier'), '18:00', 'N', '18:15'), []);
gleich('Umbau am Samstag um 14:05', await umstellung('', '2027-01-09 14:00', 'N', '2027-01-09 14:15', '2027-01-10 14:00'), ['2027-01-09 14:00', '2027-01-10 14:00']);

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
