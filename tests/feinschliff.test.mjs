// Tests zu Symbolen der Tab-Leiste, Scrollstand, Erinnerung, Griff am Blatt und Vibration. Im echten Browser, Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/feinschliff.test.mjs <Teil des Namens>
import { geraet, datenbank, iso, LUCAS } from './browser.mjs';
import { gruppe } from './gruppe.mjs';
import { REGUNGEN } from '../symbole.js';
import { schliesst, zugTempo } from '../griff.js';
import { gefuehl } from '../gefuehl.js';
let gut = 0, schlecht = 0;
const F = {}, nur = process.argv[2] || '';
const pruefe = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', was, x); } };
const auf = async (o = {}) => { const G = await geraet(o.DB || datenbank(), o); await G.vorher(); G.cdp = o.mac ? null : await G.c.newCDPSession(G.p); return G; };
const pause = (G, ms) => G.p.waitForTimeout(ms);
const text = (G, s) => G.p.evaluate((x) => document.querySelector(x)?.textContent ?? null, s);
const y = (G, a) => G.p.evaluate((x) => Math.round(document.querySelector('#ansicht-' + x).scrollTop), a);
const rolle = (G, a, w) => G.p.evaluate(([x, v]) => { document.querySelector('#ansicht-' + x).scrollTop = v; }, [a, w]);
/** Läuft im Symbol eines Reiters gerade etwas? Liefert die Zeiten der Bewegungen. */
const regt = (G, a) => G.p.evaluate((x) => document.querySelector(`#reiter [data-ansicht="${x}"]`).getAnimations({ subtree: true }).filter((n) => !(n instanceof CSSTransition)).map((n) => Math.round(n.currentTime ?? 0)), a);
/** Finger: von Punkt zu Punkt in Schritten, vorher = Warten vor dem Losziehen */
async function zieh(G, von, nach, { ms = 160, vorher = 0, halten = 0, n = 8 } = {}) {
  let zeit = Date.now() / 1000;                                                  // eigene Zeitstempel, sonst hinge das Tempo von der Last des Rechners ab
  const t = (type, p) => G.cdp.send('Input.dispatchTouchEvent', { type, timestamp: zeit, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await t('touchStart', von); if (vorher) { await pause(G, vorher); zeit += vorher / 1000; }
  for (let i = 1; i <= n; i++) { zeit += ms / n / 1000; await t('touchMove', [von[0] + (nach[0] - von[0]) * i / n, von[1] + (nach[1] - von[1]) * i / n]); await pause(G, ms / n); }
  if (halten) { await pause(G, halten); zeit += halten / 1000; } await t('touchEnd');
}
const offen = (G, id = 'blatt') => G.p.evaluate((x) => document.querySelector('#' + x).open, id);
const kopf = (G, id = 'blatt') => G.p.evaluate((x) => { const r = document.querySelector('#' + x).shadowRoot.querySelector('[part="header"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 10, r.height]; }, id);

// ------------------------------------------------------------------ Ohne Browser
if (!nur) {
  const alle = Object.values(REGUNGEN).flat();
  pruefe('vier Symbole', Object.keys(REGUNGEN).join() === 'start,kalender,vergleich,ich');
  pruefe('höchstens 0,7 s', alle.every(([, , d, v]) => d + v <= 700));
  pruefe('nur transform und opacity', alle.every(([, b]) => b.every((k) => Object.keys(k).every((x) => ['transform', 'opacity', 'offset'].includes(x)))));
  pruefe('Anfang und Ende gleich', alle.every(([, b]) => { const [p, q] = [b[0], b[b.length - 1]]; return p.transform === q.transform && p.opacity === q.opacity; }));
  pruefe('Griff: weit gezogen schließt, kurz nicht', schliesst(170, 0, 700) && !schliesst(100, 0, 700) && schliesst(70, 0, 200));
  pruefe('Griff: kurzer Schwung schließt, Zurückschieben nicht', schliesst(40, 0.9, 700) && !schliesst(300, -0.5, 700) && !schliesst(15, 2, 700));
  pruefe('Griff: angehalten ist kein Schwung', zugTempo([[0, 0], [50, 90]], 400) === 0 && zugTempo([[0, 0], [50, 50]], 60) === 1);
  const handy = (ua, vibrate, lager = {}) => { const rufe = [], n = { userAgent: ua }; if (vibrate) n.vibrate = (x) => rufe.push(x); return { rufe, g: gefuehl({ navigator: n, localStorage: { getItem: (k) => lager[k] ?? null, setItem: (k, v) => { lager[k] = v; }, removeItem: (k) => { delete lager[k]; } } }) }; };
  const A = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Mobile Safari/537.36', lager = {}, a = handy(A, true, lager);
  a.g.tipp(8); a.g.setze(false); a.g.tipp(8); pruefe('Vibration: an, abschaltbar', a.g.kann && a.rufe.join() === '8'); pruefe('Vibration: bleibt aus', !handy(A, true, lager).g.an);
  for (const [n, ua, v] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', false], ['Mac', 'Mozilla/5.0 (Macintosh) Chrome/161', true], ['Tablet', 'Mozilla/5.0 (Linux; Android 16; Tab)', true]]) { const h = handy(ua, v); h.g.tipp(8); pruefe('Vibration fehlt: ' + n, !h.g.kann && !h.rufe.length); }
}

// ------------------------------------------------------------------ 1 Symbole
for (const mac of [false, true]) F[`Symbole: ${mac ? 'Mac' : 'Handy'}`] = async (ok) => {
  const G = await auf({ mac }); await G.los(); await G.da(); await G.frisch(); await pause(G, 400);
  for (const a of ['kalender', 'vergleich', 'ich', 'start']) {
    await G.reiter(a); ok(a + ': Seite sofort da', await G.p.evaluate((x) => window.__hase.Z.ansicht === x && !document.querySelector('#ansicht-' + x).hidden, a));
    ok(a + ' bewegt sich', (await regt(G, a)).length === (a === 'vergleich' ? 1 : 2)); await pause(G, 900); ok(a + ' ruht danach', !(await regt(G, a)).length);
  }
  await G.reiter('kalender'); await pause(G, 350); await G.p.evaluate(() => { const b = document.querySelector('#reiter [data-ansicht="kalender"]'); window.__n = []; b.addEventListener('click', () => { window.__n = b.getAnimations({ subtree: true }).filter((x) => !(x instanceof CSSTransition)).map((x) => x.currentTime ?? 0); }); });
  await G.reiter('kalender'); const neu = await G.p.evaluate(() => window.__n); ok('schnelles Tippen: beginnt neu, nicht doppelt', neu.length === 2 && neu.every((t) => t < 60), neu.join());
  await pause(G, 900); await G.p.focus('#reiter [data-ansicht="vergleich"]'); await G.p.keyboard.press('Enter'); ok('Tastatur: wechselt ohne Bewegung', (await G.p.evaluate(() => window.__hase.Z.ansicht)) === 'vergleich' && !(await regt(G, 'vergleich')).length);
  return G;
};
F['Symbole: Weniger Bewegung'] = async (ok) => {
  const G = await auf({ ruhig: true }); await G.los(); await G.da(); for (const a of ['kalender', 'ich', 'start']) { await G.reiter(a); ok(a + ' steht still', !(await regt(G, a)).length); } return G;
};
F['Symbole: beim Wischen erst nach dem Einrasten'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('kalender'); await pause(G, 900);
  await G.p.evaluate(() => { window.__log = []; const b = document.querySelector('#reiter [data-ansicht="vergleich"]'); (function schau() { const w = document.body.classList.contains('wischt'), r = b.getAnimations({ subtree: true }).some((x) => !(x instanceof CSSTransition)); window.__log.push([w, r]); requestAnimationFrame(schau); })(); });
  await zieh(G, [320, 500], [60, 505]); await pause(G, 1000); const l = await G.p.evaluate(() => window.__log);
  ok('gewischt', (await G.p.evaluate(() => window.__hase.Z.ansicht)) === 'vergleich' && l.some(([w]) => w)); ok('währenddessen ruhig', !l.some(([w, r]) => w && r)); ok('danach bewegt', l.some(([w, r]) => !w && r)); return G;
};

// ------------------------------------------------------------------ 2 Scrollstand
for (const mac of [false, true]) F[`Scrollstand: ${mac ? 'Mac' : 'Handy'}`] = async (ok) => {
  const G = await auf({ mac, DB: gruppe(12) }); await G.los(); await G.da(); await G.frisch();
  await G.reiter('kalender'); await rolle(G, 'kalender', 300); await G.reiter('vergleich'); ok('neuer Reiter oben', (await y(G, 'vergleich')) === 0); await rolle(G, 'vergleich', 210);
  await G.reiter('kalender'); ok('Kalender wie verlassen', (await y(G, 'kalender')) === 300, await y(G, 'kalender')); await G.reiter('vergleich'); ok('Vergleich auch', (await y(G, 'vergleich')) === 210, await y(G, 'vergleich'));
  await G.reiter('vergleich'); await pause(G, 900); ok('noch einmal tippen: oben', (await y(G, 'vergleich')) === 0);
  await G.reiter('sorten'); await rolle(G, 'sorten', 300); await G.p.evaluate(() => document.querySelector('#ansicht-sorten [data-geh="statistik"]').click()); ok('Statistik oben', (await y(G, 'statistik')) === 0); await rolle(G, 'statistik', 150); await G.p.evaluate(() => document.querySelector('#ansicht-statistik .zurueck').click()); ok('aus der Statistik zurück zur Liste', (await y(G, 'sorten')) === 300);
  await G.reiter('kalender'); await G.reiter('sorten'); ok('Sorten über den Dachboden wie verlassen', (await y(G, 'sorten')) === 300);
  await G.reiter('vergleich'); await rolle(G, 'vergleich', 200); await G.reiter('vergleich'); await pause(G, 60); await G.reiter('kalender'); await G.reiter('vergleich'); ok('unterwegs nach oben verlassen: bleibt oben', (await y(G, 'vergleich')) === 0);
  await rolle(G, 'vergleich', 200); await G.reiter('start'); await G.p.evaluate(() => { const o = Date.now; Date.now = () => o() + 11 * 60000; }); await G.reiter('vergleich'); ok('nach 11 Minuten oben', (await y(G, 'vergleich')) === 0);
  await rolle(G, 'vergleich', 200); const weg = (min) => G.p.evaluate((m) => { const v = (h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }; v(true); const o = Date.now; Date.now = () => o() + m * 60000; v(false); }, min);
  await weg(2); ok('kurz weg: bleibt', (await y(G, 'vergleich')) === 200); await weg(12); ok('lange weg: oben', (await y(G, 'vergleich')) === 0); return G;
};
F['Scrollstand: Wischen, neuer Tag'] = async (ok) => {
  const G = await auf({ DB: gruppe(12) }); await G.los(); await G.da(); await G.frisch(); await G.reiter('vergleich'); await rolle(G, 'vergleich', 210); await G.reiter('kalender'); await rolle(G, 'kalender', 300); await pause(G, 900);
  await zieh(G, [320, 500], [60, 505]); await pause(G, 600); ok('hin', (await y(G, 'vergleich')) === 210, await y(G, 'vergleich')); await zieh(G, [60, 500], [320, 505]); await pause(G, 600); ok('und zurück', (await y(G, 'kalender')) === 300, await y(G, 'kalender'));
  await G.p.evaluate(() => { const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + 86400000); } }; }); await G.reiter('vergleich'); ok('neuer Tag: oben', (await y(G, 'vergleich')) === 0); return G;
};

// ------------------------------------------------------------------ 3 Erinnerung
const tippe = (G, tag) => G.p.evaluate((t) => { location.hash = '#tag=' + t; }, tag);
F['Erinnerung: heute rauchfrei mit einem Tipp'] = async (ok) => {
  const G = await auf(); await G.p.goto('about:blank'); await G.p.goto('https://app.test/#tag=' + iso(0), { waitUntil: 'commit' }); await G.da(); await G.p.waitForSelector('[data-nach="frei"]'); await G.frisch(); await pause(G, 500);
  ok('Titel nennt heute', (await G.p.evaluate(() => document.querySelector('#blatt').label)).startsWith('Heute, ')); ok('nichts von selbst eingetragen', G.DB.wert(LUCAS, iso(0)) === null); ok('Adresse wieder sauber', await G.p.evaluate(() => !location.hash));
  await G.p.click('[data-nach="frei"]'); await pause(G, 800); ok('gespeichert', G.DB.wert(LUCAS, iso(0)) === 0); ok('Blatt zu', !(await offen(G))); ok('Rückgängig da', await G.p.isVisible('#meldung-knopf')); await G.p.click('#meldung-knopf'); await pause(G, 500); ok('zurückgenommen', G.DB.wert(LUCAS, iso(0)) === null);
  await tippe(G, iso(0)); await pause(G, 600); await G.p.keyboard.press('Escape'); await pause(G, 600); ok('nur geschlossen: nichts eingetragen', G.DB.wert(LUCAS, iso(0)) === null); return G;
};
F['Erinnerung: nach Mitternacht zählt der Tag der Mitteilung'] = async (ok) => {
  const DB = datenbank(), G = await auf({ DB }); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten');
  await G.p.evaluate((t) => { navigator.serviceWorker ? navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { tag: t } })) : (location.hash = '#tag=' + t); }, iso(1)); await G.p.waitForSelector('[data-nach="plus"]'); await pause(G, 450);
  ok('Titel nennt gestern', (await G.p.evaluate(() => document.querySelector('#blatt').label)).startsWith('Gestern, ')); await G.p.click('[data-nach="plus"]'); await G.p.click('[data-nach="plus"]'); await G.p.click('[data-nach="minus"]'); ok('Zähler', (await text(G, '[data-nach="zahl"]')) === '2× eintragen'); ok('Zählen speichert nicht', DB.wert(LUCAS, iso(1)) === null);
  await G.p.click('[data-nach="zahl"]'); await pause(G, 700); ok('gestern gespeichert, heute nicht', DB.wert(LUCAS, iso(1)) === 2 && DB.wert(LUCAS, iso(0)) === null); ok('Reiter bleibt', (await G.p.evaluate(() => window.__hase.Z.ansicht)) === 'sorten');
  await tippe(G, iso(1)); await pause(G, 500); ok('schon eingetragen: nur der Stand', /2×\s*schon eingetragen/.test(await text(G, '#blatt-inhalt')) && !(await G.p.$('[data-nach="frei"]'))); return G;
};
F['Erinnerung: anderes Gerät war schneller'] = async (ok) => {
  const G = await auf(); G.DB.setz(LUCAS, iso(0), 3); G.netz = { ms: 1200, kbs: 1e5 }; await G.p.goto('about:blank'); await G.p.goto('https://app.test/#tag=' + iso(0), { waitUntil: 'commit' }); await G.da(); await G.p.waitForSelector('#blatt-inhalt [data-nach]');
  ok('erst die Frage', !!(await G.p.$('[data-nach="frei"]'))); await G.frisch(); await pause(G, 600); ok('dann nur der Stand', /3×\s*schon eingetragen/.test(await text(G, '#blatt-inhalt')) && !(await G.p.$('[data-nach="frei"]'))); ok('nichts überschrieben', G.DB.wert(LUCAS, iso(0)) === 3); return G;
};
F['Erinnerung: offenes Formular, kaputte Adressen'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); await G.p.click('#sorte-neu'); await G.p.fill('#hase-form [name="name"]', 'Halb'); await tippe(G, iso(0)); await pause(G, 500);
  ok('Formular bleibt offen', (await G.p.inputValue('#hase-form [name="name"]')) === 'Halb'); await G.p.keyboard.press('Escape'); await pause(G, 1000); ok('danach kommt die Frage', await offen(G) && !!(await G.p.$('[data-nach="frei"]')));
  await G.p.keyboard.press('Escape'); await pause(G, 700); for (const t of ['2026-13-40', 'quatsch', '<b>', '2026-02-30']) await tippe(G, t); await pause(G, 400); ok('Unsinn öffnet nichts', !(await offen(G)));
  await tippe(G, iso(-3)); await pause(G, 500); ok('Zukunft wird heute', (await G.p.evaluate(() => document.querySelector('#blatt').label)).startsWith('Heute, ')); return G;
};
F['Erinnerung: ohne Netz'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.offline(true); await tippe(G, iso(0)); await pause(G, 500); await G.p.click('[data-nach="frei"]'); await pause(G, 600); ok('wartet auf dem Gerät', (await G.wert()) === '0' && G.DB.wert(LUCAS, iso(0)) === null);
  await G.offline(false); await pause(G, 1500); ok('kommt an', G.DB.wert(LUCAS, iso(0)) === 0); return G;
};

// ------------------------------------------------------------------ 4 Griff
F['Griff: schließen, zurückfedern, Entwurf bleibt'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); const neu = async () => { await G.p.click('#sorte-neu'); await pause(G, 500); };
  await neu(); await G.p.fill('#hase-form [name="name"]', 'Angefangen'); let [x, t] = await kopf(G);
  await zieh(G, [x, t], [x, t + 60], { ms: 300, halten: 150 }); await pause(G, 350); ok('kurz gezogen: bleibt offen', await offen(G) && Math.abs((await kopf(G))[1] - t) < 1);
  await zieh(G, [x, t], [x + 120, t + 20]); await pause(G, 300); ok('schräg: bleibt', await offen(G)); await zieh(G, [x, t], [x, t - 100]); await pause(G, 300); ok('nach oben: bleibt', await offen(G) && Math.abs((await kopf(G))[1] - t) < 1);
  await zieh(G, [x, t], [x, t + 260]); await pause(G, 600); ok('weit gezogen: zu', !(await offen(G))); await neu(); ok('Entwurf noch da', (await G.p.inputValue('#hase-form [name="name"]')) === 'Angefangen'); ok('liegt wieder richtig', await G.p.evaluate(() => { const e = document.querySelector('#blatt').shadowRoot.querySelector('[part="dialog"]'); return !e.style.transform && Math.abs(e.getBoundingClientRect().bottom - innerHeight) < 1; }));
  [x, t] = await kopf(G); await zieh(G, [x, t], [x, t + 110], { ms: 40, n: 3 }); await pause(G, 600); ok('kurzer Schwung: zu', !(await offen(G)), JSON.stringify([x, t, await kopf(G)])); return G;
};
F['Griff: Scrollen und Textauswahl bleiben'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); await G.p.click('#filter-auf'); await pause(G, 500); const [x, t, h] = await kopf(G, 'filterfeld');
  await zieh(G, [x, t + h + 60], [x, t + h + 330]); await pause(G, 500); ok('im Inhalt gezogen: bleibt offen', await offen(G, 'filterfeld')); await zieh(G, [60, t + h / 2 + 8], [60, t + 280], { vorher: 600 }); await pause(G, 500); ok('langes Drücken auf den Titel: bleibt offen', await offen(G, 'filterfeld'));
  await zieh(G, [60, t + h / 2 + 8], [60, t + 300]); await pause(G, 500); ok('am Titel gezogen: zu', !(await offen(G, 'filterfeld'))); return G;
};

// ------------------------------------------------------------------ 5 Vibration
F['Vibration: Android'] = async (ok) => {
  const G = await auf({ kontext: { userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/161 Mobile Safari/537.36' } }); await G.p.addInitScript(() => { window.__v = []; navigator.vibrate = (n) => window.__v.push(n); }); await G.los(); await G.da(); await G.frisch(); const v = () => G.p.evaluate(() => window.__v.splice(0).join());
  await G.auf(); ok('Fenster', (await v()) === '8'); await G.p.click('[data-ed="plus"]'); ok('+1', (await v()) === '12'); await G.p.click('[data-ed="minus"]'); ok('−1', (await v()) === '12'); await G.blattZu(); await G.reiter('kalender'); ok('Reiter', (await v()) === '8'); await G.reiter('kalender'); ok('derselbe Reiter: nichts', (await v()) === '');
  await pause(G, 900); await zieh(G, [60, 300], [320, 305]); await pause(G, 600); ok('Wisch', (await v()) === '8'); await G.reiter('ich'); await v(); await G.p.click('#mehr > summary'); await v(); await G.p.click('#opt-vibration'); await G.reiter('start'); await G.plus(); ok('abgeschaltet', (await v()) === '');
  await G.los(); await G.da(); await G.reiter('kalender'); ok('bleibt aus', (await v()) === ''); return G;
};
F['Vibration: Schalter fehlt ohne Motor'] = async (ok) => { const G = await auf(); await G.los(); await G.da(); await G.reiter('ich'); ok('kein Schalter', !(await G.p.isVisible('#gefuehl'))); return G; };

// ------------------------------------------------------------------ 6 Durchgang
F['Durchgang: Tastatur und VoiceOver'] = async (ok) => {
  const G = await auf({ mac: true, karte: true }); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); await G.p.click('#sorte-neu'); await pause(G, 450);
  ok('Formular: jedes Feld hat einen Namen', await G.p.evaluate(() => [...document.querySelectorAll('#hase-form :is(input, textarea)')].every((e) => e.labels.length === 1))); await G.p.keyboard.press('Escape'); await pause(G, 500);
  await G.reiter('vergleich'); await G.p.focus('#vgl-n [data-n="90"]'); await G.p.keyboard.press('Enter'); ok('Zeitraum: Fokus bleibt, Zustand gesagt', await G.p.evaluate(() => document.activeElement.dataset.n === '90' && document.activeElement.getAttribute('aria-pressed') === 'true'));
  await G.reiter('kalender'); await G.p.click('#offene-los'); await pause(G, 450); await G.p.focus('[data-nach="plus"]'); await G.p.keyboard.press('Enter'); await G.p.keyboard.press('Enter'); ok('Nachtragen: +1 zweimal mit der Tastatur', (await text(G, '[data-nach="zahl"]')) === '3× eintragen'); await G.p.keyboard.press('Escape'); await pause(G, 500);
  await G.reiter('karte'); await G.p.waitForFunction(() => window.__karte?.map, null, { timeout: 15000 }); await pause(G, 1500); await G.p.focus('#filter [data-k="essen"]'); await G.p.keyboard.press('Enter'); ok('Kartenfilter: Eingabetaste wählt, Fokus bleibt', await G.p.evaluate(() => document.activeElement.dataset.k === 'essen' && document.activeElement.getAttribute('aria-pressed') === 'true'), await G.p.evaluate(() => document.activeElement.outerHTML.slice(0, 120)));
  await G.p.click('[data-reiter="orte"]'); await G.p.focus('#orte-liste [data-id]'); await G.p.keyboard.press(' '); await pause(G, 300); ok('Ort: Leertaste öffnet', await G.p.isVisible('#feld-ort')); return G;
};
F['Durchgang: Blätter mit Weniger Bewegung'] = async (ok) => {
  const G = await auf({ ruhig: true }); await G.los(); await G.da(); await G.reiter('sorten'); await G.p.click('#sorte-neu'); await pause(G, 120); ok('steht sofort', await G.p.evaluate(() => !document.querySelector('#blatt').shadowRoot.querySelector('[part="dialog"]').getAnimations().length));
  const [x, t] = await kopf(G); await zieh(G, [x, t], [x, t + 260]); await pause(G, 150); ok('Ziehen schließt sofort', !(await offen(G))); return G;
};

const faelle = Object.entries(F).filter(([n]) => n.includes(nur)); let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < faelle.length) {
    const [n, f] = faelle[i++]; let G;
    const ok = (was, b, x = '') => pruefe(`${n} | ${was}`, b, x);
    try { G = await f(ok); ok('keine Fehler im Browser', !G.fehler.length, G.fehler.join()); } catch (e) { ok('läuft durch', false, e.stack.split('\n').slice(0, 7).join('\n')); }
    if (G) await G.zu().catch(() => {});
  }
}));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
