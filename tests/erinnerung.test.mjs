// Tests für die Erinnerung: Verschlüsselung (Beispiel aus RFC 8291), Ausweis (RFC 8292), Funktion, Service Worker, Gerät.
// Aufruf: node tests/erinnerung.test.mjs  (Node ab 22.18, liest TypeScript direkt). Die Fälligkeit steht in erinnerung-sql.test.mjs.
// Alle Schlüssel hier sind Wegwerf-Schlüssel oder stammen aus dem RFC.
import fs from 'node:fs';
import vm from 'node:vm';
import { verschluesseln, ausweis, erlaubt, gleich, bearbeiten, ausB64, b64 } from '../supabase/functions/erinnerung/index.ts';
import { erzeuge } from '../werkzeug/schluessel.mjs';
import { erinnerung, ZEITEN, SATZ } from '../erinnerung.js';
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
async function funktion({ kopf = {}, body = {}, faellig = [], push = () => 201, eigene = [], env = ENV, methode = 'POST', dbStatus = 200 }) {
  const rufe = [], altF = globalThis.fetch, altE = console.error; console.error = () => {};
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); rufe.push({ u, m: o.method || 'GET', ...o });
    if (u.startsWith('https://db.test/')) return o.method === 'DELETE' ? new Response(null, { status: 204 }) : new Response(JSON.stringify(u.includes('/rpc/') ? faellig : eigene), { status: dbStatus });
    const s = push(u); if (s instanceof Error) throw s; return new Response(null, { status: s });
  };
  try { const r = await bearbeiten(new Request('https://f.test/', { method: methode, headers: kopf, ...(methode === 'POST' ? { body: JSON.stringify(body) } : {}) }), (n) => env[n]);
    return { status: r.status, o: await r.json().catch(() => null), rufe, push: rufe.filter((x) => !x.u.startsWith('https://db.test/')), weg: rufe.filter((x) => x.m === 'DELETE'), kopf: r.headers }; }
  finally { globalThis.fetch = altF; console.error = altE; }
}
const plan = { 'x-zeitplan-geheimnis': V.geheimnis };
let f = await funktion({ kopf: plan, faellig: [zeile()] });
ok('Zeitplan: gesendet', f.status === 200 && f.o.gesendet === 1 && f.push.length === 1);
ok('Zeitplan: erst belegt, dann gesendet', f.rufe[0].u === 'https://db.test/rest/v1/rpc/geraete_belegen' && f.rufe[1].u === APPLE);
ok('Zeitplan: Snoop fragt', JSON.stringify(JSON.parse(auf(f.push[0].body))) === '{"titel":"Snoop","text":"Heute schon 🐰 geraucht?"}');
ok('Emoji kommt nach dem Entschlüsseln unverändert an', Buffer.from(JSON.parse(auf(f.push[0].body)).text).includes(Buffer.from([0xf0, 0x9f, 0x90, 0xb0])));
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
const fenster = (url, geht = true) => ({ url, focus: async () => { if (!geht) throw new Error('nein'); geoeffnet.push('fokus ' + url); } });
vm.runInNewContext(lies('sw.js'), { URL, location: { origin: 'x' }, caches: {}, self: { addEventListener: (n, h) => { horcher[n] = h; }, registration: { scope: 'https://x/hasedb/', showNotification: async (t, o) => { gezeigt.push([t, o]); } }, clients: { matchAll: async () => offen, openWindow: async (u) => { geoeffnet.push('neu ' + u); } } } });
const ruf = async (n, o) => { warten = null; horcher[n]({ ...o, waitUntil: (p) => { warten = p; } }); await warten; };
const daten = (t) => ({ data: { json: () => JSON.parse(t) } });
const TITEL = 'Snoop', TEXT = 'Heute schon 🐰 geraucht?';
for (const [n, o, titel, text] of [['Titel und Text', daten('{"titel":"T","text":"Probe"}'), 'T', 'Probe'], ['ohne Titel', daten('{"text":"Probe"}'), TITEL, 'Probe'], ['ohne Text', daten('{"titel":"T"}'), 'T', TEXT],
  ['beides leer', daten('{"titel":"","text":""}'), TITEL, TEXT], ['leer', { data: null }, TITEL, TEXT], ['kaputt', daten('{'), TITEL, TEXT], ['null', daten('null'), TITEL, TEXT], ['falsche Art', daten('{"titel":1,"text":5}'), TITEL, TEXT]]) {
  gezeigt.length = 0; await ruf('push', o); ok('Push zeigt immer etwas: ' + n, gezeigt.length === 1 && gezeigt[0][0] === titel && gezeigt[0][1].body === text);
}
for (const [n, l, soll] of [['nichts offen', [], 'neu https://x/hasedb/'], ['App offen', [fenster('https://x/hamsterrad/'), fenster('https://x/hasedb/#a')], 'fokus https://x/hasedb/#a'], ['nur andere App', [fenster('https://x/hamsterrad/')], 'neu https://x/hasedb/'], ['Fokus verweigert', [fenster('https://x/hasedb/', false)], 'neu https://x/hasedb/']]) {
  offen = l; geoeffnet = []; let zu = 0; await ruf('notificationclick', { notification: { close() { zu++; } } }); ok('Antippen: ' + n, zu === 1 && geoeffnet.join() === soll, geoeffnet.join());
}
ok('keine Zahl am App-Icon', !['app.js', 'sw.js', 'erinnerung.js'].some((d) => /AppBadge/.test(lies(d))));

// ------------------------------------------------------------------ Gerät (Browser und Datenbank nachgestellt)
const KEY = V.oeffentlich;
/** Ein Gerät mit eigenem Speicher; mehrere Starts der App teilen es sich. */
function geraet(o = {}) {
  const g = { erlaubnis: 'default', antwortet: 'granted', gefragt: 0, abo: null, nr: 0, lager: {}, netz: true, tabelle: true, zeilen: [], abmeldungen: 0, ich: 'lucas', kannBeenden: true, ...o };
  g.neuesAbo = (key = KEY) => { const url = 'https://web.push.apple.com/a' + (++g.nr); return { endpoint: url, options: { applicationServerKey: ausB64(key).buffer }, toJSON: () => ({ endpoint: url, keys: { p256dh: R.geraet, auth: R.auth } }), unsubscribe: async () => { if (!g.kannBeenden) return false; g.abmeldungen++; g.abo = null; return true; } }; };
  const pm = { getSubscription: async () => g.abo, subscribe: async (x) => { if (g.erlaubnis !== 'granted') throw new Error('subscribe ohne Erlaubnis'); if (!x.userVisibleOnly) throw new Error(); return (g.abo = g.neuesAbo(b64(x.applicationServerKey))); } };
  const w = { localStorage: { getItem: (k) => g.lager[k] ?? null, setItem: (k, v) => { g.lager[k] = v; }, removeItem: (k) => { delete g.lager[k]; } }, PushManager: 1,
    Notification: { get permission() { return g.erlaubnis; }, requestPermission: async () => { g.gefragt++; return (g.erlaubnis = g.antwortet); } },
    navigator: { userAgent: 'iPhone', standalone: true, get onLine() { return g.netz; }, serviceWorker: { ready: Promise.resolve({ pushManager: pm }) }, ...o.nav } };
  if (o.ohnePush) delete w.PushManager;
  const frage = (tu) => { const b = { filter: {}, eq(k, v) { b.filter[k] = v; return b; }, select() { return b; }, maybeSingle() { b.eins = true; return b; },
    then(ja, nein) { return Promise.resolve().then(() => { if (!g.netz) return { data: null, error: { message: 'TypeError: Load failed' } }; if (!g.tabelle) return { data: null, error: { message: "Could not find the table 'public.geraete' in the schema cache" } };
      const l = g.zeilen.filter((z) => z.user_id === g.ich && z.adresse === b.filter.adresse); tu(l); return { data: b.eins ? l[0] || null : l, error: null }; }).then(ja, nein); } }; return b; };
  g.sb = { from: () => ({ select: () => frage(() => {}), delete: () => frage((l) => { g.zeilen = g.zeilen.filter((z) => !l.includes(z)); }), update: (x) => frage((l) => l.forEach((z) => Object.assign(z, x))) }),
    rpc: async (n, p) => { if (!g.netz) return { error: { message: 'Load failed' } }; if (!g.tabelle) return { error: { message: 'Could not find the function public.geraet_anmelden' } };
      g.letzte = p; g.zeilen = g.zeilen.filter((z) => z.adresse !== p.p_adresse && z.adresse !== p.p_alt); g.zeilen.push({ user_id: g.ich, adresse: p.p_adresse, zeit_woche: p.p_zeit_woche + ':00', zeit_ende: p.p_zeit_ende + ':00', zuletzt_erinnert: p.p_zuletzt }); return { error: null }; },
    functions: { invoke: async (n, x) => { g.geprobt = x.body.adresse; return g.probe || { error: null }; } } };
  g.start = () => (g.app = erinnerung({ sb: g.sb, schluessel: o.schluessel ?? KEY, fenster: w, wechsel: () => {} }));
  g.start(); return g;
}
const an = async (o) => { const g = geraet(o); await g.app.pruefe('lucas'); await g.app.einschalten('lucas'); return g; };
ok('96 Viertelstunden', ZEITEN.length === 96 && ZEITEN[0] === '00:00' && ZEITEN[73] === '18:15' && ZEITEN[95] === '23:45');

let g = geraet(); await g.app.pruefe('lucas');
ok('Start fragt nie nach der Erlaubnis', g.gefragt === 0 && !g.app.stand.an && g.app.stand.bereit && !g.abo);
g.app.einschalten('lucas'); ok('Tipp fragt sofort', g.gefragt === 1);
await g.app.pruefe('lucas');
ok('eingeschaltet mit Vorgaben 18:00 und 14:00', g.app.stand.an && g.zeilen.length === 1 && g.zeilen[0].zeit_woche === '18:00:00' && g.zeilen[0].zeit_ende === '14:00:00');
ok('Uhrzeit Sa/So ändern', await g.app.zeitSetzen('ende', '15:45') === '' && g.zeilen[0].zeit_ende === '15:45' && g.zeilen[0].zeit_woche === '18:00:00');
ok('krumme Uhrzeit geht nicht', await g.app.zeitSetzen('ende', '15:46') !== '' && g.app.stand.ende === '15:45');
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
await g.app.einschalten('lucas'); ok('wieder an: Tag der letzten Erinnerung geht mit', g.letzte.p_zuletzt === '2027-01-04');
await g.app.ausschalten(); ok('Ausschalten', !g.app.stand.an && !g.abo && !g.zeilen.length);
g = await an(); g.ich = 'patong'; g.start(); await g.app.pruefe('patong');
ok('andere Person am Gerät: Abo beendet, Schalter aus', !g.app.stand.an && !g.abo && g.zeilen.every((z) => z.user_id === 'lucas'));
g = await an(); g.start(); await g.app.ohneKonto(); ok('Start ohne Anmeldung beendet das Abo', !g.abo);
g = await an(); g.lager = {}; g.start(); await g.app.pruefe('lucas'); ok('Speicher geleert: eigene Zeile erkannt', g.app.stand.an && g.zeilen.length === 1 && g.abmeldungen === 0);
g = await an(); g.lager = {}; g.zeilen = []; g.start(); await g.app.pruefe('lucas'); ok('Abo ohne Zeile wird beendet', !g.app.stand.an && !g.abo);
g = await an(); g.kannBeenden = false; await g.app.ausschalten(); ok('Beenden gescheitert: sagt es', g.app.stand.an && g.app.stand.satz !== '');

g = await an({ antwortet: 'denied' }); ok('abgelehnt: Satz, was zu tun ist', !g.app.stand.an && !g.abo && g.app.stand.satz === SATZ.gesperrtHandy);
g = await an({ antwortet: 'default' }); ok('weggewischt: aus, darf nochmal', !g.app.stand.an && g.app.stand.bereit);
g = geraet({ tabelle: false }); await g.app.pruefe('lucas'); ok('Umbau fehlt: Hinweis', g.app.stand.satz === SATZ.umbau && !g.app.stand.bereit);
g = geraet(); await g.app.pruefe('lucas'); g.netz = false; await g.app.einschalten('lucas'); ok('Einschalten ohne Netz: kein halbes Abo', !g.app.stand.an && !g.abo);
g = geraet({ schluessel: '' }); await g.app.pruefe('lucas'); ok('ohne Schlüssel: Hinweis', g.app.stand.satz === SATZ.schluessel);
g = geraet({ ohnePush: true, nav: { standalone: false } }); await g.app.pruefe('lucas'); ok('Safari am iPhone: Home-Bildschirm', g.app.stand.satz === SATZ.homescreen);
g = geraet({ ohnePush: true, nav: { standalone: undefined, userAgent: 'Macintosh', maxTouchPoints: 0 } }); await g.app.pruefe('lucas'); ok('Browser ohne Push', g.app.stand.satz === SATZ.browser);

// Öffentlicher Schlüssel in config.js: leer oder ein gültiger Punkt, nie der private
const C = vm.runInNewContext('window = {};' + lies('config.js') + ';window.HASE_CONFIG', {});
ok('config.js: Schlüssel leer oder gültig', C.pushSchluessel === '' || (/^[\w-]{87}$/.test(C.pushSchluessel) && await S.importKey('raw', ausB64(C.pushSchluessel), EC, true, []).then(() => true, () => false)));
if (!C.pushSchluessel) console.log('Hinweis: pushSchluessel in config.js ist noch leer.');

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
