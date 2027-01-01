// Wirklich gleichzeitige Zugriffe gegen ein echtes PostgreSQL mit mehreren Verbindungen: Starts, Mitmachen, Erinnerung, Umbau bei laufendem Betrieb.
//   npm install --prefix "$TMPDIR/echt" pg@8 embedded-postgres@17.12.0-beta.19
//   ECHT="$TMPDIR/echt" node tests/gleichzeitig-sql.test.mjs
// Startet ein eigenes PostgreSQL in einem Wegwerf-Ordner und räumt es danach weg. Läuft schon eins auf diesem Rechner (z. B. Docker), genügt pg:
//   ECHT="$TMPDIR/echt" PGURL="postgres://postgres:test@localhost:5432/postgres" node tests/gleichzeitig-sql.test.mjs
// Dort legt der Test eine eigene Datenbank an und löscht nur sie. Andere Rechner als localhost lehnt er ab, damit er nie die echte trifft.
// In der Sandbox von Claude Code läuft er nicht: Sie verbietet PostgreSQL den gemeinsamen Speicher (shmget).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { SQL, ALT, AKTIV, AKTIV_B, GRUNDLAGE, KONTEN } from './sql-grundlage.mjs';
if (!process.env.ECHT) { console.log('ÜBERSPRUNGEN: ECHT nicht gesetzt, gleichzeitige Zugriffe wurden nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const holen = createRequire(path.join(path.resolve(process.env.ECHT), 'x.js')), pg = holen('pg');
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const gleich = (n, ist, soll) => ok(n, JSON.stringify(ist) === JSON.stringify(soll), `${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`);
const warte = (ms) => new Promise((f) => setTimeout(f, ms));

let url = process.env.PGURL, eigen = null, ordner = '';
if (url) { const h = new URL(url).hostname; if (!['localhost', '127.0.0.1', '[::1]'].includes(h)) { console.log('FEHLER: PGURL muss auf localhost zeigen, nicht auf ' + h); process.exit(1); } } else {
  const { default: Echt } = await import(pathToFileURL(holen.resolve('embedded-postgres')).href), port = 20000 + Math.floor(Math.random() * 20000);
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'purrpose-pg-'));
  eigen = new Echt({ databaseDir: path.join(ordner, 'daten'), port, user: 'postgres', password: 'test', persistent: false, onLog: () => {}, onError: () => {} });
  try { await eigen.initialise(); await eigen.start(); } catch (e) { fs.rmSync(ordner, { recursive: true, force: true }); console.log('FEHLER: PostgreSQL startet nicht: ' + String((e && e.message) || e).slice(0, 600)); process.exit(1); }
  url = `postgres://postgres:test@localhost:${port}/postgres`;
}
const NAME = 'purrpose_test_' + Date.now().toString(36), offen = [];
const verbinde = async (db = NAME) => { const u = new URL(url); u.pathname = '/' + db; const c = new pg.Client({ connectionString: u.href }); c.on('error', () => {}); await c.connect(); offen.push(c); return c; };
const wurzel = await verbinde(new URL(url).pathname.slice(1) || 'postgres');
try {
  await wurzel.query(`create database ${NAME}`);
  const chef = await verbinde(), q = async (s, p) => (await chef.query(s, p)).rows;
  // Rollen gelten für den ganzen Server, beim zweiten Lauf gibt es sie schon
  await chef.query(GRUNDLAGE.replace(/create role (\w+)( bypassrls)?;/g, "do $r$ begin if not exists (select 1 from pg_roles where rolname = '$1') then create role $1$2; end if; end $r$;"));
  for (const d of 'ECMG') await chef.query(ALT[d]);
  await chef.query(SQL.N);
  console.log((await q('select version()'))[0].version); gleich('neuer Stand aktiv', Object.values((await q(AKTIV))[0]), [true, true, true]);

  const ANZAHL = 8, leute = await Promise.all(Array.from({ length: ANZAHL }, () => verbinde())), HEUTE = "(now() at time zone 'Europe/Berlin')::date";
  const beginne = async (c, rolle, wer) => { await c.query(`begin; set local role ${rolle}`); await c.query("select set_config('request.jwt.claim.sub', $1, true)", [wer]); };
  /** Eine Anfrage wie über die Schnittstelle: eigene Transaktion, Rolle und Person nur darin. Liefert '' oder den Fehlercode. */
  const anfrage = async (c, wer, s, rolle = 'authenticated') => { await beginne(c, rolle, wer); try { const r = await c.query(s); await c.query('commit'); return rolle === 'service_role' ? r.rows : ''; } catch (e) { await c.query('rollback'); return e.code || e.message; } };
  const START = [`p_beginn => ${HEUTE}, p_dauer => 7`, ...['gras', 'zigaretten', 'bier'].map((a) => `p_beginn => ${HEUTE} + 1, p_dauer => 14, p_art => '${a}'`)].map((a) => `select public.challenge_starten(${a})`);
  const zaehle = (l) => l.reduce((m, x) => ({ ...m, [x || 'gut']: (m[x || 'gut'] || 0) + 1 }), {}), leer = () => chef.query('delete from public.challenges');

  // ---------------------------------------------------------------- Starts: v34 und v35 durcheinander, jede Art
  const runden = []; let zeilen = true;
  for (let r = 0; r < 25; r++) {
    await leer(); runden.push(zaehle(await Promise.all(leute.map((c, i) => anfrage(c, KONTEN[i % 4], START[(i + r) % 4])))));
    const [n] = await q('select (select count(*)::int from public.challenges) c, (select count(*)::int from public.challenge_teilnahme) t'); if (n.c !== 1 || n.t !== 1) zeilen = false;
  }
  ok(`25 × ${ANZAHL} gleichzeitige Starts: je genau einer gewinnt, der Rest bekommt 23P01, kein Deadlock`, runden.every((x) => x.gut === 1 && x['23P01'] === ANZAHL - 1), JSON.stringify(runden));
  ok('… und es gibt danach eine Challenge mit einer Person', zeilen);

  // ---------------------------------------------------------------- Der zweite Start wartet auf den ersten
  const pid = async (c) => (await c.query('select pg_backend_pid() p')).rows[0].p;
  const wartet = async (p) => { for (let i = 0; i < 100; i++) { if ((await q("select 1 from pg_stat_activity where pid = $1 and wait_event_type = 'Lock'", [p])).length) return true; await warte(20); } return false; };
  for (const [ende, soll] of [['commit', '23P01'], ['rollback', '']]) {
    await leer(); const [a, b] = leute, p = await pid(b);
    await beginne(a, 'authenticated', KONTEN[0]); await a.query(START[3]);
    const zweiter = anfrage(b, KONTEN[1], START[0]); ok('zweiter Start wartet', await wartet(p)); await a.query(ende);
    gleich('erster endet mit ' + ende, await zweiter, soll); gleich('… es bleibt eine, mit der richtigen Art', (await q('select art from public.challenges')).map((z) => z.art), [ende === 'commit' ? 'bier' : 'gras']);
  }

  // ---------------------------------------------------------------- Mitmachen: zwei Tipps oder zwei Geräte zugleich
  await leer(); await anfrage(leute[0], KONTEN[0], START[3]);
  gleich('achtmal zugleich mitmachen: einmal dabei', zaehle(await Promise.all(leute.map((c) => anfrage(c, KONTEN[1], `insert into public.challenge_teilnahme select id, '${KONTEN[1]}' from public.challenges`)))), { gut: 1, 23505: ANZAHL - 1 });
  gleich('achtmal zugleich einschalten: eine Zeile', [zaehle(await Promise.all(leute.map((c) => anfrage(c, KONTEN[1], `insert into public.gewohnheiten (user_id, art, verfolgt) values ('${KONTEN[1]}', 'bier', true) on conflict (user_id, art) do update set verfolgt = excluded.verfolgt`)))), (await q('select count(*)::int n from public.gewohnheiten'))[0].n], [{ gut: ANZAHL }, 1]);

  // ---------------------------------------------------------------- Erinnerung: überschneiden sich Läufe, bekommt jedes Gerät eine
  const geraete = (n) => Array.from({ length: n }, (_, i) => `('${KONTEN[i % 4]}', 'https://web.push.apple.com/g${i}', '${'B' + 'x'.repeat(86)}', '${'y'.repeat(22)}')`).join();
  let doppelt = '';
  for (let r = 0; r < 10; r++) {
    await chef.query('delete from public.geraete'); await chef.query(`insert into public.geraete (user_id, adresse, p256dh, auth) values ${geraete(40)}`);
    const l = (await Promise.all(leute.map((c) => anfrage(c, '', "select adresse from public.geraete_belegen('2027-01-04 18:00+01')", 'service_role')))), alle = l.flatMap((x) => (Array.isArray(x) ? x.map((z) => z.adresse) : [String(x)]));
    if (alle.length !== 40 || new Set(alle).size !== 40) doppelt = `${alle.length} statt 40: ${alle.filter((x) => !x.startsWith('https')).join()}`;
  }
  ok('10 × acht Läufe zugleich, 40 Geräte: jedes genau einmal', !doppelt, doppelt);

  // ---------------------------------------------------------------- Boris: 14:30 und 21:00 (umbau-boris.sql)
  await chef.query(SQL.B); gleich('umbau-boris aktiv', Object.values((await q(AKTIV_B))[0]), [true, true, true]);
  const BELEGE = (t) => `select adresse from public.geraete_belegen('2027-01-04 ${t}+01')`; let falsch = '';
  for (let r = 0; r < 10; r++) {
    await chef.query('delete from public.geraete'); await chef.query(`insert into public.geraete (user_id, adresse, p256dh, auth, seit) select user_id, adresse, p256dh, auth, '2026-12-01' from (values ${geraete(40)}) g (user_id, adresse, p256dh, auth)`.replace('select user_id', 'select user_id::uuid'));
    for (const t of ['14:30', '14:45', '21:00', '21:15']) {
      const alle = (await Promise.all(leute.map((c) => anfrage(c, '', BELEGE(t), 'service_role')))).flatMap((x) => (Array.isArray(x) ? x.map((z) => z.adresse) : [String(x)])), soll = /45|15/.test(t) ? 0 : 40;
      if (alle.length !== soll || new Set(alle).size !== soll) falsch = `${t}: ${alle.length} statt ${soll}`;
    }
  }
  ok('10 × acht Läufe zugleich je Zeit, 40 Geräte: um 14:30 und 21:00 jedes genau einmal', !falsch, falsch);
  {
    await chef.query('update public.geraete set zuletzt_zeit = null, zuletzt_erinnert = null'); const [a, b] = leute, p = await pid(b);
    await beginne(a, 'service_role', ''); const erster = (await a.query(BELEGE('21:00'))).rows.length, zweiter = anfrage(b, '', BELEGE('21:00'), 'service_role');
    ok('der zweite Lauf wartet auf den ersten', await wartet(p)); await a.query('commit'); gleich('… und bekommt dann nichts', [erster, await zweiter], [40, []]);
    await chef.query('update public.geraete set zuletzt_zeit = null, zuletzt_erinnert = null'); await beginne(a, 'service_role', ''); await a.query(BELEGE('21:00')); const dann = anfrage(b, '', BELEGE('21:00'), 'service_role');
    ok('der zweite Lauf wartet wieder', await wartet(p)); await a.query('rollback'); gleich('bricht der erste ab, übernimmt der zweite', (await dann).length, 40);
  }

  // ---------------------------------------------------------------- Umbau, während jemand startet
  await leer(); const [a, b] = leute, p = await pid(b);
  await beginne(a, 'authenticated', KONTEN[0]); await a.query(START[3]);
  const umbau = b.query(SQL.N).then(() => '', (e) => e.code || e.message); ok('der Umbau wartet auf den offenen Start', await wartet(p)); await a.query('commit');
  gleich('… läuft dann durch, die Challenge bleibt', [await umbau, (await q('select art from public.challenges'))[0]?.art, ...Object.values((await q(AKTIV))[0])], ['', 'bier', true, true, true]);
} catch (e) { ok('Ablauf', false, e.stack); } finally {
  await Promise.all(offen.filter((c) => c !== wurzel).map((c) => c.end().catch(() => {})));
  await wurzel.query(`drop database if exists ${NAME}`).catch((e) => console.log('Testdatenbank blieb stehen:', e.message)); await wurzel.end().catch(() => {});
  if (eigen) { await eigen.stop().catch(() => {}); fs.rmSync(ordner, { recursive: true, force: true }); }
}
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
