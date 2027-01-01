// Messung für supabase/umbau-banden.sql: 10 000 Konten in Banden zu 50, 3 Millionen Einträge. Wie lange braucht die Datenbank, und welchen Weg nimmt sie?
//   Echtes PostgreSQL (zählt):  npm install --prefix "$TMPDIR/echt" pg@8 embedded-postgres@17.12.0-beta.19 && ECHT="$TMPDIR/echt" node tests/banden-messung.mjs
//   Nur zur Orientierung:       PGLITE=… node tests/banden-messung.mjs     (WebAssembly, langsamer als echtes PostgreSQL)
// Mit PLAN=1 stehen die Pläne der Abfragen dabei. KONTEN und EINTRAEGE lassen sich kleiner stellen. Rot, wenn Laden über 100 ms braucht oder eine Abfrage alle Einträge durchgeht.
import { HEUTE, BANDEN, konto } from './banden-grundlage.mjs';
import { oeffne } from './echt.mjs';
const KONTEN = +(process.env.KONTEN || 10000), EINTRAEGE = +(process.env.EINTRAEGE || 3e6), TAGE = Math.ceil(EINTRAEGE / KONTEN / 3), GRENZE = 100, ICH = konto(Math.floor(KONTEN / 2) + 11), OHNE = konto(KONTEN - 1);
const db = await oeffne(); if (!db) { console.log('ÜBERSPRUNGEN: weder ECHT noch PGLITE gesetzt (siehe Kopf der Datei).'); process.exit(0); }
let schlecht = 0; const ok = (n, b, x = '') => { console.log((b ? 'ok      ' : 'FEHLER  ') + n, x); if (!b) schlecht++; };
const q = async (s) => (await db.query(s)).rows, t0 = Date.now(), zeit = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
try {
  console.log((await q('select version()'))[0].version.slice(0, 60));
  for (const [i, s] of HEUTE.entries()) { await db.exec(s); if (!i) await db.exec(`insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(1, 4) i`); }
  await db.exec(BANDEN);
  // Erst die Daten, dann die Banden: 200 × 50. Konto 51 bis 100 trägt seit Jahren ein, das ist der ungünstigste Fall
  await db.exec(`alter table public.bande_mitglieder disable trigger all; delete from public.bande_mitglieder; delete from public.banden; alter table public.bande_mitglieder enable trigger all;
    insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid from generate_series(5, ${KONTEN}) i;
    insert into public.profile (user_id, gruppe, name) select id, id, 'P' || right(id::text, 5) from auth.users;
    insert into public.hases (name, gruppe) select 'Sorte ' || i, p.user_id from public.profile p, generate_series(1, 5) i; insert into public.reviews (hase_id, user_id, text) select id, gruppe, 'gut' from public.hases;
    insert into public.orte (user_id, name, lat, lon, geteilt) select user_id, 'Ort', 48, 11, g from public.profile, unnest(array[true, false]) g;
    insert into public.banden (id, name, leitung) select user_id, 'B', user_id from public.profile where right(user_id::text, 12)::int % 50 = 1;
    insert into public.bande_mitglieder (bande, user_id) select ('00000000-0000-4000-8000-' || lpad((n - (n - 1) % 50)::text, 12, '0'))::uuid, user_id from (select user_id, right(user_id::text, 12)::int as n from public.profile) x;
    insert into public.gewohnheiten (user_id, art, verfolgt, preis) select user_id, a, true, 2 from public.profile, unnest(array['gras', 'bier', 'zigaretten']) a;
    insert into public.ziele (user_id, art, ab, ziel, grenze) select user_id, 'bier', current_date - 50, 'hoechstens', 2 from public.profile;
    insert into public.geraete (user_id, adresse, p256dh, auth, erinnerung, seit) select user_id, 'https://web.push.apple.com/' || user_id || g, 'B' || repeat('x', 86), repeat('y', 22), true, now() - interval '9 days' from public.profile, generate_series(1, 2) g`);
  await db.exec(`insert into public.challenges (ersteller, beginn, dauer, bande) select leitung, current_date, 30, id from public.banden; insert into public.challenge_teilnahme select c.id, m.user_id from public.challenges c join public.bande_mitglieder m on m.bande = c.bande`);
  for (let i = 0; i < 10; i++) { const teil = `right(p.user_id::text, 12)::int % 10 = ${i}`, tage = `generate_series(1, case when right(p.user_id::text, 12)::int between 51 and 100 then 1100 else ${TAGE} end) t`;
    await db.exec(`insert into public.rauchtage (user_id, datum, anzahl) select p.user_id, current_date - t, (random() * 3)::int from public.profile p, ${tage} where ${teil}; insert into public.zaehltage (user_id, datum, art, anzahl) select p.user_id, current_date - t, a, (random() * 3)::int from public.profile p, ${tage}, unnest(array['bier', 'zigaretten']) a where ${teil}`); }
  for (const t of ['rauchtage', 'zaehltage', 'profile', 'bande_mitglieder', 'gewohnheiten', 'ziele', 'geraete', 'hases', 'reviews', 'orte', 'challenges', 'challenge_teilnahme']) await db.exec(`analyze public.${t}`);
  const zahl = (await q('select (select count(*) from public.rauchtage)::int + (select count(*) from public.zaehltage)::int as n, (select count(*)::int from auth.users) as k'))[0]; console.log(`${zahl.k} Konten, ${zahl.n} Einträge, nach ${zeit()}`);

  const als = async (wer, tu) => { await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${wer}', false)`); try { return await tu(); } finally { await db.exec('reset role'); } };
  /** Zeit laut Datenbank. Median aus mehreren Läufen, der erste (kalte) zählt mit */
  const miss = async (s, n = 9) => { const z = []; for (let i = 0; i < n; i++) z.push((await q('explain (analyze, format json) ' + s))[0]['QUERY PLAN'][0]['Execution Time']); const erst = z[0]; z.sort((a, b) => a - b); return { median: z[n >> 1], erst, max: z[n - 1] }; }, ms = (m) => `Median ${m.median.toFixed(1)} ms, erster ${m.erst.toFixed(1)} ms, längster ${m.max.toFixed(1)} ms`;
  const ARTEN = "array['gras','zigaretten','bier']";
  let m = await als(ICH, () => miss(`select public.stand_laden('{}', null, ${ARTEN})`)); ok(`Laden, Bande mit 50 Personen, je ${TAGE * 3} Einträge: unter ${GRENZE} ms`, m.median < GRENZE, ms(m));
  const kennt = await als(ICH, async () => { const s = (await q('select public.stand_laden() s'))[0].s; console.log('        Größe der Antwort', Math.round(JSON.stringify(s).length / 1024), 'KB'); return JSON.stringify({ ...Object.fromEntries(Object.entries(s.personen).map(([p, x]) => [p, x.marke])), sorten: s.sorten.marke }); });
  m = await als(ICH, () => miss(`select public.stand_laden('${kennt}', null, ${ARTEN})`)); ok('Laden ohne Neues', m.median < GRENZE, ms(m));
  m = await als(konto(77), () => miss(`select public.stand_laden('{}', null, ${ARTEN})`, 5)); ok('ungünstigster Fall, 50 Personen mit je 3300 Einträgen seit drei Jahren (Ziel ohne Grenze, nur zur Kenntnis)', true, ms(m));
  await db.exec("delete from public.bande_mitglieder where user_id = '" + OHNE + "'"); m = await als(OHNE, () => miss(`select public.stand_laden('{}', null, ${ARTEN})`)); ok('Laden ohne Bande', m.median < GRENZE, ms(m));

  // Keine Abfrage darf alle Einträge durchgehen, auch die der alten App nicht
  const wege = async (wer, s) => als(wer, async () => { const p = (await q('explain (analyze, buffers, format json) ' + s))[0]['QUERY PLAN'][0], l = []; (function geh(k, tief) { l.push(' '.repeat(tief * 2 + 10) + [k['Node Type'], k['Relation Name'], k['Index Name'], k['Index Cond'] && '(' + k['Index Cond'] + ')', `${k['Actual Rows']} Zeilen × ${k['Actual Loops']}`, k['Rows Removed by Filter'] && `verworfen ${k['Rows Removed by Filter']}`].filter(Boolean).join(' · ')); (k.Plans || []).forEach((x) => geh(x, tief + 1)); })(p.Plan, 0); return { ms: p['Execution Time'], text: l.join('\n'), verworfen: Math.max(0, ...l.map((z) => +(z.match(/verworfen (\d+)/) || [0, 0])[1])) }; });
  const bande = `array(select m.user_id from public.bande_mitglieder m)`;
  for (const [n, s, ruhig] of [['Einträge der anderen, wie in stand_laden', `select user_id, datum, anzahl from public.rauchtage where user_id = any (${bande})`], ['weitere Arten', `select user_id, datum, anzahl from public.zaehltage where user_id = any (${bande})`],
    ['v37: alle Rauchtage', 'select user_id, datum, anzahl from public.rauchtage order by user_id, datum limit 1000'], ['v37: weitere Arten', 'select user_id, datum, art, anzahl from public.zaehltage order by user_id, datum, art limit 1000'], ['Namen', 'select user_id, name from public.profile'], ['Reviews', 'select * from public.reviews'], ['Orte', 'select * from public.orte'], ['Challenges', 'select * from public.challenges'], ['Teilnahmen', 'select * from public.challenge_teilnahme']]) {
    const w = await wege(ICH, s), gross = w.verworfen > 1000;   // kleine Tabellen darf PostgreSQL ganz lesen, das ist dort der kürzeste Weg
    ok('Plan ohne Durchgehen der ganzen Tabelle: ' + n, !gross, w.ms.toFixed(1) + ' ms'); if (process.env.PLAN || gross) console.log(w.text);
  }

  // Erinnerung: 20 000 Geräte in Portionen
  const um = "((current_date + time '14:35') at time zone 'Europe/Berlin')"; m = await miss(`select public.erinnerung_laeufe(${um})`, 5); ok('Zeitplan: wie viele Läufe', m.median < 1000, ms(m)); m = await miss(`select public.erinnerung_laeufe((current_date + time '10:00') at time zone 'Europe/Berlin')`, 5); ok('Zeitplan: nichts fällig', m.median < 50, ms(m));
  let nach = null, n = 0, laengste = 0, doppelt = new Set(); for (;;) { const t = performance.now(), p = (await db.query(`select id from public.geraete_portion(100, ${nach ? `'${nach}'` : 'null'}, ${um})`)).rows; laengste = Math.max(laengste, performance.now() - t); p.forEach((x) => doppelt.add(x.id)); n += p.length; if (p.length < 100) break; nach = p.map((x) => x.id).sort().at(-1); }
  ok('alle Geräte belegt, keins doppelt', n === KONTEN * 2 && doppelt.size === n, `${n} Geräte, längste Portion ${laengste.toFixed(0)} ms`);
  console.log('Dauer', zeit());
} finally { await db.zu(); }
process.exit(schlecht ? 1 : 0);
