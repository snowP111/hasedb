// Misst Wartezeiten im echten Browser (Aufbau: tests/browser.mjs).  Aufruf: … node tests/tempo.mjs [Ordner einer anderen Fassung]
import { geraet, datenbank, NETZ, LUCAS } from './browser.mjs';
const wurzel = process.argv[2], zeilen = {};
const uhr = async (f) => { const t = performance.now(); await f(); return Math.round(performance.now() - t); };
const mitte = (z) => z.sort((a, b) => a - b)[z.length >> 1];
const WERTE = {
  'Öffnen mit gemerktem Stand': async (G) => uhr(async () => { await G.los(); await G.da(); }),
  'Öffnen, Anmeldung abgelaufen': async (G) => { await G.p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1000; localStorage.setItem(k, JSON.stringify(s)); }, G.sitzungKey); return uhr(async () => { await G.los(); await G.da(); }); },
  'Review speichern': async (G) => {
    await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); await G.p.click('[data-hase="1"]'); await G.p.waitForTimeout(500); await G.p.click('[data-aktion="review"]'); await G.p.fill('.review.ich textarea', 'neu');
    return uhr(async () => { await G.p.click('[data-aktion="review-speichern"]'); await G.p.waitForFunction(() => document.querySelector('.review.ich .review-text'), null, { polling: 'raf', timeout: 60000 }); });
  },
  'Abmelden': async (G) => { await G.los(); await G.da(); await G.frisch(); await G.reiter('einstellungen'); return uhr(async () => { const weg = G.p.waitForEvent('request', { predicate: (r) => r.isNavigationRequest(), timeout: 60000 }); await G.p.click('#abmelden'); await weg; }); },
  'Erste Karte': async (G) => { await G.los(); await G.da(); await G.frisch(); await G.p.waitForTimeout(G.netz.ms > 1000 ? 9000 : 4000);
    return uhr(async () => { await G.reiter('karte'); await G.p.waitForFunction(() => window.__karte && window.__karte.map.getSource('openmaptiles') && window.__karte.map.loaded(), null, { timeout: 60000 }); }); },
};
await Promise.all(Object.entries(WERTE).flatMap(([n, f]) => Object.entries(NETZ).map(async ([art, netz]) => {
  const t = [];
  for (let i = 0; i < (art === 'schnell' ? 3 : 1); i++) { const G = await geraet(datenbank(), { netz, wurzel, karte: n === 'Erste Karte' }); try { await G.vorher(LUCAS); t.push(await f(G)); } catch (e) { console.log(n, art, e.message.split('\n')[0], G.fehler); } finally { await G.zu(); } }
  (zeilen[n] ||= {})[art] = mitte(t);
})));
console.log('| Wert | schnelles Netz | langsames Netz |\n|---|---|---|'); for (const n of Object.keys(WERTE)) console.log(`| ${n} | ${zeilen[n].schnell} ms | ${zeilen[n].langsam} ms |`);
process.exit(0);
