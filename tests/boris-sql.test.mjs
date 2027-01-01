// Tests für supabase/umbau-boris.sql: Erinnerung um 14:30 und 21:00 Uhr, im Zusammenspiel mit den älteren Umbauten, gegen PGlite (PostgreSQL als WebAssembly):
//   npm install --prefix "$TMPDIR/pg" @electric-sql/pglite
//   PGLITE="$TMPDIR/pg/node_modules/@electric-sql/pglite/dist/index.js" node tests/boris-sql.test.mjs
// PGlite hat nur eine Verbindung: Zwei Läufe wirklich zugleich prüft tests/gleichzeitig-sql.test.mjs.
import { SQL, ALT, AKTIV, AKTIV_B, GRUNDLAGE, KONTEN } from './sql-grundlage.mjs';
if (!process.env.PGLITE) { console.log('ÜBERSPRUNGEN: PGLITE nicht gesetzt, das SQL wurde nicht geprüft (siehe Kopf der Datei).'); process.exit(0); }
const { PGlite } = await import(process.env.PGLITE);
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const gleich = (n, ist, soll) => ok(n, JSON.stringify(ist) === JSON.stringify(soll), `${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`);
const [L, P] = KONTEN, APPLE = 'https://web.push.apple.com/', K = 'B' + 'x'.repeat(86), A = 'y'.repeat(22);
let db;
const q = async (s, p) => (await db.query(s, p)).rows;
const geht = async (s) => { try { await db.query(s); return ''; } catch (e) { return `${e.code} ${e.message}`; } };
const neueDb = async (folge = '', aus = SQL) => { db = new PGlite(); await db.exec(GRUNDLAGE); for (const d of folge) await db.exec(aus[d]); };
async function als(rolle, wer, tu) { await db.exec(`set role ${rolle}; select set_config('request.jwt.claim.sub', '${wer || ''}', false)`); try { return await tu(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false)"); } }
const aktiv = async (s = AKTIV_B) => Object.values((await q(s))[0]).map(Number).join('');
const nein = (m) => /^42501/.test(m);

// ---------------------------------------------------------------- Voraussetzung, mehrfach, Reihenfolge
for (const vor of ['', 'E', 'ECMG']) {
  await neueDb(vor); let m = ''; try { await db.exec(SQL.B); } catch (e) { m = e.message; await db.exec('rollback'); }
  ok(`Voraussetzung fehlt (vorher: ${vor || 'nichts'}): klare Meldung, nichts geändert`, /umbau-alle-arten/.test(m) && /nichts geändert/.test(m) && !(await q("select 1 from information_schema.columns where column_name = 'zuletzt_zeit'")).length, m);
}
await neueDb('ECMG', ALT); await db.exec(ALT.N);   // so steht es am 01.01.2027 in der echten Datenbank
const melde = (wer, a, o = {}) => als('authenticated', wer, () => geht(`select public.geraet_eintragen('${APPLE}${a}', '${K}', '${A}', '18:00', '14:00', ${o.an ?? true}, ${o.ch ?? true}, ${o.alt ? `'${APPLE}${o.alt}'` : 'null'}, ${o.zuletzt ? `'${o.zuletzt}'` : 'null'})`));
await melde(L, 'l'); await melde(P, 'p', { an: false }); await db.exec("update public.geraete set zeit_woche = '19:15', zuletzt_erinnert = '2026-12-31'");
const inhalt = async () => JSON.stringify([await q('select id, user_id, adresse, p256dh, auth, zeit_woche, zeit_ende, zuletzt_erinnert::text, erstellt::text, erinnerung, challenges from public.geraete order by adresse'), await q('select * from cron.job'), await q('select name, secret from vault.secrets')]);
const felder = async () => JSON.stringify(await q("select proname, pg_get_function_arguments(oid) a, pg_get_function_result(oid) r, proacl::text from pg_proc where proname in ('geraete_belegen', 'challenge_belegen', 'geraet_eintragen', 'geraet_anmelden') order by 1"));
const davor = await inhalt(), FELDER = await felder(); gleich('vorher: nur der Zeitplan ist da', await aktiv(), '001');
await db.exec(SQL.B); gleich('danach aktiv', await aktiv(), '111'); gleich('der Umbau davor gilt weiter als aktiv', await aktiv(AKTIV), '111');
ok('Geräte, Uhrzeiten, Schalter, Zeitplan und Geheimnis unverändert', await inhalt() === davor); ok('gleiche Felder und Rechte: alte und neue Funktion „erinnerung“ laufen mit altem und neuem SQL', await felder() === FELDER);
const bild = async () => JSON.stringify([await q('select * from public.geraete order by adresse'), await q('select * from cron.job'),
  await q("select oid::regprocedure::text f, prosrc, proacl::text a, proconfig::text c, prosecdef from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^(geraet|challenge)' order by 1"),
  await q("select table_name, column_name, column_default, is_nullable from information_schema.columns where table_schema = 'public' order by 1, 2"),
  await q("select relname, relacl::text a, relrowsecurity r from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1"), await q("select attname, attacl::text from pg_attribute where attrelid = 'public.geraete'::regclass and attacl is not null order by 1")]);
await db.exec(SQL.N);   // einmal die neue Fassung der Datei, danach darf sich nichts mehr ändern
const soll = await bild(); let abweichend = '';
const mische = (s) => (s.length < 2 ? [s] : [...s].flatMap((c, i) => mische(s.slice(0, i) + s.slice(i + 1)).map((r) => c + r)));
for (const folge of mische('EMNB')) for (const d of folge + 'CG') { await db.exec(SQL[d]); if (!abweichend && await bild() !== soll) abweichend = folge + ' nach ' + d; }
ok('ältere Umbauten in jeder Reihenfolge: nichts dreht sich zurück, auch nicht durch umbau-alle-arten', !abweichend, abweichend);
for (const d of ['N', 'M', 'E']) { await db.exec(ALT[d]); gleich('alte Kopie ' + d + ': die Abfrage zeigt es', await aktiv(), '101'); await db.exec(SQL.B); gleich('… noch einmal ausführen heilt es', await aktiv(), '111'); }

// ---------------------------------------------------------------- Rechte
for (const r of ['anon', 'authenticated']) ok(r + ' darf nicht belegen', nein(await als(r, L, () => geht('select * from public.geraete_belegen()'))));
for (const s of ['zuletzt_zeit = null', "seit = '2020-01-01'", 'zuletzt_erinnert = null', 'erinnerung = true']) ok('nicht direkt änderbar: ' + s, nein(await als('authenticated', L, () => geht('update public.geraete set ' + s))));
ok('fremde Geräte bleiben unsichtbar, anon sieht nichts', (await als('authenticated', L, () => q('select adresse from public.geraete'))).length === 1 && nein(await als('anon', '', () => geht('select seit from public.geraete'))));
ok('search_path fest, security definer', (await q("select prosecdef s, proconfig::text c from pg_proc where proname = 'geraete_belegen'")).every((f) => f.s && /search_path/.test(f.c)));

// ---------------------------------------------------------------- Ein offener Browser mit v35
gleich('v35 liest seine Spalten', (await als('authenticated', L, () => q('select adresse, zeit_woche, zeit_ende, erinnerung, challenges from public.geraete')))[0].zeit_woche, '19:15:00');
gleich('v35 ändert eine Uhrzeit ohne Fehler', [await als('authenticated', L, () => geht("update public.geraete set zeit_woche = '07:45'")), (await q("select zeit_woche::text z from public.geraete where adresse like '%/l'"))[0].z], ['', '07:45:00']);
gleich('v35 meldet neu an und erneuert', [await melde(L, 'neu'), await melde(L, 'neu'), await melde(L, 'neu2', { alt: 'neu' })], ['', '', '']);
gleich('ein noch älterer Browser auch', await als('authenticated', L, () => geht(`select public.geraet_anmelden('${APPLE}ganzalt', '${K}', '${A}', '18:00', '14:00')`)), '');

// ---------------------------------------------------------------- Wann kommt sie? Montag, 04.01.2027. Zeit ohne Datum = dieser Tag, Winterzeit
const zeit = (t) => { const s = t.includes(' ') ? t : '2027-01-04 ' + t; return /[+]\d\d$/.test(s) ? s : s + '+01'; };
const lauf = async (t) => als('service_role', '', () => q('select adresse, rest_sekunden r from public.geraete_belegen($1)', [zeit(t)]));
const belege = async (t) => (await lauf(t)).map((z) => z.adresse.slice(APPLE.length)).sort().join();
const wahl = (a, an = true, wer = L) => `insert into public.gewohnheiten (user_id, art, verfolgt) values ('${wer}', '${a}', ${an}) on conflict (user_id, art) do update set verfolgt = ${an};`;
const tag = (a, n = 0, d = '2027-01-04', wer = L) => (a === 'gras' ? `insert into public.rauchtage values ('${wer}', '${d}', ${n});` : `insert into public.zaehltage values ('${wer}', '${d}', '${a}', ${n});`);
const LEER = 'delete from public.geraete; delete from public.rauchtage; delete from public.zaehltage; delete from public.gewohnheiten;';
const seit = (t, wo = 'true') => db.exec(`update public.geraete set seit = '${zeit(t)}' where ${wo}`);
const frisch = async (o = '') => { await db.exec(LEER); await melde(L, 'l'); await seit('2026-12-01 12:00'); await db.exec(o); };
/** Schritte: Uhrzeit = ein Lauf des Zeitplans, sonst SQL. Liefert die Uhrzeiten, zu denen etwas kam. */
const ablauf = async (...schritte) => { const kam = []; for (const s of schritte) { if (/^[\d: +-]+$/.test(s)) { if (await belege(s)) kam.push(s); } else await db.exec(s); } return kam; };
const ALLE15 = (d = '2027-01-04', z = '+01') => Array.from({ length: 96 }, (_, i) => `${d} ${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}${z}`);

for (const [t, kommt] of [['00:00', 0], ['14:15', 0], ['14:29:59', 0], ['14:30', 1], ['14:45', 1], ['14:59:59', 1], ['15:00', 0], ['18:00', 0], ['20:59:59', 0], ['21:00', 1], ['21:15', 1], ['21:29:59', 1], ['21:30', 0], ['23:45', 0]]) { await frisch(); gleich(`einzelner Lauf um ${t}`, await belege(t), kommt ? 'l' : ''); }
await frisch(); gleich('ein ganzer Tag, alle 15 Minuten, nichts eingetragen: genau zwei', await ablauf(...ALLE15()), ['2027-01-04 14:30+01', '2027-01-04 21:00+01']);
gleich('… am nächsten Tag wieder', await ablauf(...ALLE15('2027-01-05')), ['2027-01-05 14:30+01', '2027-01-05 21:00+01']);
for (const d of ['2027-01-09', '2027-01-10']) { await frisch(); gleich('Wochenende wie jeden Tag: ' + d, await ablauf(...ALLE15(d)), [d + ' 14:30+01', d + ' 21:00+01']); }
await frisch("update public.geraete set zeit_woche = '07:00', zeit_ende = '23:45';"); gleich('alte Uhrzeiten wirken nicht mehr', await ablauf(...ALLE15()), ['2027-01-04 14:30+01', '2027-01-04 21:00+01']);
await frisch(); gleich('fällt der erste Lauf aus, holt der nächste ihn nach', await ablauf('14:45', '21:15'), ['14:45', '21:15']);
await frisch(); gleich('lief um 14:30 und 14:45 nichts, kommt sie nicht mehr', await ablauf('15:00', '16:00', '20:45'), []);
// Zeitumstellung: am 28.03. wird aus +01 um 2 Uhr +02, am 31.10. um 3 Uhr wieder +01
for (const [d, z, falsch] of [['2027-03-28', '+02', '+01'], ['2027-10-31', '+01', '+02'], ['2027-07-01', '+02', '+01']]) {
  await frisch(); gleich(`${d}: genau zwei, Berliner Zeit`, await ablauf(...ALLE15(d, z)), [`${d} 14:30${z}`, `${d} 21:00${z}`]);
  await frisch(); gleich(`${d}: nicht nach der alten Zeit`, await belege(`${d} ${falsch === '+01' ? '14:30' : '15:30'}${falsch}`), falsch === '+01' ? '' : 'l');
  await frisch(); gleich(`${d}: Verfall stimmt`, [(await lauf(`${d} 14:30${z}`))[0].r, (await lauf(`${d} 21:00${z}`))[0].r], [23400, 10800]);
}
await frisch(); gleich('die erste verfällt um 21:00, die zweite um Mitternacht', [(await lauf('14:45'))[0].r, (await lauf('21:15'))[0].r], [6.25 * 3600, 2.75 * 3600]);

// ---------------------------------------------------------------- Wer?
const TAG = ['14:30', '14:45', '21:00', '21:15'], BEIDE = ['14:30', '21:00'], Z = wahl('zigaretten'), B = wahl('bier'), G0 = wahl('gras', false);
const pruefe = async (n, soll, ...o) => { await frisch(o.join('')); gleich(n, await ablauf(...TAG), soll); };
await pruefe('ohne Zeile zählt Gras: fehlt', BEIDE); await pruefe('Gras da', [], tag('gras', 2));
await pruefe('drei Arten, alles da', [], Z, B, tag('gras'), tag('zigaretten', 3), tag('bier')); for (const fehlt of ['gras', 'zigaretten', 'bier']) await pruefe('drei Arten, offen ist nur ' + fehlt, BEIDE, Z, B, ...['gras', 'zigaretten', 'bier'].filter((a) => a !== fehlt).map((a) => tag(a)));
await pruefe('Gras aus, Bier da: nichts', [], G0, B, tag('bier')); await pruefe('Gras aus, Bier fehlt', BEIDE, G0, B); await pruefe('Bier aus: zählt nicht', [], wahl('bier', false), tag('gras')); await pruefe('alles aus: gilt als Gras', BEIDE, G0, wahl('bier', false));
await pruefe('nur gestern eingetragen', BEIDE, tag('gras', 0, '2027-01-03')); await pruefe('Eintrag einer anderen Person zählt nicht', BEIDE, tag('gras', 0, '2027-01-04', P)); await pruefe('Schalter aus: nie', [], 'update public.geraete set erinnerung = false;');
await frisch(Z + B); gleich('zwischen 14:30 und 21:00 alles eingetragen: um 21:00 nichts', await ablauf('14:30', tag('gras') + tag('zigaretten', 2) + tag('bier'), '21:00', '21:15', '23:45'), ['14:30']);
await frisch(Z + B); gleich('… nur einen Teil eingetragen: um 21:00 noch einmal', await ablauf('14:30', tag('gras') + tag('bier'), '21:00', '21:15'), BEIDE);
await frisch(tag('gras')); gleich('Eintrag nach 14:30 wieder entfernt: 21:00 kommt', await ablauf('14:30', 'delete from public.rauchtage;', '21:00'), ['21:00']);
await frisch(); await melde(L, 'l2'); await melde(P, 'p'); await seit('2026-12-01 12:00'); await db.exec(tag('gras', 0, '2027-01-04', P)); gleich('zwei Geräte: jedes genau einmal je Zeit, wer fertig ist, nicht', [await belege('14:30'), await belege('14:30'), await belege('14:45'), await belege('21:00'), await belege('21:00')], ['l,l2', '', '', 'l,l2', '']);

// ---------------------------------------------------------------- Aus- und wieder einschalten, neue Adresse, anderes Konto
// Den gemerkten Tag setzt der Test selbst: geraet_anmelden kürzt ihn auf das echte Heute, der Ablauf spielt im Januar 2027
const neuAn = async (t, zuletzt, a = 'x') => { await db.exec('delete from public.geraete'); await melde(L, a); if (zuletzt) await db.exec(`update public.geraete set zuletzt_erinnert = '${zuletzt}'`); await seit(t); };
await frisch(); await ablauf('14:30'); await neuAn('14:40', '2027-01-04'); gleich('um 14:40 aus und an: keine zweite im selben Fenster, 21:00 kommt', await ablauf('14:45', '21:00', '21:15'), ['21:00']);
await frisch(); await ablauf('14:30'); await neuAn('18:00', '2027-01-04'); gleich('nachmittags aus und an: 21:00 kommt', await ablauf('21:00', '21:15'), ['21:00']);
await frisch(); await ablauf('14:30', '21:00'); await neuAn('21:05', '2027-01-04'); gleich('um 21:05 aus und an: keine zweite, morgen wieder', await ablauf('21:15', '2027-01-05 14:30'), ['2027-01-05 14:30']);
await neuAn('14:40'); gleich('im Fenster zum ersten Mal eingeschaltet: kommt noch', await ablauf('14:45', '21:00'), ['14:45', '21:00']); await neuAn('15:10'); gleich('danach eingeschaltet: erst 21:00', await ablauf('15:15', '21:00'), ['21:00']);
await frisch(); await ablauf('14:30'); await melde(L, 'l', { zuletzt: '2027-01-04' }); await melde(L, 'l3', { alt: 'l' }); gleich('erneuert und neue Adresse: merkt sich die Zeit', await ablauf('14:45', '21:00', '21:15'), ['21:00']);
await frisch(); await ablauf('21:00'); await melde(P, 'l'); await seit('21:10'); gleich('dasselbe Gerät, anderes Konto: nicht noch einmal', await ablauf('21:15'), []);

// ---------------------------------------------------------------- Tag der Umstellung: alter Stand (v35-SQL), Umbau mittendrin
async function umstellung(o, ...schritte) {
  await db.exec(ALT.N); await db.exec('alter table public.geraete drop column zuletzt_zeit, drop column seit'); await db.exec(LEER); await melde(L, 'l'); await db.exec(`update public.geraete set zeit_woche = '${o.zeit || '18:00'}'; ${o.sql || ''}`);
  const kam = []; for (const s of schritte) { if (s.startsWith('B ')) { const neu = (await aktiv())[0] === '0'; await db.exec(SQL.B); if (neu) await seit(s.slice(2)); } else if (/^[\d: +-]+$/.test(s)) { if (await belege(s)) kam.push(s); } else await db.exec(s); } return kam;
}
gleich('schon um 18:00 nach der alten Regel erinnert, SQL um 19:00: um 21:00 wird trotzdem gefragt, einmal', await umstellung({}, '17:45', '18:00', '18:15', 'B 19:00', '19:00', '20:45', '21:00', '21:15', '23:45'), ['18:00', '21:00']);
gleich('… außer es ist alles eingetragen', await umstellung({}, '18:00', 'B 19:00', tag('gras'), '21:00', '21:15'), ['18:00']);
gleich('SQL kurz vor 21 Uhr', await umstellung({}, '18:00', 'B 20:59', '21:00', '21:15'), ['18:00', '21:00']);
gleich('SQL um 18:05, noch nicht erinnert: 14:30 kommt nicht nach', await umstellung({ zeit: '19:00' }, '17:45', 'B 18:05', '18:15', '19:00', '20:45', '21:00', '21:15'), ['21:00']);
gleich('SQL am Vormittag: beide Zeiten', await umstellung({}, '09:00', 'B 10:00', ...TAG), BEIDE);
gleich('alte Uhrzeit 21:00, SQL um 21:05: nicht doppelt', await umstellung({ zeit: '21:00' }, '21:00', 'B 21:05', '21:15', '2027-01-05 14:30'), ['21:00', '2027-01-05 14:30']);
gleich('alte Uhrzeit 14:30, SQL um 14:40: nicht doppelt, 21:00 kommt', await umstellung({ zeit: '14:30' }, '14:30', 'B 14:40', '14:45', '21:00'), BEIDE);
gleich('SQL mehrfach im Fenster', await umstellung({}, 'B 10:00', '14:30', 'B 14:40', '14:45', 'B 20:00', '21:00', 'B 21:10', '21:15'), BEIDE);
gleich('SQL nach 21:30: heute nichts mehr', await umstellung({ zeit: '22:00' }, 'B 21:40', '21:45', '22:00', '23:45', '2027-01-05 14:30'), ['2027-01-05 14:30']);

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
