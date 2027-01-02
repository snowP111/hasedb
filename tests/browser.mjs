// Echter Browser für die Tests der Oberfläche: Dateien aus dem Ordner, Datenbank aus nachbau.mjs, sw.js läuft davor wie auf dem Gerät, Netz nach Wunsch langsam.
// Braucht playwright-core und chromium-headless-shell, nur außerhalb des Repos:  PW=<Ordner mit node_modules> PLAYWRIGHT_BROWSERS_PATH=<Ordner> node tests/schneller.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Nachbau, LUCAS, PATONG } from './nachbau.mjs';
export { LUCAS, PATONG };
const { chromium } = await import(pathToFileURL(path.join(process.env.PW || '.', 'node_modules/playwright-core/index.mjs')).href);
export const HIER = fileURLToPath(new URL('..', import.meta.url));
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
// Jeder Fehler in irgendeiner Seite macht den ganzen Lauf rot, auch auf Geräten, die ein Fall selbst schließt, und auch nach process.exit(0)
const SEITENFEHLER = [];
process.on('exit', () => { if (!SEITENFEHLER.length) return; console.log(`FEHLER: ${SEITENFEHLER.length} Fehler in der Seite: ${[...new Set(SEITENFEHLER)].join(' | ')}`); process.exitCode = 1; });
const warte = (ms) => new Promise((f) => setTimeout(f, ms));
/** ms = Zeit bis zur Antwort, kbs = Durchsatz in kB/s */
export const NETZ = { schnell: { ms: 60, kbs: 5000 }, langsam: { ms: 1500, kbs: 120 } };
export const iso = (n = 0) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const STIL = { version: 8, sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#fff' } }, { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' }] };

export function datenbank() {
  const hases = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, name: `${'ABCDEFGHIJKLMNOPQRSTUVWX'[i]}-Sorte`, thc: 15 + (i % 10), terpene: 'Myrcen, Limonen', bestrahlt: !!(i % 3) }));
  const DB = new Nachbau({ hases, reviews: [{ hase_id: 1, user_id: PATONG, text: 'fremdes Review', geaendert: null }, { hase_id: 1, user_id: LUCAS, text: 'altes Review', geaendert: null }],
    profile: [{ user_id: LUCAS, name: 'Test', gruppe: LUCAS, snoop: '' }, { user_id: PATONG, name: 'Zweite', gruppe: LUCAS, snoop: '' }], challenges: [],
    orte: [{ id: 'a', user_id: LUCAS, name: 'Kiosk', kategorie: 'essen', notiz: '', geteilt: false, lat: 48.1497, lon: 11.4613 }] });
  for (const n of [10, 9, 8, 6, 4]) DB.setz(LUCAS, iso(n), n % 3 ? 0 : 2);
  DB.setz(PATONG, iso(1), 1);
  // BANDEN=1: umbau-banden.sql ist gelaufen, beide sind in einer Bande. Ohne: die Datenbank von v37
  if (process.env.BANDEN) { DB.banden = [{ id: 'b0', name: 'Unsere Bande', zeichen: 'pfote', leitung: LUCAS, mitglieder: [LUCAS, PATONG], code: 'ABCDEFGHJK' }]; DB.alleArten = true; }
  return DB;
}

/** Ein Gerät mit eigenem Speicher. o: { uhr = Stunde, die das Gerät anzeigt (heute), mac, netz, wurzel, ruhig, ohneSW, karte, neues, kontext = weitere Angaben für newContext } */
export async function geraet(DB, o = {}) {
  const W = o.wurzel || HIER, G = { DB, netz: { ...(o.netz || NETZ.schnell) }, rufe: [], fehler: [], aus: false, stoerung: null };
  const cfg = fs.readFileSync(path.join(W, 'config.js'), 'utf8'), host = new URL(cfg.match(/supabaseUrl:\s*"([^"]+)/)[1]).host;
  G.sitzungKey = `sb-${host.split('.')[0]}-auth-token`;
  const leitung = async (n) => { await warte(G.netz.ms + n / G.netz.kbs); if (G.aus) throw new TypeError('Failed to fetch'); };
  // sw.js im Original: Der Speicher ist nach der Installation gefüllt
  const lager = new Map(), horcher = {}, lies = (u) => { const f = path.join(W, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? { ok: true, body: fs.readFileSync(f), typ: TYP[path.extname(f)], clone() { return this; } } : { ok: false, status: 404, clone() { return this; } }; };
  const url = (r) => new URL(typeof r === 'string' ? r : r.url, 'https://app.test/').href;
  const fach = { addAll: async (d) => { for (const x of d) lager.set(url(x), lies(new URL(url(x)))); }, put: async (r, a) => { lager.set(url(r), a); }, match: async (r) => lager.get(url(r)) };
  vm.runInNewContext(fs.readFileSync(path.join(W, 'sw.js'), 'utf8'), { URL, Promise, Error, setTimeout, clearTimeout, location: { origin: 'https://app.test' }, fetch: async (r) => { const a = lies(new URL(url(r))); await leitung(a.ok ? a.body.length : 0); return a; },
    caches: { open: async () => fach, match: fach.match, keys: async () => [] }, self: { skipWaiting() {}, addEventListener: (n, f) => { horcher[n] = f; }, clients: { claim() {} }, registration: {} } });
  if (!o.ohneSW) await new Promise((f) => horcher.install({ waitUntil: (p) => p.then(f) }));
  const b = await chromium.launch({ args: ['--single-process', '--no-sandbox', ...(o.karte ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [])] });
  const c = await b.newContext({ ...(o.mac ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), serviceWorkers: 'block', reducedMotion: o.ruhig ? 'reduce' : 'no-preference', locale: 'de-DE', ...o.kontext });
  const kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' };
  await c.route('**/*', async (r) => {
    const q = r.request(), u = new URL(q.url());
    try {
      if (u.host === 'app.test') {
        G.rufe.push(u.pathname);
        const frage = { url: u.href, method: 'GET', mode: q.isNavigationRequest() ? 'navigate' : 'no-cors' };
        const a = o.ohneSW ? await (async () => { const x = lies(u); await leitung(x.ok ? x.body.length : 0); return x; })() : await new Promise((ja, nein) => horcher.fetch({ request: frage, waitUntil() {}, respondWith: (p) => Promise.resolve(p).then(ja, nein) }));
        return await (a.ok ? r.fulfill({ body: a.body, contentType: a.typ }) : r.fulfill({ status: 404 }));
      }
      if (u.host === host) {
        if (q.method() === 'OPTIONS') return await r.fulfill({ status: 204, headers: { ...kopf, 'access-control-max-age': '600' } });
        const name = q.method() + ' ' + u.pathname.split('/').pop(); G.rufe.push(name);
        const s = G.stoerung && await G.stoerung(name, q);                     // 'tot' = keine Antwort, { status, text } = diese Antwort
        if (s === 'tot') { await warte(60000); return await r.abort(); }
        const a = s || DB.antwort(q.method(), q.url(), await q.allHeaders(), q.postData());
        if (s && s.vor) DB.antwort(q.method(), q.url(), await q.allHeaders(), q.postData());
        await leitung((a.text || '').length);
        return await r.fulfill({ status: a.status, headers: { 'content-type': 'application/json', ...a.kopf, ...kopf }, body: a.text });
      }
      if (u.host === 'tiles.openfreemap.org') {
        G.rufe.push('karte ' + u.pathname); await leitung(3000);
        const t = u.pathname.startsWith('/styles') ? STIL : u.pathname === '/planet' ? { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } : null;
        return await r.fulfill(t ? { headers: { ...kopf, 'cache-control': 'max-age=3600' }, contentType: 'application/json', body: JSON.stringify(t) } : { status: 204, headers: kopf });
      }
      return await r.abort();
    } catch (e) { try { await r.abort(); } catch (x) { /* Seite schon weg */ } }
  });
  await c.addInitScript(() => {
    window.__standort = 0; for (const f of ['getCurrentPosition', 'watchPosition']) navigator.geolocation[f] = () => { window.__standort++; };
    window.__spur = []; new MutationObserver(() => { const w = document.querySelector('.warte-kater:not([hidden])'); if (w && !window.__kater) window.__kater = w.textContent; }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  // Rundgang und „Neu“ gelten als gesehen, sonst läge beides über jedem Test. neues: true = wie auf einem echten Gerät
  if (!o.neues) await c.addInitScript((k) => { try { for (const u of k) localStorage.setItem('hasezaehler.gesehen.' + u, '99999'); } catch (e) { /* ohne Speicher */ } }, [LUCAS, PATONG]);
  if (o.uhr) await c.addInitScript((h) => {                                       // dieselbe Uhrzeit, wann immer der Test läuft: Boris schläft ab 22 Uhr. Das Datum bleibt
    const D = Date, um = new D(); um.setHours(h, 0, 0, 0); const plus = um - D.now();
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + plus); } static now() { return D.now() + plus; } };
  }, o.uhr);
  const p = G.p = await c.newPage(); G.c = c; p.setDefaultTimeout(8000);
  if (process.env.BREMSE) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.BREMSE });   // BREMSE=6: der Browser rechnet sechsmal langsamer, wie unter Last
  p.on('pageerror', (e) => { G.fehler.push(process.env.STAPEL ? e.stack : e.message); SEITENFEHLER.push(e.message); });
  G.anmelden = async (uid = LUCAS, sek = 86400) => { await p.route('https://app.test/leer', (r) => r.fulfill({ body: '<p>', contentType: 'text/html' })); await p.goto('https://app.test/leer'); await p.evaluate(([k, v]) => localStorage.setItem(k, v), [G.sitzungKey, JSON.stringify(DB.sitzung(uid, sek))]); };
  G.los = () => p.goto('https://app.test/', { waitUntil: 'commit' });
  G.da = () => p.waitForFunction(() => { const l = document.querySelector('#lade'), a = document.querySelector('#app'), k = document.querySelector('#fenster b, #serie'); return a && !a.hidden && k && k.textContent !== '' && (!l || l.classList.contains('weg')); }, null, { polling: 'raf', timeout: 60000 });
  G.frisch = () => p.waitForFunction(() => window.__hase && window.__hase.Z.user && window.__hase.Z.geladen && !window.__hase.Z.laedt && !window.__hase.Z.ohne, null, { timeout: 60000 });
  /** Einmal mit schnellem Netz geöffnet: Der Stand ist gemerkt. */
  G.vorher = async (uid) => { const n = G.netz; G.netz = { ms: 0, kbs: 1e6 }; await G.anmelden(uid); await G.los(); await G.da(); await G.frisch(); G.netz = n; return G; };
  /** Reiter antippen, Sorten und Karte über den Dachboden */
  G.reiter = async (a) => { const t = { sorten: '#zu-sorten', karte: '#zu-karte' }[a]; await p.click(`#reiter button[data-ansicht="${t ? 'ich' : a}"]`); if (t) await p.click(t); };
  /** Was am großen Haus für eine Art steht: '–' offen, '0' frei, sonst die Zahl */
  G.wert = (art = 'gras') => p.evaluate((a) => { const t = document.querySelector(`#fenster [data-fenster="${a}"]`)?.getAttribute('aria-label') || '', w = t.split(': ')[1] || ''; return w.startsWith('offen') ? '–' : /^(rauch)?frei/.test(w) ? '0' : (w.match(/^\d+/) || [t])[0]; }, art);
  G.auf = async (art = 'gras') => { await p.click(`#fenster [data-fenster="${art}"]`); await p.waitForSelector('#tag-editor'); };
  G.blattZu = async () => { if (!(await p.evaluate(() => document.querySelector('#blatt').open))) return; await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#blatt').open && !document.querySelector('#blatt').hasAttribute('open')); await p.waitForTimeout(350); };
  /** Fenster antippen, im Blatt einmal (n-mal) +1 oder −1, Blatt zu */
  G.plus = async (art, n = 1, taste = 'plus') => { await G.auf(art); for (let i = 0; i < n; i++) await p.click(`[data-ed="${taste}"]`); await G.blattZu(); };
  G.minus = (art) => G.plus(art, 1, 'minus');
  G.frei = async (art) => { await G.auf(art); await p.click('[data-ed="frei"]'); };
  G.offline = async (an) => { G.aus = an; await c.setOffline(an); };
  G.zu = () => b.close();
  return G;
}
