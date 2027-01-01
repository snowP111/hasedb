/* Purrpose – der Kater, die Leitfigur. Überall dieselbe Zeichnung aus welt/figur.js. Wann er welche Haltung hat, rechnet haltung in logik.js aus.
 * Ein gemeinsamer Takt lässt alle paar Sekunden etwas leben (blinzeln, Schwanz). Dazwischen und im Hintergrund ruht alles. */
import { katerSvg, kater, einmal, ZUBEHOER } from './welt/figur.js?v=35';
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMEN = { zylinder: 'Zylinder', muetze: 'Mütze', krone: 'Krone', brille: 'Brille', schal: 'Schal', fliege: 'Fliege' };
const EIGEN_KEY = 'hasezaehler.snoop';   // heißt seit v22 so, nie umbenennen: Sonst wäre das Zubehör auf dem Gerät weg
const eigenesZubehoer = () => { try { return localStorage.getItem(EIGEN_KEY) || ''; } catch (e) { return ''; } };
const merkeZubehoer = (k) => { try { localStorage.setItem(EIGEN_KEY, k || ''); } catch (e) { /* egal */ } };

/** Neue Figur als Element. fell = anderes Fell für eine andere Person */
function erzeuge({ haltung = 'fit', zeug = '', fell } = {}) {
  const el = document.createElement('div'); el.className = 'kater-figur'; el.fell = fell; el.dataset.h = haltung; el.dataset.z = zeug || ''; male(el); return el;
}
const male = (el) => { el.innerHTML = einmal(katerSvg(el.dataset.h, { zeug: el.dataset.z, fell: el.fell })); };
const setze = (el, k, v) => { if (el && el.dataset[k] !== v) { el.dataset[k] = v; male(el); } };
const haltung = (el, h) => setze(el, 'h', h || 'fit'), zubehoer = (el, z) => setze(el, 'z', z || '');

const HOPP = { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' };
/** Ein kleiner Sprung: kurz ducken, hoch, weich landen */
function hopp(el) {
  const g = el && (el.matches('svg') ? el : el.querySelector('svg.kater-bild')); if (!g || ruhig()) return;
  g.style.transformOrigin = '50% 100%';
  g.animate([{ transform: 'none' }, { transform: 'scale(1.05, .93)', offset: 0.18 }, { transform: 'translateY(-14px) scale(.98, 1.03)', offset: 0.5 }, { transform: 'scale(1.03, .96)', offset: 0.82 }, { transform: 'none' }], HOPP);
}

const sichtbar = (s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; });
const REGUNG = {
  blinzeln: () => sichtbar('.kater-bild .auge').forEach((a, i) => a.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)', offset: 0.45 }, { transform: 'scaleY(1)' }], { duration: 190, delay: (i >> 1) * 90, easing: 'ease-in-out' })),
  schwanz: () => sichtbar('.kater-bild .wedel:not(.eilig)').forEach((a, i) => a.animate([{ transform: 'none' }, { transform: 'rotate(4deg)', offset: 0.35 }, { transform: 'rotate(-3deg)', offset: 0.7 }, { transform: 'none' }], { duration: 1500, delay: i * 130, easing: 'ease-in-out' })),
};
(function takt() { setTimeout(() => { if (!document.hidden && !ruhig()) REGUNG[Math.random() < 0.62 ? 'blinzeln' : 'schwanz'](); takt(); }, 2200 + Math.random() * 2600); })();

/** Meilenstein: Lichter fallen vom Himmel, der Kater hüpft dreimal. */
function feiern(el, bereich) {
  if (ruhig()) return; [0, 600, 1200].forEach((t) => setTimeout(() => hopp(el), t));
  const r = bereich.getBoundingClientRect(), ebene = document.createElement('div'); ebene.className = 'konfetti'; Object.assign(ebene.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.appendChild(ebene);
  for (let i = 0; i < 20; i++) { const q = document.createElement('i'), g = 7 + Math.round(Math.random() * 6); Object.assign(q.style, { width: g + 'px', height: g * 1.4 + 'px', left: Math.random() * 100 + '%', background: ['#ffdf8a', '#86d98f', '#ff8f6b', '#fff4dc'][i % 4] }); ebene.appendChild(q);
    q.animate([{ transform: 'translateY(-30px)', opacity: 1 }, { transform: `translateY(${r.height * (0.5 + Math.random() * 0.4)}px)`, opacity: 0 }], { duration: 1200 + Math.random() * 700, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }); }
  setTimeout(() => ebene.remove(), 2600);
}

// Ladebildschirm: steht schon im HTML, hier bekommt der Kater nur noch sein Zubehör
const lade = document.getElementById('lade'); let zu = false;
if (lade && eigenesZubehoer()) { const k = lade.querySelector('#lade-kater'); if (k) k.innerHTML = kater('wartet', { zeug: eigenesZubehoer() }).replaceAll('§', 'lk'); }
function ladeEnde() {
  if (zu || !lade) return; zu = true;
  if (ruhig()) { lade.remove(); return; } lade.classList.add('weg'); setTimeout(() => lade.remove(), 180);
}
window.Kater = { erzeuge, haltung, zubehoer, hopp, feiern, ladeEnde, eigenesZubehoer, merkeZubehoer, ZUBEHOER: Object.fromEntries(Object.keys(ZUBEHOER).map((k) => [k, { name: NAMEN[k] }])) };
export default window.Kater;
