/* Purrpose – Boris, die Leitfigur. Überall dieselbe Zeichnung aus welt/figur.js. Haltung und Aussehen rechnen haltung und aussehen in logik.js aus.
 * Bewegung: Ein einziger Takt für alle Kater der Seite spielt immer nur eine Regung, dazwischen ist Pause. Er läuft nur, wenn ein Kater wirklich zu sehen ist.
 * Im Hintergrund, außerhalb des Bildes und bei „Weniger Bewegung“ läuft nichts, auch kein Zeitgeber. Bewegt werden nur transform und opacity. */
import { katerSvg, kater, einmal, ZUBEHOER, DAZU, beschreibe, woher } from './welt/figur.js?v=37';
const wenig = matchMedia('(prefers-reduced-motion: reduce)'), ruhig = () => wenig.matches, NS = 'http://www.w3.org/2000/svg';
const NAMEN = { zylinder: 'Zylinder', muetze: 'Mütze', krone: 'Krone', brille: 'Brille', schal: 'Schal', fliege: 'Fliege' };
const EIGEN_KEY = 'hasezaehler.snoop';   // heißt seit v22 so, nie umbenennen: Sonst wäre das Zubehör auf dem Gerät weg
const eigenesZubehoer = () => { try { return localStorage.getItem(EIGEN_KEY) || ''; } catch (e) { return ''; } };
const merkeZubehoer = (k) => { try { localStorage.setItem(EIGEN_KEY, k || ''); } catch (e) { /* egal */ } };

// ------------------------------------------------------------------ Figuren
const zuSehen = new Set(), blick = new IntersectionObserver((e) => {
  for (const x of e) { const el = x.target; el.classList.toggle('fern', !x.isIntersecting); if (x.isIntersecting) zuSehen.add(el); else { zuSehen.delete(el); if (aktiv && aktiv.el === el) beende(); fertig(el); } }
  plane();
});
const bildVon = (el) => el.querySelector('svg.kater-bild'), daten = (el) => ({ zeug: el.dataset.z, fell: el.fell, look: el.dataset.look, stufe: +el.dataset.stufe, augen: +el.dataset.augen });
/** Neue Figur als Element. fell = anderes Fell für eine andere Person, aussehen = aus logik.js, draussen = unter freiem Himmel (dann gibt es Sternschnuppen) */
function erzeuge({ haltung = 'fit', zeug = '', fell, aussehen = {}, draussen = false } = {}) {
  const el = document.createElement('div'); el.className = 'kater-figur'; el.fell = fell; el.draussen = draussen;
  Object.assign(el.dataset, { h: haltung, z: zeug || '', look: aussehen.look || '', stufe: aussehen.stufe || 0, augen: aussehen.augen || 0 });
  el.innerHTML = einmal(katerSvg(haltung, daten(el))); blick.observe(el); return el;
}
/** Haltung, Zubehör und Aussehen auf einmal setzen. Was sich nicht ändert, bleibt stehen. Ist er zu sehen, fließt der Wechsel */
function zeige(el, { haltung, zeug, aussehen }) {
  if (!el) return; const neu = {}, alt = el.dataset.h;
  if (haltung !== undefined) neu.h = haltung || 'fit'; if (zeug !== undefined) neu.z = zeug || '';
  if (aussehen) Object.assign(neu, { look: aussehen.look || '', stufe: String(aussehen.stufe || 0), augen: String(aussehen.augen || 0) });
  if (!Object.keys(neu).some((k) => el.dataset[k] !== neu[k])) return;
  Object.assign(el.dataset, neu); verwandle(el, (alt === 'schlaf') !== (el.dataset.h === 'schlaf'));
}
const haltung = (el, h) => zeige(el, { haltung: h || 'fit' }), zubehoer = (el, z) => zeige(el, { zeug: z || '' });

// ------------------------------------------------------------------ Übergänge: Was es vorher und nachher gibt, verformt sich. Neues blendet ein, Altes aus
const ALLE = new Set();   // alles, was gerade läuft, damit es auf einen Schlag ruhen kann
function bewege(el, kf, o) { const a = el.animate(kf, o); ALLE.add(a); const weg = () => ALLE.delete(a); a.finished.then(weg, weg); return a; }
const RAUS = 'cubic-bezier(.23,1,.32,1)', FLIESST = ['d', 'transform', 'cx', 'cy', 'rx', 'ry', 'opacity', 'stop-color', 'fill', 'stroke'], ZAHL = /(#[0-9a-f]{6}|-?(?:\d+\.?\d*|\.\d+))/gi, DAUER = 380;
const merk = (el) => Object.fromEntries(FLIESST.map((k) => [k, el.getAttribute(k)]));
const farbe = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
/** Liefert f(t) von a nach b, wenn beide gleich gebaut sind, sonst null */
function zwischen(a, b) {
  if (!a || !b || a === b || /url/.test(a + b)) return null;
  const x = a.split(ZAHL), y = b.split(ZAHL); if (x.length !== y.length || x.some((t, i) => !(i % 2) && t.trim() !== y[i].trim())) return null;
  return (t) => y.map((v, i) => { if (!(i % 2)) return v; if (v[0] !== '#') return String(Math.round((+x[i] + (v - x[i]) * t) * 100) / 100); const p = farbe(x[i]), q = farbe(v); return '#' + p.map((c, j) => Math.round(c + (q[j] - c) * t).toString(16).padStart(2, '0')).join(''); }).join('');
}
const TEILE = ['wedel', 'zuege', 'ohr-l', 'ohr-r', 'atem', 'figur'];
function verwandle(el, liegtAnders) {
  const svg = bildVon(el), neu = einmal(kater(el.dataset.h, daten(el)));
  const tausch = () => { svg.setAttribute('class', 'kater-bild h-' + el.dataset.h); svg.innerHTML = neu; };
  // Wo die Teile gerade stehen, falls mitten in einer Regung gewechselt wird
  const lage = zuSehen.has(el) && !ruhig() && !document.hidden ? TEILE.map((k) => { const t = svg.querySelector('.' + k); return [k, t && t.getAnimations().length ? getComputedStyle(t).transform : 'none']; }).filter((x) => x[1] !== 'none') : null;
  if (aktiv && aktiv.el === el) beende(); fertig(el, false);
  if (!lage) { tausch(); return; }
  const vorher = new Map([...svg.querySelectorAll('[data-m]')].map((e) => [e.dataset.m, e])), werte = new Map([...vorher].map(([k, e]) => [k, merk(e)])), gruppe = (e) => e.parentNode.closest('[data-c]')?.dataset.c, alteAugen = svg.querySelector('.augen')?.dataset.augen;
  const altes = document.createElementNS(NS, 'g'); altes.append(...svg.childNodes); tausch();
  const weg = [], wechsel = [];
  const U = el.uebergang = { raf: 0, weg, ende: () => { cancelAnimationFrame(U.raf); for (const [e, k, , z] of wechsel) e.setAttribute(k, z); for (const e of weg) e.remove(); el.uebergang = null; } };
  const aus = (e, ms) => { weg.push(e); bewege(e, [{}, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); };
  if (liegtAnders) {   // hinlegen und aufstehen: zusammenrollen, dabei überblenden
    svg.prepend(altes); weg.push(altes); altes.style.transformOrigin = '100px 232px';
    const legt = el.dataset.h === 'schlaf', f = svg.querySelector(':scope > .figur'), o = { duration: DAUER + 80, easing: EIN_AUS, fill: 'forwards' }; f.style.transformOrigin = '100px 232px';
    bewege(altes, legt ? [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.1, .66)', opacity: 1, offset: 0.46 }, { transform: 'scale(1.12, .58)', opacity: 0, offset: 0.6 }, { transform: 'scale(1.12, .58)', opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.97, 1.08)', opacity: 1, offset: 0.36 }, { transform: 'scale(.95, 1.1)', opacity: 0, offset: 0.48 }, { transform: 'none', opacity: 0 }], o);
    bewege(f, legt ? [{ transform: 'scale(.95, 1.16)', opacity: 0 }, { transform: 'scale(.95, 1.16)', opacity: 0, offset: 0.34 }, { transform: 'scale(.98, 1.08)', opacity: 1, offset: 0.5 }, { transform: 'none', opacity: 1 }] : [{ transform: 'scale(1.1, .58)', opacity: 0 }, { transform: 'scale(1.09, .62)', opacity: 0, offset: 0.16 }, { transform: 'scale(1.06, .74)', opacity: 1, offset: 0.36 }, { transform: 'none', opacity: 1 }], { ...o, fill: 'none' });
  } else {
    const da = new Set();
    for (const e of svg.querySelectorAll('[data-m]')) {
      const k = e.dataset.m, w = werte.get(k); da.add(k);
      if (w) { for (const n of FLIESST) { const z = e.getAttribute(n), f = zwischen(w[n], z); if (f) { wechsel.push([e, n, f, z]); e.setAttribute(n, f(0)); } } continue; }
      if (k.startsWith('arm')) wachse(e); else bewege(e, [{ opacity: 0 }, {}], { duration: 260, easing: 'ease-out' });
    }
    for (const [k, e] of vorher) { if (da.has(k) || e.parentNode.closest('[data-m^="zeug"]')) continue; const g = gruppe(e), ziel = svg.querySelector(`[data-c="${g}"]`); if (!ziel) continue; const art = e.getAttribute('data-m'); e.removeAttribute('data-m'); if (k.startsWith('arm')) { ziel.append(e); weg.push(e); wachse(e, true); } else { ziel.append(e); aus(e, art.startsWith('mund') ? 120 : 220); } }
    // Andere Augen kommen mit einem Lidschlag
    if (svg.querySelector('.augen')?.dataset.augen !== alteAugen) for (const e of svg.querySelectorAll('.blick')) bewege(e, [{ transform: 'scaleY(.1)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    const t0 = performance.now(); if (wechsel.length) (function bild(t) { const x = Math.min(1, Math.max(0, (t - t0) / DAUER)), y = 1 - (1 - x) ** 3; for (const [e, k, f, z] of wechsel) e.setAttribute(k, x < 1 ? f(y) : z); if (x < 1) U.raf = requestAnimationFrame(bild); })(t0);
  }
  for (const [k, m] of lage) { const t = svg.querySelector('.' + k); if (t && !(liegtAnders && k === 'figur')) bewege(t, [{ transform: m }, { transform: 'none' }], { duration: 200, easing: 'ease-out' }); }
  setTimeout(() => { if (el.uebergang === U) U.ende(); }, DAUER + 140); plane();
}
/** Übergang sofort zu Ende. ganz = false: stehen lassen, wo er ist, weil gleich der nächste beginnt */
function fertig(el, ganz = true) { const U = el.uebergang; if (!U) return; if (ganz) U.ende(); else { cancelAnimationFrame(U.raf); for (const e of U.weg) e.remove(); el.uebergang = null; } }
/** Ein Arm wächst aus dem Körper heraus oder zieht sich zurück */
function wachse(e, zurueck = false) {
  e.setAttribute('pathLength', 1); e.style.strokeDasharray = '1 2'; const fertig = () => { if (!zurueck) { e.removeAttribute('pathLength'); e.style.strokeDasharray = ''; } };
  const auf = [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.15 }, { strokeDashoffset: 0, opacity: 1 }], ab = [{ strokeDashoffset: 0, opacity: 1 }, { opacity: 1, offset: 0.85 }, { strokeDashoffset: 1, opacity: 0 }];
  bewege(e, zurueck ? ab : auf, { duration: 260, easing: 'ease-in-out', fill: zurueck ? 'forwards' : 'none' }).finished.then(fertig, fertig);
}

// ------------------------------------------------------------------ Regungen
// Jede liefert eine Liste [Auswahl oder Element, Schritte, Dauer, weitere Angaben]. S = Hilfen für die eine Figur
const EIN_AUS = 'ease-in-out', dreh = (...g) => g.map((x) => ({ transform: `rotate(${x}deg)` })), schieb = (...p) => p.map(([x, y, o]) => ({ transform: `translate(${x}px, ${y}px)`, ...(o === undefined ? {} : { offset: o }) }));
const wisch = (auf) => [{ opacity: 1 }, { opacity: auf, offset: 0.12 }, { opacity: auf, offset: 0.86 }, { opacity: 1 }];
const REGUNG = {
  blinzeln: () => [['.auge', [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)', offset: 0.45 }, { transform: 'scaleY(1)' }], 190]],
  schwanz: () => [['.wedel', [{ transform: 'none' }, { transform: 'rotate(4deg)', offset: 0.35 }, { transform: 'rotate(-3deg)', offset: 0.7 }, { transform: 'none' }], 1500]],
  ohr: () => { const l = Math.random() < 0.5; return [[l ? '.ohr-l' : '.ohr-r', dreh(0, l ? -11 : 12, 0, l ? -7 : 8, 0), 460]]; },
  umsehen: () => { const r = Math.random() < 0.5 ? 1 : -1; return [['.pupille', schieb([0, 0], [-3.4 * r, 0, 0.14], [-3.4 * r, 0, 0.42], [3.4 * r, -0.5, 0.58], [3.4 * r, -0.5, 0.86], [0, 0]), 2700], ['.zuege', schieb([0, 0], [-3 * r, 0, 0.16], [-3 * r, 0, 0.42], [3 * r, 0, 0.6], [3 * r, 0, 0.86], [0, 0]), 2700]]; },
  strecken: () => [['.figur', [{ transform: 'none' }, { transform: 'scale(1.05, .91)', offset: 0.24 }, { transform: 'scale(.96, 1.07)', offset: 0.52 }, { transform: 'scale(.96, 1.07)', offset: 0.68 }, { transform: 'none' }], 1700], ['.auge', [{ transform: 'none' }, { transform: 'scaleY(.12)', offset: 0.4 }, { transform: 'scaleY(.12)', offset: 0.72 }, { transform: 'none' }], 1700]],
  gaehnen: (S) => { const m = S.dazu('.zuege', `<g>${DAZU.gaehnt}</g>`, '.mund'), z = S.dazu('.zuege', `<g>${DAZU.zu}</g>`, '.mund'); m.style.transformOrigin = '100px 103px';
    return [[m, [{ transform: 'scale(.5, .1)', opacity: 0 }, { transform: 'scale(.8, .5)', opacity: 1, offset: 0.16 }, { transform: 'none', opacity: 1, offset: 0.36 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'scale(.5, .1)', opacity: 0 }], 2100], ['.mund', wisch(0), 2100], ['.augen', wisch(0), 2100], [z, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], 2100], ['.zuege', schieb([0, 0], [0, -3, 0.36], [0, -3, 0.7], [0, 0]), 2100]]; },
  putzen: (S) => { const g = S.dazu('.figur', DAZU.arm('M132 196C150 180 142 146 119 117', S.el.fell)), ms = 2700; g.style.transformOrigin = '132px 196px';
    return [...S.arm(g, ms), ['.pf-r', wisch(0), ms], [g, [...dreh(0), { transform: 'rotate(0deg)', offset: 0.14 }, { transform: 'rotate(-6deg)', offset: 0.27 }, { transform: 'rotate(3deg)', offset: 0.4 }, { transform: 'rotate(-6deg)', offset: 0.53 }, { transform: 'rotate(3deg)', offset: 0.66 }, { transform: 'rotate(-4deg)', offset: 0.78 }, ...dreh(0)], ms], ['.zuege', [...dreh(0), { transform: 'rotate(4deg)', offset: 0.16 }, { transform: 'rotate(4deg)', offset: 0.84 }, ...dreh(0)], ms], ['.auge', [{ transform: 'none' }, { transform: 'scaleY(.14)', offset: 0.16 }, { transform: 'scaleY(.14)', offset: 0.82 }, { transform: 'none' }], ms]]; },
  licht: (S) => { const ms = 2900, l = S.dazu('.figur', DAZU.licht), g = S.dazu('.figur', DAZU.arm('M66 196C48 192 32 180 26 162', S.el.fell)); g.style.transformOrigin = '66px 196px';
    return [[l, [{ transform: 'translate(-34px, -96px)', opacity: 0 }, { transform: 'translate(-22px, -60px)', opacity: 1, offset: 0.12 }, { transform: 'translate(0, 0)', opacity: 1, offset: 0.34 }, { transform: 'translate(0, 0)', opacity: 1, offset: 0.5 }, { transform: 'translate(-10px, -34px)', opacity: 1, offset: 0.62 }, { transform: 'translate(-2px, -6px)', opacity: 1, offset: 0.76 }, { transform: 'translate(-30px, -120px)', opacity: 0 }], ms],
      ...S.arm(g, ms, 0.38), ['.pf-l', [{ opacity: 1 }, { opacity: 1, offset: 0.36 }, { opacity: 0, offset: 0.44 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], ms], [g, [...dreh(0), { transform: 'rotate(0deg)', offset: 0.48 }, { transform: 'rotate(9deg)', offset: 0.56 }, { transform: 'rotate(0deg)', offset: 0.66 }, { transform: 'rotate(9deg)', offset: 0.78 }, ...dreh(0)], ms],
      ['.pupille', schieb([0, 0], [-3.4, -3, 0.12], [-3.4, 2.4, 0.34], [-3.4, 2.4, 0.5], [-3.4, -0.5, 0.62], [-3.4, 2, 0.76], [-3.2, -3, 0.92], [0, 0]), ms], ['.zuege', schieb([0, 0], [-3, -1, 0.14], [-4, 2, 0.34], [-4, 2, 0.8], [0, 0]), ms]]; },
  stern: (S) => { const g = S.dazu('.figur', DAZU.stern, null, true), ms = 2000;
    return [[g, [{ transform: 'translate(-70px, -62px) rotate(8deg)', opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.4 }, { transform: 'translate(262px, -16px) rotate(8deg)', opacity: 0, offset: 0.52 }, { transform: 'translate(262px, -16px) rotate(8deg)', opacity: 0 }], ms], ['.pupille', schieb([0, 0], [-3.4, -3, 0.1], [0, -4, 0.28], [3.4, -2.6, 0.48], [3.4, -2.6, 0.84], [0, 0]), ms], ['.zuege', schieb([0, 0], [-3, -2, 0.1], [3.4, -2, 0.5], [3.4, -2, 0.84], [0, 0]), ms]]; },
  atmen: () => [['.atem', [{ transform: 'none' }, { transform: 'scale(1.014, 1.04)', offset: 0.45 }, { transform: 'none' }], 3800, { iterations: 2 }], ['.liegt', schieb([0, 0], [0, -1.6, 0.45], [0, 0]), 3800, { iterations: 2 }]],
  // Antworten auf einen Tipp, reihum
  hopp: () => [['.figur', [{ transform: 'none' }, { transform: 'scale(1.05, .93)', offset: 0.18 }, { transform: 'translateY(-20px) scale(.98, 1.03)', offset: 0.5 }, { transform: 'scale(1.03, .96)', offset: 0.82 }, { transform: 'none' }], 440, { easing: RAUS }]],
  ohren: () => [['.ohr-l', dreh(0, -12, 2, -9, 0), 620], ['.ohr-r', dreh(0, 13, -2, 9, 0), 620], ['.figur', [{ transform: 'none' }, { transform: 'scale(1.02, .97)', offset: 0.3 }, { transform: 'scale(.99, 1.02)', offset: 0.6 }, { transform: 'none' }], 620]],
  schief: () => [['.figur', [...dreh(0), { transform: 'rotate(-5deg)', offset: 0.22 }, { transform: 'rotate(-5deg)', offset: 0.7 }, ...dreh(0)], 1100], ['.zuege', [...dreh(0), { transform: 'rotate(-6deg)', offset: 0.24 }, { transform: 'rotate(-6deg)', offset: 0.7 }, ...dreh(0)], 1100]],
  zwinkern: (S) => [[S.alle('.blick')[1], [{ transform: 'none' }, { transform: 'scaleY(.1)', offset: 0.2 }, { transform: 'scaleY(.1)', offset: 0.62 }, { transform: 'none' }], 620], ['.wedel', dreh(0, 7, -5, 4, 0), 900]],
  // … und im Schlaf: Er wird nicht wach
  spalt: (S) => { const z = S.alle('.blick')[1], a = S.dazu('.liegt', DAZU.spalt), ms = 1500; return [[z, wisch(0), ms], [a, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], ms]]; },
  seufzen: () => [['.atem', [{ transform: 'none' }, { transform: 'scale(1.03, 1.08)', offset: 0.4 }, { transform: 'none' }], 1700], ['.liegt', schieb([0, 0], [0, -3, 0.4], [0, 0]), 1700]],
};
/** Was er von selbst tut, mit Gewicht. Nie zweimal dasselbe Große nacheinander */
const VON_SELBST = { fit: { blinzeln: 6, schwanz: 3, ohr: 2, umsehen: 2, putzen: 1.2, strecken: 0.8, licht: 0.8, stern: 0.8 }, muede: { blinzeln: 5, gaehnen: 2.4, schwanz: 2, ohr: 1.5, strecken: 1.2, umsehen: 1, putzen: 0.6, stern: 0.6 }, fragt: { blinzeln: 6, schwanz: 3, ohr: 2, umsehen: 2, stern: 0.6 }, feiert: { blinzeln: 2, schwanz: 4, ohr: 2, ohren: 1 }, schlaf: { atmen: 12, ohr: 1, schwanz: 0.6 }, 'augen-zu': { ohr: 1, schwanz: 2 } };
const ANTWORT = { wach: ['hopp', 'ohren', 'schief', 'zwinkern'], schlaf: ['ohren', 'spalt', 'seufzen', 'schwanz'] };

let aktiv = null, uhr = 0, zuletzt = '';
/** Läuft gerade eine Regung, ist sie sofort vorbei. sanft = die Teile gleiten zurück, statt zu springen */
function beende(sanft = false) {
  const A = aktiv; if (!A) return false; aktiv = null;
  const lage = sanft ? [...new Set(A.laeuft.map((a) => a.effect.target))].filter((e) => !A.dazu.includes(e) && e.isConnected).map((e) => { const c = getComputedStyle(e); return [e, { transform: c.transform, opacity: c.opacity }]; }) : [];
  const reste = sanft ? A.laeuft.map((a) => a.effect.target).filter((e) => A.dazu.some((d) => d.contains(e))).map((e) => { const c = getComputedStyle(e); return [e, { transform: c.transform, opacity: c.opacity, strokeDashoffset: c.strokeDashoffset }]; }) : [];
  for (const a of A.laeuft) a.cancel(); for (const [e, v] of reste) Object.assign(e.style, v);
  for (const e of A.dazu) if (sanft) bewege(e, [{}, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' }).finished.then(() => e.remove(), () => e.remove()); else e.remove();
  for (const [e, v] of lage) bewege(e, [v, {}], { duration: 110, easing: 'ease-out' });
  return true;
}
function spiele(el, name, warte = 0) {
  const svg = bildVon(el), dazu = [], alle = (s) => [...svg.querySelectorAll(s)];
  const S = { el, alle,
    dazu: (wo, html, nach, unten) => { const t = document.createElementNS(NS, 'svg'); t.innerHTML = html; const e = t.firstElementChild, z = svg.querySelector(wo), n = nach && z.querySelector(nach); e.style.opacity = 0; if (n) n.after(e); else if (unten) z.prepend(e); else z.append(e); dazu.push(e); return e; },
    arm: (g, ms, ab = 0) => { g.style.opacity = ''; return [...g.querySelectorAll('path')].map((p) => { p.setAttribute('pathLength', 1); p.style.strokeDasharray = '1 2'; p.style.opacity = 0; return [p, [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 1, opacity: 0, offset: ab }, { opacity: 1, offset: ab + 0.02 }, { strokeDashoffset: 0, opacity: 1, offset: ab + 0.12 }, { strokeDashoffset: 0, opacity: 1, offset: 0.88 }, { strokeDashoffset: 1, opacity: 0 }], ms]; }); } };
  const A = aktiv = { el, name, dazu, laeuft: [] };
  for (const [wen, schritte, ms, o] of REGUNG[name](S)) for (const e of typeof wen === 'string' ? alle(wen) : [wen].filter(Boolean)) { if (wen === '.figur') e.style.transformOrigin = '100px 232px'; A.laeuft.push(bewege(e, schritte, { duration: ms, delay: warte, easing: EIN_AUS, ...o })); }
  Promise.allSettled(A.laeuft.map((a) => a.finished)).then(() => { if (aktiv !== A) return; for (const e of dazu) e.remove(); aktiv = null; plane(el.dataset.h === 'schlaf' ? 700 : 0); });
  return A;
}
const darf = () => !document.hidden && !ruhig();
/** Der Takt: nach einer Pause die nächste Regung. Ist kein Kater zu sehen, gibt es auch keinen Takt */
function plane(pause = 0) {
  clearTimeout(uhr); uhr = 0; if (aktiv || !darf() || !zuSehen.size) return;
  uhr = setTimeout(takt, pause || 1600 + Math.random() * 3000);
}
function takt() {
  uhr = 0; if (aktiv || !darf()) return;
  const da = [...zuSehen].filter((e) => e.isConnected && !e.uebergang), wer = da[Math.floor(Math.random() * da.length)];
  if (!wer || da.some((e) => e.dataset.h === 'wartet')) { plane(); return; }   // solange einer wartet und wedelt, halten die anderen still
  const w = Object.entries(VON_SELBST[wer.dataset.h] || VON_SELBST.fit).filter(([k]) => (k !== 'stern' || wer.draussen) && (k !== zuletzt || k === 'blinzeln' || k === 'atmen'));
  let z = Math.random() * w.reduce((a, [, g]) => a + g, 0); const name = (w.find(([, g]) => (z -= g) < 0) || w[0])[0]; zuletzt = name; spiele(wer, name);
}
/** Angetippt: Er antwortet, reihum auf verschiedene Art */
function antworte(el) {
  if (!el || !darf()) return; const r = ANTWORT[el.dataset.h === 'schlaf' ? 'schlaf' : 'wach'], i = el.tipps = ((el.tipps ?? -1) + 1) % r.length;
  clearTimeout(uhr); spiele(el, r[i], beende(true) ? 110 : 0);
}
/** Ein kleiner Sprung: kurz ducken, hoch, weich landen. Auch für Bilder, die keine Figur sind */
function hopp(el) {
  const g = el && (el.matches('svg') ? el : el.querySelector('svg.kater-bild')); if (!g || ruhig() || document.hidden) return;
  if (aktiv && aktiv.el.contains(g)) beende(true); g.style.transformOrigin = '50% 100%';
  bewege(g, [{ transform: 'none' }, { transform: 'scale(1.05, .93)', offset: 0.18 }, { transform: 'translateY(-14px) scale(.98, 1.03)', offset: 0.5 }, { transform: 'scale(1.03, .96)', offset: 0.82 }, { transform: 'none' }], { duration: 420, easing: RAUS }); plane();
}
/** Seite verdeckt oder „Weniger Bewegung“ eingeschaltet: alles steht sofort, nichts läuft weiter */
function ruhe() {
  document.documentElement.classList.toggle('verdeckt', document.hidden);
  if (darf()) { plane(); return; } clearTimeout(uhr); uhr = 0; beende(); for (const el of zuSehen) fertig(el); for (const a of [...ALLE]) a.cancel();
}
document.addEventListener('visibilitychange', ruhe); wenig.addEventListener('change', ruhe);

/** Meilenstein: Lichter fallen vom Himmel, der Kater hüpft dreimal. */
function feiern(el, bereich) {
  if (ruhig() || document.hidden) return; [0, 600, 1200].forEach((t) => setTimeout(() => hopp(el), t));
  const r = bereich.getBoundingClientRect(), ebene = document.createElement('div'); ebene.className = 'konfetti'; Object.assign(ebene.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); document.body.appendChild(ebene);
  for (let i = 0; i < 20; i++) { const q = document.createElement('i'), g = 7 + Math.round(Math.random() * 6); Object.assign(q.style, { width: g + 'px', height: g * 1.4 + 'px', left: Math.random() * 100 + '%', background: ['#ffdf8a', '#86d98f', '#ff8f6b', '#fff4dc'][i % 4] }); ebene.appendChild(q);
    bewege(q, [{ transform: 'translateY(-30px)', opacity: 1 }, { transform: `translateY(${r.height * (0.5 + Math.random() * 0.4)}px)`, opacity: 0 }], { duration: 1200 + Math.random() * 700, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }); }
  setTimeout(() => ebene.remove(), 2600);
}

// Ladebildschirm: steht schon im HTML, hier bekommt der Kater nur noch sein Zubehör
const lade = document.getElementById('lade'); let zu = false;
if (lade && eigenesZubehoer()) { const k = lade.querySelector('#lade-kater'); if (k) k.innerHTML = kater('wartet', { zeug: eigenesZubehoer() }).replaceAll('§', 'lk'); }
function ladeEnde() {
  if (zu || !lade) return; zu = true;
  if (ruhig()) { lade.remove(); return; } lade.classList.add('weg'); setTimeout(() => lade.remove(), 180);
}
window.Kater = { erzeuge, zeige, haltung, zubehoer, antworte, spiele, beschreibe, woher, hopp, feiern, ladeEnde, eigenesZubehoer, merkeZubehoer, ZUBEHOER: Object.fromEntries(Object.keys(ZUBEHOER).map((k) => [k, { name: NAMEN[k] }])) };
export default window.Kater;
