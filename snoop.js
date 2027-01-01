/* HaseBau – Snoop, die Leitfigur. Überall dieselbe Zeichnung aus welt/formen.js (Kopf, Ohren, Augen, Nase aus dem Icon).
 * Haltungen: offen · frei · geraucht · feiert · schlaf (keine Verbindung) · augen-zu (Passwort) · graebt und uhr (es dauert, siehe warten.js).
 * Ein gemeinsamer Takt lässt alle paar Sekunden etwas leben (blinzeln, Ohr, Gras). Dazwischen und im Hintergrund ruht alles. */
import * as F from './welt/formen.js?v=33';
document.body.insertAdjacentHTML('afterbegin', F.VERLAEUFE);
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMEN = { zylinder: 'Zylinder', muetze: 'Mütze', krone: 'Krone', brille: 'Brille', schal: 'Schal', fliege: 'Fliege' };
const EIGEN_KEY = 'hasezaehler.snoop';
const eigenesZubehoer = () => { try { return localStorage.getItem(EIGEN_KEY) || ''; } catch (e) { return ''; } };
const merkeZubehoer = (k) => { try { localStorage.setItem(EIGEN_KEY, k || ''); } catch (e) { /* egal */ } };

/** Neue Figur als Element. fremd = jemand anderes (keine rote Nase). */
function erzeuge({ haltung = 'offen', zeug = '', fremd = false } = {}) {
  const el = document.createElement('div'); el.className = 'snoop-figur' + (fremd ? ' fremd' : ''); el.dataset.h = haltung; el.dataset.z = zeug || ''; male(el); return el;
}
const male = (el) => { el.innerHTML = F.snoopSvg(el.dataset.h, el.dataset.z); };
const setze = (el, k, v) => { if (el && el.dataset[k] !== v) { el.dataset[k] = v; male(el); } };
const haltung = (el, h) => setze(el, 'h', h || 'offen'), zubehoer = (el, z) => setze(el, 'z', z || '');

const HOPP = { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' };
/** Hüpfen – für eine Figur oder für Snoop in der Welt. */
function hopp(el) { const g = el && (el.matches('.snoop-figur') ? el.firstElementChild : el.querySelector('g.snoop')); if (g && !ruhig()) g.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.45 }, { transform: 'translateY(0)' }], HOPP); }
const schnuppern = (el, an) => el.classList.toggle('schnuppert', !!an);

const sichtbar = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility ? e.checkVisibility() : e.getClientRects().length);
const REGUNG = {
  blinzeln: () => sichtbar('.snoop:not(.h-schlaf):not(.h-augen-zu) .sn-augen').forEach((a, i) => a.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)', offset: 0.45 }, { transform: 'scaleY(1)' }], { duration: 190, delay: i * 90, easing: 'ease-in-out' })),
  ohr: () => sichtbar('.snoop .sn-ohr').filter((_, i) => i % 2).forEach((o, i) => o.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(9deg)', offset: 0.4 }, { transform: 'rotate(0)' }], { duration: 420, delay: i * 120, easing: 'ease-in-out' })),
  gras: () => sichtbar('#welt .gras').forEach((g, i) => g.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(7deg)', offset: 0.35 }, { transform: 'rotate(-3deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: 2200, delay: (i * 37) % 600, easing: 'ease-in-out' })),
};
(function takt() { setTimeout(() => { if (!document.hidden && !ruhig()) { const w = Math.random(); REGUNG[w < 0.55 ? 'blinzeln' : w < 0.7 ? 'ohr' : 'gras'](); } takt(); }, 2200 + Math.random() * 2600); })();

/** Meilenstein: weiche Punkte fallen, Snoop hüpft dreimal. */
function feiern(el, bereich) {
  if (ruhig()) return; [0, 600, 1200].forEach((t) => setTimeout(() => hopp(el), t));
  const r = bereich.getBoundingClientRect(), ebene = document.createElement('div'); ebene.className = 'konfetti'; Object.assign(ebene.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.appendChild(ebene);
  for (let i = 0; i < 20; i++) { const q = document.createElement('i'), g = 8 + Math.round(Math.random() * 8); Object.assign(q.style, { width: g + 'px', height: g + 'px', left: Math.random() * 100 + '%', background: ['#fdf6ea', '#dbb199', '#a9cde0'][i % 3] }); ebene.appendChild(q);
    q.animate([{ transform: 'translateY(-30px)', opacity: 1 }, { transform: `translateY(${r.height * (0.5 + Math.random() * 0.4)}px)`, opacity: 0 }], { duration: 1200 + Math.random() * 700, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }); }
  setTimeout(() => ebene.remove(), 2600);
}

// Ladebildschirm: steht schon im HTML, hier bekommt Snoop nur noch sein Zubehör
const lade = document.getElementById('lade'); let zu = false;
if (lade && eigenesZubehoer()) { lade.style.setProperty('--ab', Math.round(1000 - performance.now()) + 'ms'); lade.querySelector('.lade-snoop').innerHTML = F.ladeSvg(eigenesZubehoer()); }
function ladeEnde() {
  if (zu || !lade) return; zu = true;
  if (ruhig()) { lade.remove(); return; } lade.classList.add('weg'); setTimeout(() => lade.remove(), 180);
}
window.Snoop = { erzeuge, haltung, zubehoer, hopp, schnuppern, feiern, ladeEnde, eigenesZubehoer, merkeZubehoer, ZUBEHOER: Object.fromEntries(Object.keys(F.ZUBEHOER).map((k) => [k, { name: NAMEN[k] }])) };
export default window.Snoop;
