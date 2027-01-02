// Tests für Erinnerung und Challenge-Mitteilungen: Verschlüsselung (Beispiel aus RFC 8291), Ausweis (RFC 8292), Funktion, Service Worker, Gerät.
// Aufruf: node tests/erinnerung.test.mjs  (Node ab 22.18, liest TypeScript direkt). Die Fälligkeit steht in erinnerung-sql.test.mjs und challenge-mitteilungen-sql.test.mjs.
// Alle Schlüssel hier sind Wegwerf-Schlüssel oder stammen aus dem RFC.
import fs from 'node:fs';
import vm from 'node:vm';
import { verschluesseln, ausweis, erlaubt, gleich, bearbeiten, ausB64, b64, challengeInhalt, anstupserInhalt, SPRUECHE } from '../supabase/functions/erinnerung/index.ts';
import { erzeuge } from '../werkzeug/schluessel.mjs';
import { erinnerung, SATZ } from '../erinnerung.js';
import { SPRUECHE as KNOEPFE } from '../bande.js';
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const lies = (d) => fs.readFileSync(new URL('../' + d, import.meta.url), 'utf8');
const S = crypto.subtle;

// ------------------------------------------------------------------ RFC 8291, Anhang A
const R = {
  text: 'When I grow up, I want to be a watermelon', auth: 'BTBZMqHH6r4Tts7J_aSIgg', salz: 'DGv6ra1nlYgDCS1FRnbzlw',
  wir: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', wirPrivat: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  geraet: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  geraetPrivat: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  erwartet: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const jwk = (o, d) => { const p = ausB64(o); return { kty: 'EC', crv: 'P-256', x: b64(p.slice(1, 33)), y: b64(p.slice(33)), ...(d ? { d } : {}) }; };
const paar = async (o, d) => ({ publicKey: await S.importKey('jwk', jwk(o), EC, true, []), privateKey: await S.importKey('jwk', jwk(o, d), EC, true, ['deriveBits']) });
const rfc = await verschluesseln(R.text, R.geraet, R.auth, { salz: ausB64(R.salz), paar: await paar(R.wir, R.wirPrivat) });
ok('RFC 8291: Ergebnis Byte für Byte gleich', b64(rfc) === R.erwartet, b64(rfc));

/** Gegenseite: entschlüsselt wie ein Browser, unabhängig mit node:crypto. */
const nc = await import('node:crypto');
function entschluesseln(k, privat, oeffentlich, auth) {
  k = Buffer.from(k); const n = k[20], wir = k.subarray(21, 21 + n), rest = k.subarray(21 + n);
  const e = nc.createECDH('prime256v1'); e.setPrivateKey(Buffer.from(privat, 'base64url'));
  const h = (s, i, info, l) => Buffer.from(nc.hkdfSync('sha256', i, s, info, l)), salz = k.subarray(0, 16);
  const ikm = h(Buffer.from(auth, 'base64url'), e.computeSecret(wir), Buffer.concat([Buffer.from('WebPush: info\0'), Buffer.from(oeffentlich, 'base64url'), wir]), 32);
  const d = nc.createDecipheriv('aes-128-gcm', h(salz, ikm, 'Content-Encoding: aes128gcm\0', 16), h(salz, ikm, 'Content-Encoding: nonce\0', 12));
  d.setAuthTag(rest.subarray(-16)); const t = Buffer.concat([d.update(rest.subarray(0, -16)), d.final()]);
  if (t.at(-1) !== 2) throw new Error('Endzeichen fehlt');
  return t.subarray(0, -1).toString();
}
const auf = (k) => entschluesseln(k, R.geraetPrivat, R.geraet, R.auth);
const e1 = await verschluesseln('Grüße', R.geraet, R.auth), e2 = await verschluesseln('Grüße', R.geraet, R.auth);
ok('frisch verschlüsselt lässt sich lesen', auf(e1) === 'Grüße');
ok('jedes Mal neues Salz und neuer Schlüssel', b64(e1.slice(0, 16)) !== b64(e2.slice(0, 16)) && b64(e1.slice(21, 86)) !== b64(e2.slice(21, 86)));

// ------------------------------------------------------------------ Schlüssel-Skript und RFC 8292
const V = await erzeuge(), V2 = await erzeuge();
ok('Skript: Längen stimmen', ausB64(V.oeffentlich).length === 65 && ausB64(V.oeffentlich)[0] === 4 && ausB64(V.privat).length === 32 && ausB64(V.geheimnis).length === 32);
ok('Skript: jedes Mal neu', V.privat !== V2.privat && V.geheimnis !== V2.geheimnis);
const lauf = (await import('node:child_process')).spawnSync(process.execPath, [new URL('../werkzeug/schluessel.mjs', import.meta.url).pathname], { encoding: 'utf8' });
ok('Skript: zeigt außerhalb eines Terminals keine Schlüssel', lauf.status === 1 && lauf.stdout === '');
const jetzt = Date.UTC(2027, 0, 4, 17), A = await ausweis('https://web.push.apple.com/abc?x=1', V.oeffentlich, V.privat, jetzt);
const [, jwt, k] = A.match(/^vapid t=(\S+), k=(\S+)$/), [kopf, inhalt, sig] = jwt.split('.'), c = JSON.parse(Buffer.from(inhalt, 'base64url'));
ok('Ausweis: Inhalt', c.aud === 'https://web.push.apple.com' && c.exp === jetzt / 1000 + 43200 && /^https:/.test(c.sub) && k === V.oeffentlich);
ok('Ausweis: ES256', JSON.parse(Buffer.from(kopf, 'base64url')).alg === 'ES256');
ok('Ausweis: Unterschrift gültig', await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', ausB64(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), ausB64(sig), new TextEncoder().encode(kopf + '.' + inhalt)));

for (const u of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x']) ok('erlaubt ' + u, erlaubt(u));
for (const u of ['http://web.push.apple.com/x', 'https://push.apple.com.boese.de/x', 'https://boesepush.apple.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://a.fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://wns.windows.com/x', 'x', '']) ok('gesperrt ' + u, !erlaubt(u));
ok('Vergleich', await gleich('abc', 'abc') && !await gleich('abc', 'abd') && !await gleich('abc', 'ab') && !await gleich('', 'a'));

// ------------------------------------------------------------------ Funktion (Datenbank und Push-Dienste nachgestellt)
const APPLE = 'https://web.push.apple.com/geraet1', ENV = { SUPABASE_URL: 'https://db.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}', VAPID_OEFFENTLICH: V.oeffentlich, VAPID_PRIVAT: V.privat, ZEITPLAN_GEHEIMNIS: V.geheimnis };
const zeile = (o) => ({ id: 'id1', adresse: APPLE, p256dh: R.geraet, auth: R.auth, rest_sekunden: 21600, ...o });
const JWT = 'Bearer aaa.bbb.ccc';
let SQL = 'neu';   // alt = umbau-banden.sql ist noch nicht gelaufen, dann kennt die Datenbank die Portionen nicht
async function funktion({ sql = SQL, warte = 0, kopf = {}, body = {}, faellig = [], push = () => 201, eigene = [], env = ENV, methode = 'POST', dbStatus = 200, challenge = [], chStatus = 200, anstupser = [], ohneStups = false }) {
  const rufe = [], altF = globalThis.fetch, altE = console.error, altD = Date.now; let uhr = 0; console.error = () => {}; Date.now = () => altD() + uhr;
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); rufe.push({ u, m: o.method || 'GET', ...o });
    const was = (u.match(/\/rpc\/(\w+)$/) || [])[1], a = was ? JSON.parse(o.body) : {};
    if (sql === 'alt' && /_portion$/.test(was)) return new Response('{"code":"PGRST202","message":"Could not find the function"}', { status: 404 });
    if (was === 'anstupser_portion') return ohneStups ? new Response('{"code":"PGRST202"}', { status: 404 }) : new Response(JSON.stringify(anstupser.splice(0, a.p_menge)), { status: 200 });
    if (/^challenge_/.test(was)) { if (chStatus instanceof Error) throw chStatus; const teil = was === 'challenge_portion' ? challenge.splice(0, a.p_menge * 2) : challenge; return new Response(JSON.stringify(teil), { status: chStatus }); }
    if (was === 'geraete_portion') { if (warte) uhr += warte; const teil = faellig.filter((z) => !a.p_nach || z.id > a.p_nach).slice(0, a.p_menge); return new Response(JSON.stringify(teil), { status: typeof dbStatus === 'function' ? dbStatus(a) : dbStatus }); }
    if (u.startsWith('https://db.test/')) return o.method === 'DELETE' ? new Response(null, { status: 204 }) : new Response(JSON.stringify(u.includes('/rpc/') ? faellig : eigene), { status: dbStatus });
    const s = push(u); if (s instanceof Error) throw s; return new Response(null, { status: s });
  };
  try { const r = await bearbeiten(new Request('https://f.test/', { method: methode, headers: kopf, ...(methode === 'POST' ? { body: JSON.stringify(body) } : {}) }), (n) => env[n]);
    return { status: r.status, o: await r.json().catch(() => null), rufe, push: rufe.filter((x) => !x.u.startsWith('https://db.test/')), weg: rufe.filter((x) => x.m === 'DELETE'), kopf: r.headers }; }
  finally { globalThis.fetch = altF; console.error = altE; Date.now = altD; }
}
const plan = { 'x-zeitplan-geheimnis': V.geheimnis };
const cz = (o) => zeile({ art: 'neu', name: 'Lucas', beginn: '2027-01-01', dauer: 14, ab_heute: false, ...o }), OHNE = 'Es gibt eine neue Challenge. Schau in Purrpose, ob du mitmachen willst.';
let f;
for (SQL of ['alt', 'neu']) {
f = await funktion({ kopf: plan, faellig: [zeile()] });
ok('Zeitplan: gesendet', f.status === 200 && f.o.gesendet === 1 && f.push.length === 1);
ok('Zeitplan: erst belegt, dann gesendet', f.rufe.some((x) => x.u === 'https://db.test/rest/v1/rpc/' + (SQL === 'alt' ? 'geraete_belegen' : 'geraete_portion')) && !f.rufe.some((x) => SQL === 'neu' && /_belegen$/.test(x.u)) && f.rufe.at(-1).u === APPLE);
ok('Zeitplan: Boris fragt', JSON.stringify(JSON.parse(auf(f.push[0].body))) === '{"titel":"Boris","text":"Na, heute schon eingetragen?"}');
f = await funktion({ kopf: plan, challenge: [zeile({ art: 'neu', name: 'Lü 🐰', beginn: '2027-01-01', dauer: 7, ab_heute: false })] }); ok('Umlaut und Emoji kommen nach dem Entschlüsseln unverändert an', JSON.parse(auf(f.push[0].body)).titel === 'Lü 🐰');
ok('Zeitplan: gilt höchstens bis Mitternacht', +f.push[0].headers.TTL <= 21600 && +f.push[0].headers.TTL > 21590 && f.push[0].redirect === 'manual');
ok('neuer Server-Schlüssel nur in apikey', f.rufe[0].headers.apikey === 'sb_secret_test' && !f.rufe[0].headers.Authorization);
f = await funktion({ kopf: plan, env: { ...ENV, SUPABASE_SECRET_KEYS: undefined, SUPABASE_SERVICE_ROLE_KEY: 'alt' } });
ok('alter Server-Schlüssel geht auch', f.status === 200 && f.rufe[0].headers.Authorization === 'Bearer alt');
for (const falsch of ['', 'x', V2.geheimnis]) { f = await funktion({ kopf: { 'x-zeitplan-geheimnis': falsch, authorization: JWT, apikey: 'p' }, faellig: [zeile()] }); ok('falsches Geheimnis: nichts passiert', f.status === 401 && !f.rufe.length); }
f = await funktion({ kopf: { 'x-zeitplan-geheimnis': '' }, env: { ...ENV, ZEITPLAN_GEHEIMNIS: '' } }); ok('ohne Secrets läuft nichts', f.status === 503 && !f.rufe.length);
f = await funktion({ methode: 'GET', kopf: plan }); ok('nur POST', f.status === 405 && !f.rufe.length);
f = await funktion({ kopf: plan, faellig: [zeile({ rest_sekunden: 0 })] }); ok('nach Mitternacht nichts nachholen', !f.push.length);
f = await funktion({ kopf: plan, faellig: [zeile({ adresse: 'https://boese.de/x' })] }); ok('fremde Adresse wird nicht angerufen', !f.push.length && f.o.fehler === 1);
for (const s of [404, 410]) { f = await funktion({ kopf: plan, faellig: [zeile()], push: () => s }); ok(s + ' entfernt das Gerät', f.weg.length === 1 && f.weg[0].u.endsWith('geraete?id=eq.id1') && f.o.entfernt === 1); }
for (const s of [201, 400, 403, 429, 500, 301]) { f = await funktion({ kopf: plan, faellig: [zeile()], push: (u) => (s === 301 ? new Error('Weiterleitung') : s) }); ok(s + ' behält das Gerät', !f.weg.length); }
f = await funktion({ kopf: plan, faellig: [zeile({ adresse: APPLE + '/kaputt' }), zeile({ id: 'id2' })], push: (u) => (u.endsWith('kaputt') ? new Error('Netz') : 201) });
ok('ein Fehler hält die anderen nicht auf', f.o.gesendet === 1 && f.o.fehler === 1 && f.push.length === 2);
f = await funktion({ kopf: plan, dbStatus: 500 }); ok('Datenbank weg: 502, kein Versand', f.status === 502 && !f.push.length);

// Challenge
f = await funktion({ kopf: plan, challenge: [cz({ rest_sekunden: 3600 })] });
ok('Challenge: Titel, Text und Art', auf(f.push[0].body) === '{"titel":"Lucas","text":"Neue Challenge: 14 Tage ab 1. Januar. Machst du mit?","art":"challenge-neu"}', f.push[0] && auf(f.push[0].body));
ok('Challenge: gilt nur bis zum Ende der Zeit, eigener Zähler', +f.push[0].headers.TTL <= 3600 && +f.push[0].headers.TTL > 3590 && f.o.faellig === 0 && f.o.challenge.gesendet === 1);
f = await funktion({ kopf: plan, challenge: [cz({ rest_sekunden: 0 })] }); ok('Challenge: Zeit vorbei, nichts gesendet', !f.push.length);
f = await funktion({ kopf: plan, challenge: [cz({ art: 'ende' })] });
ok('Challenge vorbei: Boris, ohne Namen', auf(f.push[0].body) === '{"titel":"Boris","text":"Die Challenge ist vorbei! Schau in Purrpose, wer gewonnen hat.","art":"challenge-ende"}');
for (const [n, name] of [['fehlt', null], ['leer', '   '], ['nur Umbruch', '\n\t'], ['nur unsichtbar', '\u202e\u200f']]) { const i = challengeInhalt(cz({ name })); ok('Name ' + n + ': Boris', i.titel === 'Boris' && i.text === OHNE && i.art === 'challenge-neu', JSON.stringify(i)); }
ok('Name: Umbrüche und Steuerzeichen weg', challengeInhalt(cz({ name: ' Lu\r\ncas\u2028\u0000 \u202eX ' })).titel === 'Lu cas X');
ok('Name: 40 Zeichen, Emoji bleibt ganz', challengeInhalt(cz({ name: 'a'.repeat(39) + '🐰🐰' })).titel === 'a'.repeat(39) + '🐰');
ok('Text: 1 Tag, heute', challengeInhalt(cz({ dauer: 1, ab_heute: true })).text === 'Neue Challenge: 1 Tag ab heute. Machst du mit?');
ok('Text: März', challengeInhalt(cz({ beginn: '2027-03-31' })).text.includes('ab 31. März.'));
for (const [n, chStatus] of [['Umbau fehlt', 404], ['Datenbankfehler', 500], ['Netz weg', new Error('Netz')]]) { f = await funktion({ kopf: plan, faellig: [zeile()], chStatus }); ok('Challenge: ' + n + ', Erinnerung kommt trotzdem', f.status === 200 && f.o.gesendet === 1 && f.push.length === 1 && f.o.challenge.fehler === 'datenbank'); }
f = await funktion({ kopf: plan, faellig: [zeile()], challenge: [cz({ beginn: null })] }); ok('Challenge: kaputte Zeile hält die Erinnerung nicht auf', f.status === 200 && f.o.gesendet === 1 && f.o.challenge.fehler === 1);
f = await funktion({ kopf: plan, dbStatus: 500, challenge: [cz()] }); ok('Erinnerung gescheitert: Challenge kommt trotzdem, Fehler bleibt sichtbar', f.status === 502 && f.o.challenge.gesendet === 1);
f = await funktion({ kopf: plan, challenge: [cz()], push: () => 410 }); ok('Challenge: 410 entfernt das Gerät', f.weg.length === 1 && f.o.challenge.entfernt === 1);
f = await funktion({ kopf: { 'x-zeitplan-geheimnis': 'x' }, challenge: [cz()] }); ok('Challenge: falsches Geheimnis', f.status === 401 && !f.rufe.length);

}
// Portionen (umbau-banden.sql): alle bekommen genau eine, ein Lauf hört rechtzeitig auf
const viele = (n) => Array.from({ length: n }, (_, i) => zeile({ id: 'id' + String(i).padStart(4, '0'), adresse: APPLE + '/' + i })), rufeAn = (x, name) => x.rufe.filter((r) => r.u.endsWith('/rpc/' + name));
f = await funktion({ kopf: plan, faellig: viele(250) }); ok('Portionen: 250 Geräte, jedes genau einmal', f.o.gesendet === 250 && new Set(f.push.map((x) => x.u)).size === 250 && f.push.length === 250);
ok('Portionen: 100, 100, 50, dann Schluss', JSON.stringify(rufeAn(f, 'geraete_portion').map((r) => JSON.parse(r.body))) === '[{"p_menge":100},{"p_menge":100,"p_nach":"id0099"},{"p_menge":100,"p_nach":"id0199"}]');
{ const p2 = f.rufe.findIndex((r) => r.u.endsWith('geraete_portion') && JSON.parse(r.body).p_nach === 'id0099'); ok('Portionen: die nächste wird erst belegt, wenn die vorige gesendet ist', f.rufe.slice(0, p2).filter((r) => r.u.startsWith(APPLE)).length === 100); }
ok('Ausweis: je Push-Dienst nur einmal gerechnet', new Set(f.push.map((x) => x.headers.Authorization)).size === 1);
f = await funktion({ kopf: plan, faellig: viele(900) }); ok('Portionen: höchstens 400 je Lauf, der Rest bleibt unbelegt für den nächsten', f.o.gesendet === 400 && rufeAn(f, 'geraete_portion').length === 4);
f = await funktion({ kopf: plan, faellig: viele(300), warte: 13000 }); ok('Portionen: wird die Zeit knapp, beginnt keine neue', f.o.gesendet === 100 && rufeAn(f, 'geraete_portion').length === 1);
f = await funktion({ kopf: plan, faellig: viele(300), dbStatus: (a) => (a.p_nach ? 500 : 200) }); ok('Portionen: spätere scheitert, die erste ist gesendet und gezählt', f.status === 200 && f.o.gesendet === 100 && f.o.fehler === 1);
f = await funktion({ kopf: plan, challenge: viele(14).map((z) => cz({ id: z.id, adresse: z.adresse })) }); ok('Challenge: in Portionen, jede Person einmal', f.o.challenge.gesendet === 14 && new Set(f.push.map((x) => x.u)).size === 14 && rufeAn(f, 'challenge_portion').length === 4);
f = await funktion({ sql: 'alt', kopf: plan, faellig: viele(250) }); ok('altes SQL: alles auf einmal, nichts doppelt', f.o.gesendet === 250 && f.push.length === 250 && rufeAn(f, 'geraete_belegen').length === 1);

const ich = { authorization: JWT, apikey: 'sb_publishable_x' };
f = await funktion({ kopf: ich, body: { adresse: APPLE }, eigene: [zeile()] });
ok('Probe: ein Gerät, mit der Anmeldung der Person gefragt', f.status === 200 && f.push.length === 1 && f.rufe[0].headers.Authorization === JWT && f.rufe[0].headers.apikey === 'sb_publishable_x' && !f.rufe.some((x) => x.u.includes('/rpc/')));
ok('Probe: CORS für die App', f.kopf.get('access-control-allow-origin') === '*');
f = await funktion({ kopf: ich, body: { adresse: APPLE }, eigene: [] }); ok('Probe: fremdes oder unbekanntes Gerät', f.status === 404 && !f.push.length);
f = await funktion({ body: { adresse: APPLE }, eigene: [zeile()] }); ok('Probe: ohne Anmeldung', f.status === 401 && !f.rufe.length);
f = await funktion({ kopf: { authorization: 'Bearer sb_publishable_x', apikey: 'x' }, body: { adresse: APPLE }, eigene: [zeile()] }); ok('Probe: öffentlicher Schlüssel ist keine Anmeldung', f.status === 401 && !f.rufe.length);
f = await funktion({ kopf: ich, body: { adresse: 'https://boese.de/' }, eigene: [zeile()] }); ok('Probe: fremde Adresse', f.status === 400 && !f.rufe.length);
f = await funktion({ kopf: ich, body: { adresse: APPLE }, eigene: [zeile()], push: () => 410 }); ok('Probe: 410 entfernt nur das eigene Gerät', f.weg.length === 1 && f.weg[0].headers.Authorization === JWT && f.o.fehler === 'geraet');

// ------------------------------------------------------------------ Service Worker
const horcher = {}, gezeigt = []; let offen = [], geoeffnet = [], warten;
const fenster = (url, geht = true) => ({ url, focus: async () => { if (!geht) throw new Error('nein'); geoeffnet.push('fokus ' + url); }, postMessage: (d) => geoeffnet.push('nachricht ' + JSON.stringify(d)) });
vm.runInNewContext(lies('sw.js'), { URL, location: { origin: 'x' }, caches: {}, self: { addEventListener: (n, h) => { horcher[n] = h; }, registration: { scope: 'https://x/hasedb/', showNotification: async (t, o) => { gezeigt.push([t, o]); } }, clients: { matchAll: async () => offen, openWindow: async (u) => { geoeffnet.push('neu ' + u); } } } });
const ruf = async (n, o) => { warten = null; horcher[n]({ ...o, waitUntil: (p) => { warten = p; } }); await warten; };
const daten = (t) => ({ data: { json: () => JSON.parse(t) } });
const TITEL = 'Boris', TEXT = 'Na, heute schon eingetragen?';
for (const [n, o, titel, text] of [['Titel und Text', daten('{"titel":"T","text":"Probe"}'), 'T', 'Probe'], ['ohne Titel', daten('{"text":"Probe"}'), TITEL, 'Probe'], ['ohne Text', daten('{"titel":"T"}'), 'T', TEXT],
  ['beides leer', daten('{"titel":"","text":""}'), TITEL, TEXT], ['leer', { data: null }, TITEL, TEXT], ['kaputt', daten('{'), TITEL, TEXT], ['null', daten('null'), TITEL, TEXT], ['falsche Art', daten('{"titel":1,"text":5}'), TITEL, TEXT]]) {
  gezeigt.length = 0; await ruf('push', o); ok('Push zeigt immer etwas: ' + n, gezeigt.length === 1 && gezeigt[0][0] === titel && gezeigt[0][1].body === text);
}
for (const [n, l, soll] of [['nichts offen', [], 'neu https://x/hasedb/'], ['App offen', [fenster('https://x/hamsterrad/'), fenster('https://x/hasedb/#a')], 'fokus https://x/hasedb/#a'], ['nur andere App', [fenster('https://x/hamsterrad/')], 'neu https://x/hasedb/'], ['Fokus verweigert', [fenster('https://x/hasedb/', false)], 'neu https://x/hasedb/']]) {
  offen = l; geoeffnet = []; let zu = 0; await ruf('notificationclick', { notification: { close() { zu++; } } }); ok('Antippen: ' + n, zu === 1 && geoeffnet.join() === soll, geoeffnet.join());
}
gezeigt.length = 0;
for (const art of [undefined, 'challenge-neu', 'challenge-ende', 'quatsch', 5]) await ruf('push', { data: { json: () => ({ titel: 'T', text: 'x', art }) } });
ok('eigener tag je Art, Erinnerung unverändert', gezeigt.map((x) => x[1].tag).join() === 'erinnerung,challenge-neu,challenge-ende,erinnerung,erinnerung' && gezeigt.map((x) => x[1].data.ansicht).join() === ',smoke,smoke,,');
for (const [n, l, soll] of [['App zu', [], 'neu https://x/hasedb/#smoke'], ['App offen', [fenster('https://x/hasedb/')], 'nachricht {"ansicht":"smoke"},fokus https://x/hasedb/'], ['Fokus verweigert', [fenster('https://x/hasedb/', false)], 'nachricht {"ansicht":"smoke"},neu https://x/hasedb/#smoke']]) {
  offen = l; geoeffnet = []; await ruf('notificationclick', { notification: { close() {}, data: { ansicht: 'smoke' } } }); ok('Challenge antippen: ' + n, geoeffnet.join() === soll, geoeffnet.join());
}
const heuteB = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
ok('Erinnerung merkt sich ihren Tag, Challenge nicht', gezeigt.map((x) => x[1].data.tag).join() === `${heuteB},,,${heuteB},${heuteB}`, gezeigt.map((x) => x[1].data.tag).join());
for (const [n, l, soll] of [['App zu', [], 'neu https://x/hasedb/#tag=2026-12-31'], ['App offen', [fenster('https://x/hasedb/')], 'nachricht {"tag":"2026-12-31"},fokus https://x/hasedb/'], ['Fokus verweigert', [fenster('https://x/hasedb/', false)], 'nachricht {"tag":"2026-12-31"},neu https://x/hasedb/#tag=2026-12-31']]) {
  offen = l; geoeffnet = []; await ruf('notificationclick', { notification: { close() {}, data: { ansicht: '', tag: '2026-12-31' } } }); ok('Erinnerung antippen: ' + n, geoeffnet.join() === soll, geoeffnet.join());
}
// Übergang: neue Funktion, aber noch der Service Worker aus v26. Hier steht dessen push-Teil wörtlich
const alt = {}, altGezeigt = [];
vm.runInNewContext(`self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json() || {}; } catch (x) { /* dann der feste Titel und Text */ }
  const aus = (w, sonst) => (typeof w === 'string' && w ? w : sonst);
  const titel = aus(d.titel, 'Snoop'), text = aus(d.text, 'Heute schon 🐰 geraucht?');
  e.waitUntil(self.registration.showNotification(titel, { body: text, icon: 'icons/icon-192.png?v=4', tag: 'erinnerung', renotify: true, lang: 'de' }));
});`, { self: { addEventListener: (n, h) => { alt[n] = h; }, registration: { showNotification: async (t, o) => altGezeigt.push(t + '|' + o.body) } } });
for (const o of [{}, { name: null }, { art: 'ende' }]) { f = await funktion({ kopf: plan, challenge: [cz(o)] }); const t = auf(f.push[0].body), i = JSON.parse(t); altGezeigt.length = 0; await alt.push({ ...daten(t), waitUntil() {} }); ok('neue Funktion, alte sw.js: ' + i.text, altGezeigt.join() === i.titel + '|' + i.text); }
// Man liest es auf dem Sperrbildschirm mit: Kein Text verrät, worum es geht, auch wenn das neue SQL die Art irgendwann mitschickt
const texte = []; for (const o of [{}, { dauer: 1, ab_heute: true }, { name: null }, { art: 'ende' }]) for (const a of ['gras', 'zigaretten', 'bier']) { f = await funktion({ kopf: plan, faellig: [zeile({ gewohnheit: a })], challenge: [cz({ ...o, gewohnheit: a })] }); texte.push(...f.push.map((x) => auf(x.body))); }
f = await funktion({ kopf: ich, body: { adresse: APPLE }, eigene: [zeile()] }); texte.push(auf(f.push[0].body));
ok('Probe: gleicher Text mit „Probe“', texte.at(-1) === JSON.stringify({ titel: TITEL, text: 'Probe: ' + TEXT }), texte.at(-1));
ok('keine Mitteilung nennt eine Art oder einen alten Namen', texte.length === 25 && !texte.some((t) => /gras|zigarett|bier|rauch|trunk|trink|🐰|snoop|hase/i.test(t)), texte.join());
ok('Ersatztext in sw.js und Funktion gleich', [TITEL, TEXT].every((t) => lies('sw.js').includes(`'${t}'`) && lies('supabase/functions/erinnerung/index.ts').includes(`'${t}'`)) && !/Snoop|🐰/.test(lies('sw.js') + lies('supabase/functions/erinnerung/index.ts')));
ok('keine Zahl am App-Icon', !['app.js', 'sw.js', 'erinnerung.js'].some((d) => /AppBadge/.test(lies(d))));

// ------------------------------------------------------------------ Gerät (Browser und Datenbank nachgestellt)
const KEY = V.oeffentlich;
/** Ein Gerät mit eigenem Speicher; mehrere Starts der App teilen es sich. */
function geraet(o = {}) {
  const g = { erlaubnis: 'default', antwortet: 'granted', gefragt: 0, abo: null, nr: 0, lager: {}, netz: true, tabelle: true, umbau: true, stups: false, zeilen: [], abmeldungen: 0, ich: 'lucas', kannBeenden: true, ...o };
  g.neuesAbo = (key = KEY) => { const url = 'https://web.push.apple.com/a' + (++g.nr); return { endpoint: url, options: { applicationServerKey: ausB64(key).buffer }, toJSON: () => ({ endpoint: url, keys: { p256dh: R.geraet, auth: R.auth } }), unsubscribe: async () => { if (!g.kannBeenden) return false; g.abmeldungen++; g.abo = null; return true; } }; };
  const pm = { getSubscription: async () => g.abo, subscribe: async (x) => { if (g.erlaubnis !== 'granted') throw new Error('subscribe ohne Erlaubnis'); if (!x.userVisibleOnly) throw new Error(); return (g.abo = g.neuesAbo(b64(x.applicationServerKey))); } };
  const w = { localStorage: { getItem: (k) => g.lager[k] ?? null, setItem: (k, v) => { g.lager[k] = v; }, removeItem: (k) => { delete g.lager[k]; } }, PushManager: 1,
    Notification: { get permission() { return g.erlaubnis; }, requestPermission: async () => { g.gefragt++; return (g.erlaubnis = g.antwortet); } },
    navigator: { userAgent: 'iPhone', standalone: true, get onLine() { return g.netz; }, serviceWorker: { ready: Promise.resolve({ pushManager: pm }), getRegistration: async () => ({ pushManager: pm }) }, ...o.nav } };
  if (o.ohnePush) delete w.PushManager;
  const frage = (tu) => { const b = { filter: {}, eq(k, v) { b.filter[k] = v; return b; }, select() { return b; }, maybeSingle() { b.eins = true; return b; },
    then(ja, nein) { return Promise.resolve().then(() => { if (!g.netz) return { data: null, error: { message: 'TypeError: Load failed' } }; if (!g.tabelle) return { data: null, error: { message: "Could not find the table 'public.geraete' in the schema cache" } };
      if (!g.stups && /,anstupser/.test(b.spalten || '')) return { data: null, error: { code: '42703', message: 'column geraete.anstupser does not exist' } };
      if (!g.umbau && /erinnerung,/.test(b.spalten || '')) return { data: null, error: { code: '42703', message: 'column geraete.erinnerung does not exist' } };
      const l = g.zeilen.filter((z) => z.user_id === g.ich && z.adresse === b.filter.adresse); tu(l); return { data: b.eins ? l[0] || null : l, error: null }; }).then(ja, nein); } }; return b; };
  g.sb = { from: () => ({ select: (s) => Object.assign(frage(() => {}), { spalten: s }), delete: () => frage((l) => { g.zeilen = g.zeilen.filter((z) => !l.includes(z)); }), update: (x) => frage((l) => l.forEach((z) => Object.assign(z, x))) }),
    rpc: async (n, p) => { if (!g.netz) return { error: { message: 'Load failed' } }; if (!g.tabelle) return { error: { message: 'Could not find the function public.geraet_anmelden' } };
      if (n === 'geraet_schalter' && (!g.stups || g.stupsKaputt)) return { error: { message: 'geht nicht' } };
      if (n === 'geraet_eintragen' && !g.umbau) throw new Error('neue Funktion ohne Umbau'); g.rpc = n; const war = g.zeilen.find((z) => z.user_id === g.ich && (z.adresse === p.p_adresse || z.adresse === p.p_alt)) || { erinnerung: true, challenges: false };
      g.letzte = p; g.zeilen = g.zeilen.filter((z) => z.adresse !== p.p_adresse && z.adresse !== p.p_alt); g.zeilen.push({ user_id: g.ich, adresse: p.p_adresse, zeit_woche: p.p_zeit_woche + ':00', zeit_ende: p.p_zeit_ende + ':00', zuletzt_erinnert: p.p_zuletzt, erinnerung: p.p_erinnerung ?? war.erinnerung, challenges: p.p_challenges ?? war.challenges , ...(g.stups ? { anstupser: p.p_anstupser ?? war.anstupser ?? null } : {}) }); return { error: null }; },
    functions: { invoke: async (n, x) => { g.geprobt = x.body.adresse; return g.probe || { error: null }; } } };
  g.w = w; g.start = () => (g.app = erinnerung({ sb: g.sb, schluessel: o.schluessel ?? KEY, fenster: w, wechsel: () => {} }));
  g.start(); return g;
}
const an = async (o) => { const g = geraet(o); await g.app.pruefe('lucas'); await g.app.schalten('lucas', 'an', true); return g; };

let g = geraet(); await g.app.pruefe('lucas');
ok('Start fragt nie nach der Erlaubnis', g.gefragt === 0 && !g.app.stand.an && g.app.stand.bereit && !g.abo);
g.app.schalten('lucas', 'an', true); ok('Tipp fragt sofort', g.gefragt === 1);
await g.app.pruefe('lucas');
ok('eingeschaltet, die Datenbank bekommt weiter zwei Uhrzeiten', g.app.stand.an && g.zeilen.length === 1 && g.zeilen[0].zeit_woche === '18:00:00' && g.zeilen[0].zeit_ende === '14:00:00');
g.zeilen[0].zeit_ende = '15:45:00';   // hat ein Browser mit v35 gewählt
let vorher = g.abo; g.start(); await g.app.pruefe('lucas');
ok('nächster Start: alles passt, nichts neu', g.abo === vorher && g.app.stand.an && g.app.stand.ende === '15:45' && g.gefragt === 1);
ok('Probe geht an dieses Gerät', await g.app.probe('lucas') === 'Probe ist unterwegs' && g.geprobt === g.abo.endpoint);

g.abo = null; g.start(); await g.app.pruefe('lucas');
ok('Abo weg: leise erneuert, Uhrzeiten bleiben', g.app.stand.an && g.abo && g.zeilen.length === 1 && g.zeilen[0].adresse === g.abo.endpoint && g.app.stand.ende === '15:45' && g.gefragt === 1);
g.abo = g.neuesAbo(); vorher = g.abo; g.start(); await g.app.pruefe('lucas');
ok('andere Adresse: neue eingetragen, alte weg', g.zeilen.length === 1 && g.zeilen[0].adresse === vorher.endpoint && g.app.stand.an);
g.abo.options.applicationServerKey = ausB64(V2.oeffentlich).buffer; g.start(); await g.app.pruefe('lucas');
ok('anderer Schlüssel: Abo erneuert', g.abo !== vorher && g.app.stand.an && g.zeilen[0].adresse === g.abo.endpoint);
vorher = g.abo; g.zeilen = []; g.start(); await g.app.pruefe('lucas');
ok('Zeile weg (410): frisches Abo', g.abo !== vorher && g.zeilen.length === 1 && g.app.stand.an);
for (const weg of ['denied', 'default']) { g = await an(); g.erlaubnis = weg; g.start(); await g.app.pruefe('lucas'); ok('Erlaubnis weg (' + weg + '): ehrlich aus', !g.app.stand.an && !g.abo && !g.zeilen.length && g.gefragt === 1 && (weg === 'default' ? g.app.stand.bereit : g.app.stand.satz === SATZ.gesperrtHandy)); }

g = await an(); g.netz = false; g.start(); await g.app.pruefe('lucas');
ok('Start ohne Netz: bleibt an, Abo bleibt', g.app.stand.an && g.abo && g.app.stand.satz === SATZ.netz);
await g.app.abmelden(); ok('Abmelden ohne Netz beendet das Abo', !g.abo && !g.lager['hasedb.erinnerung']);
g = await an(); g.zeilen[0].zuletzt_erinnert = '2027-01-04'; await g.app.abmelden();
ok('Abmelden löscht Zeile und Abo', !g.abo && !g.zeilen.length);
g.start();   // nach dem Abmelden lädt die Seite neu
await g.app.schalten('lucas', 'an', true); ok('wieder an: Tag der letzten Erinnerung geht mit', g.letzte.p_zuletzt === '2027-01-04');
await g.app.schalten('lucas', 'an', false); ok('Ausschalten', !g.app.stand.an && !g.abo && !g.zeilen.length);
g = await an(); g.ich = 'patong'; g.start(); await g.app.pruefe('patong');
ok('andere Person am Gerät: Abo beendet, Schalter aus', !g.app.stand.an && !g.abo && g.zeilen.every((z) => z.user_id === 'lucas'));
{ const nie = new Promise(() => {}), bald = (p, ms) => Promise.race([p.then(() => true), new Promise((f) => setTimeout(() => f(false), ms))]);
  g = await an(); g.w.navigator.serviceWorker = { ready: nie, getRegistration: async () => undefined }; g.start(); ok('ohne Service Worker wartet Abmelden nicht', await bald(g.app.abmelden(), 200));
  g = await an(); const echt = g.abo; g.w.navigator.serviceWorker = { ready: nie, getRegistration: async () => ({ pushManager: { getSubscription: async () => echt } }) }; g.start(); g.app.pruefe('lucas');
  ok('Abmelden stellt sich nicht hinter einer hängenden Prüfung an', await bald(g.app.abmelden(), 200)); ok('und beendet das Abo', !g.abo); }
g = await an(); g.start(); await g.app.ohneKonto(); ok('Start ohne Anmeldung beendet das Abo', !g.abo);
g = await an(); g.lager = {}; g.start(); await g.app.pruefe('lucas'); ok('Speicher geleert: eigene Zeile erkannt', g.app.stand.an && g.zeilen.length === 1 && g.abmeldungen === 0);
g = await an(); g.lager = {}; g.zeilen = []; g.start(); await g.app.pruefe('lucas'); ok('Abo ohne Zeile wird beendet', !g.app.stand.an && !g.abo);
g = await an(); g.kannBeenden = false; await g.app.schalten('lucas', 'an', false); ok('Beenden gescheitert: sagt es', g.app.stand.an && g.app.stand.satz !== '');

g = await an({ antwortet: 'denied' }); ok('abgelehnt: Satz, was zu tun ist', !g.app.stand.an && !g.abo && g.app.stand.satz === SATZ.gesperrtHandy);
g = await an({ antwortet: 'default' }); ok('weggewischt: aus, darf nochmal', !g.app.stand.an && g.app.stand.bereit);
g = geraet({ tabelle: false }); await g.app.pruefe('lucas'); ok('Umbau fehlt: Hinweis', g.app.stand.satz === SATZ.umbau && !g.app.stand.bereit);
g = geraet(); await g.app.pruefe('lucas'); g.netz = false; await g.app.schalten('lucas', 'an', true); ok('Einschalten ohne Netz: kein halbes Abo', !g.app.stand.an && !g.abo);
g = geraet({ schluessel: '' }); await g.app.pruefe('lucas'); ok('ohne Schlüssel: Hinweis', g.app.stand.satz === SATZ.schluessel);
g = geraet({ ohnePush: true, nav: { standalone: false } }); await g.app.pruefe('lucas'); ok('Safari am iPhone: Home-Bildschirm', g.app.stand.satz === SATZ.homescreen);
g = geraet({ ohnePush: true, nav: { standalone: undefined, userAgent: 'Macintosh', maxTouchPoints: 0 } }); await g.app.pruefe('lucas'); ok('Browser ohne Push', g.app.stand.satz === SATZ.browser);

// Zwei Schalter, ein Abo
const stehen = (g) => `${+g.app.stand.an}${+g.app.stand.challenges}`, db = (g) => (g.zeilen.length ? `${+g.zeilen[0].erinnerung}${+g.zeilen[0].challenges}` : '-');
const FAELLE = ['00', '10', '01', '11'], stelle = async (g, soll) => { for (const [i, art] of [[0, 'an'], [1, 'challenges']]) if (stehen(g)[i] !== soll[i]) await g.app.schalten('lucas', art, soll[i] === '1'); };
for (const von of FAELLE) for (const nach of FAELLE) {
  g = geraet(); await g.app.pruefe('lucas'); await stelle(g, von); const abo = g.abo; await stelle(g, nach);
  const soll = nach === '00' ? '-' : nach, zu = stehen(g) === nach && db(g) === soll && !!g.abo === (nach !== '00');
  // Von 10 nach 01 geht es über 00, dabei entsteht ein neues Abo. Sonst bleibt es dasselbe
  const gleichesAbo = von === '00' || nach === '00' || (von === '10' && nach === '01') || g.abo === abo;
  g.start(); await g.app.pruefe('lucas'); ok(`Schalter ${von} → ${nach}`, zu && gleichesAbo && stehen(g) === nach && db(g) === soll, stehen(g) + db(g));
}
g = geraet(); await g.app.pruefe('lucas'); g.app.schalten('lucas', 'challenges', true); ok('Challenges: Tipp fragt sofort', g.gefragt === 1); await g.app.pruefe('lucas');
ok('nur Challenges: Erinnerung bleibt aus', stehen(g) === '01' && g.rpc === 'geraet_eintragen');
ok('nur Challenges: Probe geht', await g.app.probe('lucas') === 'Probe ist unterwegs');
g.abo = null; g.start(); await g.app.pruefe('lucas'); ok('Abo weg: Schalter bleiben', stehen(g) === '01' && db(g) === '01');
g.zeilen = []; g.start(); await g.app.pruefe('lucas'); ok('Zeile weg: Schalter bleiben', stehen(g) === '01' && db(g) === '01');
g.netz = false; g.start(); await g.app.pruefe('lucas'); ok('ohne Netz: Schalter wie gemerkt', stehen(g) === '01' && !g.app.stand.bereit);
g = await an(); g.netz = false; await g.app.schalten('lucas', 'challenges', true); ok('zweiter Schalter ohne Netz: der erste bleibt, Abo auch', stehen(g) === '10' && g.abo && db(g) === '10' && g.app.stand.satz === SATZ.netz);
g = await an({ umbau: false }); ok('ohne Umbau: Erinnerung geht, Challenges gesperrt', stehen(g) === '10' && g.rpc === 'geraet_anmelden' && !g.app.stand.mitChallenges && g.app.stand.bereit && g.app.stand.satz === '');
Object.assign(g.zeilen[0], { challenges: true }); g.lager['hasedb.erinnerung'] = JSON.stringify({ user: 'lucas', adresse: g.abo.endpoint, woche: '18:00', ende: '14:00' }); g.umbau = true; vorher = g.abo; g.start(); await g.app.pruefe('lucas');
ok('nach dem Umbau, Gerät aus v26: beide an, Abo bleibt', stehen(g) === '11' && g.abo === vorher);

// Öffentlicher Schlüssel in config.js: leer oder ein gültiger Punkt, nie der private
const C = vm.runInNewContext('window = {};' + lies('config.js') + ';window.HASE_CONFIG', {});
ok('config.js: Schlüssel leer oder gültig', C.pushSchluessel === '' || (/^[\w-]{87}$/.test(C.pushSchluessel) && await S.importKey('raw', ausB64(C.pushSchluessel), EC, true, []).then(() => true, () => false)));
if (!C.pushSchluessel) console.log('Hinweis: pushSchluessel in config.js ist noch leer.');

// Anstupser: nach dem Update an, wo Mitteilungen schon an sind, sonst aus
{ g = await an(); ok('ohne umbau-anstupsen.sql: kein Schalter, alte Funktion', !g.app.stand.mitAnstupser && g.rpc === 'geraet_eintragen' && !('p_anstupser' in g.letzte)); g.stups = true; g.start(); await g.app.pruefe('lucas'); ok('Umbau gelaufen, Erinnerung war an: Anstupser an, ohne Frage', g.app.stand.mitAnstupser && g.app.stand.anstupser && g.app.stand.an && g.zeilen[0].anstupser === true && g.gefragt === 1 && g.abmeldungen === 0);
  await g.app.schalten('lucas', 'anstupser', false); g.start(); await g.app.pruefe('lucas'); ok('ausgeschaltet bleibt aus', !g.app.stand.anstupser && g.app.stand.an && g.zeilen[0].anstupser === false); g.netz = false; g.start(); await g.app.pruefe('lucas'); ok('ohne Netz: der gemerkte Stand', g.app.stand.an && !g.app.stand.anstupser);
  g = geraet({ stups: true }); await g.app.pruefe('lucas'); ok('ohne Mitteilungen: aus', !g.app.stand.anstupser && !g.zeilen.length); await g.app.schalten('lucas', 'an', true); g.start(); await g.app.pruefe('lucas'); ok('neu eingeschaltete Erinnerung schaltet Anstupser nicht mit ein', g.app.stand.an && !g.app.stand.anstupser && g.zeilen[0].anstupser === false);
  await g.app.schalten('lucas', 'anstupser', true); await g.app.schalten('lucas', 'an', false); ok('nur Anstupser: Gerät bleibt angemeldet', g.app.stand.anstupser && !g.app.stand.an && g.zeilen.length === 1 && g.zeilen[0].erinnerung === false && !!g.abo); g.start(); await g.app.pruefe('lucas'); ok('auch beim nächsten Start', g.app.stand.anstupser && !g.app.stand.an); await g.app.schalten('lucas', 'anstupser', false); ok('der letzte aus: abgemeldet', !g.abo && !g.zeilen.length);
  g = await an({ stups: true }); g.zeilen[0].anstupser = null; g.stupsKaputt = true; g.start(); await g.app.pruefe('lucas'); ok('neuer Schalter lässt sich nicht setzen: die Erinnerung bleibt an', g.app.stand.an && !g.app.stand.anstupser && g.app.stand.satz === ''); g.stupsKaputt = false; g.start(); await g.app.pruefe('lucas'); ok('beim nächsten Start klappt es', g.app.stand.anstupser); }

// Anstupser: Funktion und Service Worker
{ const az = (o) => zeile({ name: 'Mira', name2: null, anzahl: 1, spruch: 1, rest_sekunden: 3600, ...o }), in_ = (o) => anstupserInhalt(az(o)), lauf = (l, o = {}) => funktion({ kopf: plan, anstupser: l, ...o });
  ok('dieselben Sprüche in App und Funktion', JSON.stringify(SPRUECHE) === JSON.stringify(KNOEPFE) && SPRUECHE.length === 4); ok('kein Vorwurf, keine Art', !SPRUECHE.some((t) => /gras|zigarett|bier|rauch|trink|nicht|schon wieder|solltest/i.test(t)));
  f = await lauf([az({ spruch: 2 })]); ok('Titel der Name, darunter der Spruch zur Nummer', auf(f.push[0].body) === '{"titel":"Mira","text":"Stark, weiter so!","art":"anstupser"}', f.push[0] && auf(f.push[0].body)); ok('eigener Zähler', f.o.anstupser.gesendet === 1 && f.o.gesendet === 0);
  ok('TTL: nie länger, als die Datenbank sagt (22 Uhr)', +f.push[0].headers.TTL <= 3600 && +f.push[0].headers.TTL > 3590); f = await lauf([az({ rest_sekunden: 0 })]); ok('22 Uhr vorbei: nichts gesendet', !f.push.length);
  ok('Text aus der Datenbank kommt nie in die Mitteilung', !/Böses/.test(JSON.stringify(in_({ spruch: 3, text: 'Böses', titel: 'Böses' })))); for (const s of [0, 5, null, 'x']) ok('unbekannte Nummer: trotzdem ein Spruch aus der Liste', SPRUECHE.includes(in_({ spruch: s }).text));
  ok('zwei: beide Namen', JSON.stringify(in_({ anzahl: 2, name2: 'Jonas' })) === '{"titel":"Mira und Jonas","text":"feuern dich an","art":"anstupser"}'); ok('drei: „Mira und 2 weitere“', in_({ anzahl: 3, name2: 'Jonas' }).titel === 'Mira und 2 weitere' && in_({ anzahl: 3 }).text === 'feuern dich an'); ok('Namen fehlen oder sind leer', in_({ name: null }).titel === 'Jemand aus deiner Bande' && in_({ anzahl: 2, name2: ' \n' }).titel === 'Mira und noch jemand'); ok('Name: eine Zeile, höchstens 40 Zeichen', in_({ name: 'a\u202e\n' + 'b'.repeat(60) }).titel === 'a ' + 'b'.repeat(38));
  f = await lauf(Array.from({ length: 130 }, (_, i) => az({ id: 'i' + i, adresse: APPLE + '/s' + i }))); ok('Portionen: jedes Gerät genau einmal', f.o.anstupser.gesendet === 130 && new Set(f.push.map((x) => x.u)).size === 130 && rufeAn(f, 'anstupser_portion').length === 4, rufeAn(f, 'anstupser_portion').length);
  f = await lauf([az()], { ohneStups: true, faellig: [zeile()] }); ok('neue Funktion, altes SQL: Erinnerung kommt, kein Fehler', f.status === 200 && f.o.gesendet === 1 && f.push.length === 1 && f.o.anstupser.fehler === 0); f = await lauf([az()], { dbStatus: 500 }); ok('Erinnerung gescheitert: Anstupser kommt trotzdem', f.status === 502 && f.o.anstupser.gesendet === 1);
  f = await lauf([az()], { push: () => 410 }); ok('410 entfernt das Gerät', f.weg.length === 1 && f.o.anstupser.entfernt === 1); f = await funktion({ kopf: { 'x-zeitplan-geheimnis': 'x' }, anstupser: [az()] }); ok('falsches Geheimnis: nichts', f.status === 401 && !f.rufe.length);
  gezeigt.length = 0; for (const t of ['Mira', 'Jonas']) await ruf('push', daten(JSON.stringify({ titel: t, text: 'Du schaffst das!', art: 'anstupser' }))); ok('sw.js: nebeneinander, ersetzt keine Erinnerung, führt in den Vergleich', gezeigt.map((x) => x[1].tag).join() === 'anstupser-Mira,anstupser-Jonas' && gezeigt.every((x) => x[1].data.ansicht === 'vergleich' && !x[1].data.tag)); }

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
