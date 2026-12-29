// Tests für das Wischen (wischen.js: Rechnung ohne Oberfläche) und das Aufräumen alter Caches (sw.js).  Aufruf: node tests/wischen.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { achse, fingerWeg, fingerTempo, gummi, ungummi, wischZiel, naechster, federn, radSchritt, radWisch } from '../wischen.js';
let gut = 0, schlecht = 0;
const ok = (n, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, x); } };
const nah = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const START = 0, SORTEN = 1, SMOKE = 2, PROFIL = 4, B = 390;
/** Ein ganzer Wisch: Finger legt dx Pixel in ms Millisekunden zurück. Liefert den Reiter, auf dem er endet. */
const wisch = (von, dx, ms) => { const spur = Array.from({ length: 11 }, (_, i) => [ms * i / 10, 200 + dx * i / 10]); return naechster(von, fingerWeg(dx, B), fingerTempo(spur, ms, B), PROFIL); };

// Richtung
ok('Finger nach links → nächster Reiter', wisch(SORTEN, -200, 300) === SMOKE);
ok('Finger nach rechts → voriger Reiter', wisch(SORTEN, 200, 300) === START);
ok('Weg nach links ist positiv, Tempo auch', fingerWeg(-100, B) > 0 && fingerTempo([[0, 200], [50, 100]], 50, B) > 0);
ok('höchstens ein Reiter je Wisch', wisch(SORTEN, -2000, 60) === SMOKE && wisch(SMOKE, 2000, 60) === SORTEN);
// Kurz, schnell, unentschlossen
ok('zu kurzer Wisch bleibt', wisch(SORTEN, -60, 400) === SORTEN && wisch(SORTEN, 60, 400) === SORTEN);
ok('kurzer schneller Wisch genügt', wisch(SORTEN, -60, 60) === SMOKE && wisch(SORTEN, 60, 60) === START);
ok('winziger Ruck zählt nicht', wisch(SORTEN, -12, 5) === SORTEN);
ok('weit gezogen, dann zurückgeschnellt: bleibt', wischZiel(0.45, -4) === 0);
ok('vor dem Loslassen angehalten: kein Tempo', fingerTempo([[0, 300], [40, 200]], 400, B) === 0);
// Enden
ok('vor Start ist Schluss', wisch(START, 300, 100) === START);
ok('nach Profil ist Schluss', wisch(PROFIL, -300, 100) === PROFIL);
ok('Gummiband: nur 15 % über das Ende', nah(gummi(-1, PROFIL), -0.15) && nah(gummi(4.4, PROFIL), 4.06) && gummi(2.3, PROFIL) === 2.3);
ok('Gummiband umkehrbar', [-0.6, 0, 1.4, 4, 4.7].every((l) => nah(ungummi(gummi(l, PROFIL), PROFIL), l)));
// Richtung der Bewegung
ok('unter 8 px passiert nichts', achse(7, 0) === '' && achse(-7, 6) === '' && achse(0, 9) === '');
ok('ab 8 px waagerecht', achse(-8, 3) === 'waagerecht' && achse(8, 0) === 'waagerecht');
ok('eher senkrecht ab 10 px scrollt', achse(7, 10) === 'senkrecht' && achse(9, -14) === 'senkrecht');
ok('kein Ruck beim Losfahren', nah(fingerWeg(-8, B), 0) && fingerWeg(-9, B) < 0.01);
// Feder
ok('Feder startet, wo die Seite liegt', federn(0.4, 0, 0, 0) === 0.4);
for (const [von, tempo] of [[-0.7, 9], [0.4, -30], [-0.4, -5], [0.06, 0]]) {
  const w = Array.from({ length: 80 }, (_, i) => federn(von, 0, tempo, i / 60));
  ok(`Feder ${von}/${tempo}: ruhig ins Ziel, ohne Überschwingen`, w.every((x, i) => !i || (Math.abs(x) <= Math.abs(w[i - 1]) + 1e-12 && x * von >= 0)) && Math.abs(w[60]) < 0.001);
}
ok('Schwung macht schneller', Math.abs(federn(-0.6, 0, 8, 0.1)) < Math.abs(federn(-0.6, 0, 0, 0.1)));
// Trackpad
ok('Trackpad: Finger nach links → rechts daneben', radSchritt({ deltaX: 20 }) === 20 && radSchritt({ deltaX: -20, webkitDirectionInvertedFromDevice: false }) === 20);
ok('Trackpad: Zeilen zählen 16 px', radSchritt({ deltaX: 2, deltaMode: 1 }) === 32);
const lauf = (schritte) => { const r = radWisch(); return schritte.map((d, i) => r.dazu(d, i * 16)); };
const schwung = [4, 20, 50, 70, 60, 45, 30, 22, 15, 10, 7, 5, 3, 2, 1], e = lauf(schwung), los = e.filter((x) => x.art === 'los');
ok('Trackpad: genau einmal losgelassen, Nachrollen zählt nicht', los.length === 1 && e.slice(e.indexOf(los[0]) + 1).every((x) => x.art === 'nachlauf'));
ok('Trackpad: Schwung nach links wechselt nach rechts', naechster(SORTEN, los[0].weg, los[0].tempo, PROFIL) === SMOKE);
const z = lauf([...schwung, 5, 30, 60, 70, 50, 35, 20, 10]); ok('Trackpad: neuer Wisch im Nachrollen zählt', z.filter((x) => x.art === 'los').length === 2);
ok('Trackpad: kleiner Schubs bleibt', lauf([2, 5, 8, 6, 4, 2]).filter((x) => x.art === 'los').every((x) => naechster(SORTEN, x.weg, x.tempo, PROFIL) === SORTEN));

// Service Worker: beim Aktivieren verschwinden nur eigene alte Caches
const horcher = {}, da = new Set(['hasedb-v9', 'hasenbau-v22', 'hasebau-v1', 'hamsterrad-v5', 'recapp-3', 'workbox-precache']); let warten;
const self = { addEventListener: (n, f) => { horcher[n] = f; }, clients: { claim() {} }, skipWaiting() {} };
const caches = { keys: async () => [...da], delete: async (k) => da.delete(k), open: async (k) => { da.add(k); return { addAll: async () => {} }; } };
vm.runInNewContext(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, caches, URL, location: { origin: 'x' }, fetch });
for (const n of ['install', 'activate']) { horcher[n]({ waitUntil: (p) => { warten = p; } }); await warten; }
ok('fremde Caches bleiben stehen', ['hamsterrad-v5', 'recapp-3', 'workbox-precache'].every((k) => da.has(k)), [...da].join());
ok('eigene alte sind weg, der neue ist da', ![...da].some((k) => /^(hasedb-|hasenbau-|hasebau-v1$)/.test(k)) && [...da].some((k) => /^hasebau-v\d+$/.test(k)), [...da].join());

console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
