// Gleichzeitige Zugriffe auf supabase/umbau-banden.sql mit echtem PostgreSQL und vielen Verbindungen. PGlite hat nur eine und kann das nicht zeigen, in der Sandbox von Claude Code startet PostgreSQL nicht.
//   npm install --prefix "$TMPDIR/echt" pg@8 embedded-postgres@17.12.0-beta.19 && ECHT="$TMPDIR/echt" node tests/gleichzeitig-banden-sql.test.mjs
// Dauert unter einer Minute, legt eine eigene Datenbank an und löscht sie wieder. Nur localhost.
import { HEUTE, BANDEN, konto } from './banden-grundlage.mjs';
import { oeffne } from './echt.mjs';
if (!process.env.ECHT) { console.log('ÜBERSPRUNGEN: ECHT nicht gesetzt (siehe Kopf der Datei). Gleichzeitiges ist damit nicht geprüft.'); process.exit(0); }
const db = await oeffne(); let gut = 0, schlecht = 0; const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, JSON.stringify(x)); } };
const q = async (s) => (await db.query(s)).rows, eins = async (s) => Object.values((await q(s))[0])[0];
try {
  for (const [i, s] of HEUTE.entries()) { await db.exec(s); if (!i) await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 4) i`); }
  await db.exec(BANDEN); await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(5, 200) i; insert into public.profile (user_id, gruppe, name) select id, id, 'P' from auth.users`);
  const leitungen = await Promise.all(Array.from({ length: 16 }, () => db.neu()));
  /** Ein Aufruf als diese Person in einer eigenen Transaktion. vorEnde läuft vor dem Abschluss, so lange hält sie ihre Sperren */
  const als = async (c, wer, sql, vorEnde, rolle = 'authenticated') => {
    await c.exec('begin'); try { await c.exec(`set local role ${rolle}`); await c.query("select set_config('request.jwt.claim.sub', $1, true)", [wer]); const r = (await c.query(sql)).rows; if (vorEnde) await vorEnde(); await c.exec('commit'); return r; }
    catch (e) { await c.exec('rollback'); return { fehler: e.code, text: e.message }; }
  };
  /** Alle zugleich, auf bis zu 16 Verbindungen */
  const zugleich = async (auftraege) => { const l = auftraege.map((a, i) => [a, i]), aus = []; await Promise.all(leitungen.map(async (c) => { for (let x; (x = l.shift());) aus[x[1]] = await als(c, ...x[0]); })); return aus; };
  const wartet = (ms) => new Promise((f) => setTimeout(f, ms));
  /** Eine Bande mit den Konten von … bis, die erste leitet. Liefert { id, code } */
  const bande = async (von, bis) => {
    await q(`delete from public.bande_mitglieder where user_id in (select id from auth.users where right(id::text, 12)::int between ${von} and ${bis + 60})`);
    const id = (await als(leitungen[0], konto(von), "select public.bande_gruenden('T', 'mond') id"))[0].id, code = await eins(`select code from public.bande_codes where bande = '${id}'`);
    if (bis > von) await q(`insert into public.bande_mitglieder (bande, user_id) select '${id}', id from auth.users where right(id::text, 12)::int between ${von + 1} and ${bis}`); return { id, code };
  };
  const zahl = (b) => eins(`select count(*)::int from public.bande_mitglieder where bande = '${b.id}'`), rein = (b) => `select public.bande_beitreten('${b.code}') ->> 'status' s`;

  let b = await bande(10, 58), zweiter;                                         // 49 Mitglieder
  const erster = await als(leitungen[1], konto(60), rein(b), async () => { zweiter = als(leitungen[2], konto(61), rein(b)); await wartet(300); }); zweiter = await zweiter;
  ok('letzter Platz: die erste Person bekommt ihn, die zweite wartet und hört „voll“', erster[0].s === 'ok' && zweiter[0].s === 'voll' && await zahl(b) === 50, [erster, zweiter]);
  b = await bande(10, 54); let r = await zugleich(Array.from({ length: 20 }, (_, i) => [konto(70 + i), rein(b)]));
  ok('20 wollen 5 Plätze: genau 5 kommen rein', r.filter((x) => x[0]?.s === 'ok').length === 5 && r.filter((x) => x[0]?.s === 'voll').length === 15 && await zahl(b) === 50, r);

  for (let i = 0; i < 10; i++) { await q(`delete from public.bande_mitglieder where user_id = '${konto(120)}'`); const c = await bande(100, 100), d = await bande(161, 161); r = await zugleich([[konto(120), rein(c)], [konto(120), rein(d)], [konto(120), "select public.bande_gruenden('Z', 'mond') s"]]);
    ok('drei Wege zugleich: am Ende in genau einer Bande', await eins(`select count(*)::int from public.bande_mitglieder where user_id = '${konto(120)}'`) === 1, r); await q(`delete from public.bande_mitglieder where user_id in ('${konto(100)}', '${konto(161)}', '${konto(120)}')`); }

  for (let i = 0; i < 10; i++) { b = await bande(100, 102); r = await zugleich([[konto(100), 'select public.bande_verlassen()'], [konto(101), 'select public.bande_verlassen()'], [konto(103), rein(b)], [konto(104), rein(b)], [konto(100), `select public.bande_leitung_abgeben('${konto(102)}')`]]);
    ok('Leitung geht, andere gehen und kommen: kein Deadlock, die Leitung ist Mitglied', !r.some((x) => x.fehler === '40P01') && await eins(`select exists (select 1 from public.banden b join public.bande_mitglieder m on m.bande = b.id and m.user_id = b.leitung where b.id = '${b.id}')`), r); }
  b = await bande(100, 103); r = await zugleich([100, 101, 102, 103].map((n) => [konto(n), 'select public.bande_verlassen()'])); ok('alle gehen zugleich: Bande und Code sind weg', r.every((x) => !x.fehler) && await eins(`select not exists (select 1 from public.banden where id = '${b.id}') and not exists (select 1 from public.bande_codes where bande = '${b.id}')`), r);
  b = await bande(100, 102); r = await zugleich([[konto(100), `select public.bande_entfernen('${konto(101)}')`], [konto(101), 'select public.bande_verlassen()'], [konto(101), 'select public.bande_verlassen()']]); ok('entfernt und gegangen zugleich: einmal weg, kein Deadlock', !r.some((x) => x.fehler === '40P01') && await zahl(b) === 2, r);

  b = await bande(100, 109); r = await zugleich(Array.from({ length: 10 }, (_, i) => [konto(100 + i), 'select public.challenge_starten(current_date + 1, 7)'])); ok('zehn starten zugleich: eine Challenge', r.filter((x) => !x.fehler).length === 1 && r.filter((x) => x.fehler).every((x) => x.fehler === '23P01'), r);
  const c2 = await bande(161, 162); r = await als(leitungen[0], konto(161), 'select public.challenge_starten(current_date + 1, 7)'); ok('eine andere Bande kann trotzdem', !r.fehler, r);

  r = await zugleich(Array.from({ length: 40 }, () => [konto(190), "select public.bande_beitreten('ZZZZZZZZZZ') ->> 'status' s"])); ok('40 falsche Codes zugleich: höchstens 10 werden geprüft', r.filter((x) => x[0]?.s === 'falsch').length === 10 && r.filter((x) => x[0]?.s === 'zu_viele').length === 30, r.map((x) => x[0]?.s));

  // Erinnerung: mehrere Läufe zugleich
  await q(`delete from public.geraete; insert into public.geraete (user_id, adresse, p256dh, auth, erinnerung, challenges, seit) select id, 'https://web.push.apple.com/' || id, 'B' || repeat('x', 86), repeat('y', 22), true, true, now() - interval '9 days' from auth.users`);
  const um = "(((current_date + time '14:35') at time zone 'Europe/Berlin'))", portionen = async (c) => { const l = []; for (let nach = null; ;) { const p = await als(c, '', `select id from public.geraete_portion(20, ${nach ? `'${nach}'` : 'null'}, ${um})`, null, 'service_role'); if (p.fehler) return p; l.push(...p.map((x) => x.id)); if (p.length < 20) return l; nach = p.map((x) => x.id).sort().at(-1); } };
  r = await Promise.all(leitungen.slice(0, 6).map(portionen)); const alle = r.flat(); ok('sechs Läufe zugleich: jedes Gerät genau einmal', !r.some((x) => x.fehler) && alle.length === new Set(alle).size && alle.length === 200, [alle.length, new Set(alle).size]);
  const mittag = "(((current_date + time '12:00') at time zone 'Europe/Berlin'))"; r = await zugleich(Array.from({ length: 6 }, () => ['', `select id, art from public.challenge_portion(50, ${mittag})`, null, 'service_role'])); const ch = r.flat().map((x) => x.id + x.art); ok('Challenge-Mitteilungen: niemand doppelt', !r.some((x) => x.fehler) && ch.length === new Set(ch).size && ch.length > 0, [r.map((x) => x.fehler || x.length)]);
  void c2;
} catch (e) { schlecht++; console.log('ABBRUCH:', e.message); } finally { await db.zu(); }
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
