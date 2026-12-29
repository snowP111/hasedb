/* HaseBau – legt die Szene in die Seite, setzt die Trefferflächen (14 Tage, vier Räume) und bewegt die Ebenen beim Ziehen. */
import { masse, plan, treffer, ZIELE } from './plan.js?v=26';
import { baueSzene } from './szene.js?v=26';
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEMPO = { 'e-himmel': 0.9, 'e-innen': 0.42, 'e-moebel': 0.26, 'e-licht': 0.26, 'e-vorn': -0.18 };
export class Welt {
  constructor(el, tasten) { this.el = el; this.tasten = tasten; this.x = 0; this.schluessel = ''; this.ebenen = []; this.punkte = []; }
  /** Zeichnet nur neu, wenn sich etwas geändert hat. titel(i) = Name eines Tages; ohne tageAktiv gibt es nur die Räume. */
  zeige(tage, { oben = 0, titel = () => '', tageAktiv = true, zuhause = false, ...o } = {}) {
    const b = this.el.clientWidth, h = this.el.clientHeight; if (!b || !h) return false;
    const s = JSON.stringify([b, h, oben, o, tageAktiv, zuhause, tage.map((t, i) => [t.anzahl, t.lauf, titel(i)])]); if (s === this.schluessel) return false; this.schluessel = s;
    this.m = masse(b, h, oben); this.p = plan(tage, this.m); if (zuhause) this.p.wo = 'stube'; this.f = b / this.m.B;
    const z = baueSzene(this.p, o), f = this.f; this.el.innerHTML = z.html; this.kopf = z.kopf && { x: z.kopf.x * f, y: z.kopf.y * f };
    this.ebenen = [...this.el.children].map((e) => [e, TEMPO[[...e.classList].find((c) => c.startsWith('e-'))] || 0]); this.schiebe(this.x);
    const lage = (q) => `left:${((q.x - q.b / 2) * f).toFixed(1)}px;top:${((q.y - q.h / 2) * f).toFixed(1)}px;width:${(q.b * f).toFixed(1)}px;height:${(q.h * f).toFixed(1)}px`;
    this.punkte = this.p.orte.map((q) => { const t = treffer(q); return { x: t.x * f, y: t.y * f }; });
    const fokus = document.activeElement?.closest('#tasten') ? [...this.tasten.children].indexOf(document.activeElement) : -1;
    this.tasten.innerHTML = this.p.raeume.map((r) => `<button type="button" class="raum" data-raum="${r.n}" data-ansicht="${ZIELE[r.n].ansicht}" aria-label="${ZIELE[r.n].name}" style="${lage({ x: r.x, y: r.y, b: r.tb, h: r.th })}"></button>`).join('')
      + (tageAktiv ? this.p.orte.map((q) => `<button type="button" class="tag" data-tag-nr="${q.i}" aria-label="${titel(q.i)}" style="${lage(treffer(q))}"></button>`).join('') : '');
    if (fokus >= 0) this.tasten.children[fokus]?.focus({ preventScroll: true });
    return true;
  }
  schiebe(x) { this.x = x; for (const [e, t] of this.ebenen) if (t) e.style.transform = x ? `translate3d(${(x * t).toFixed(2)}px,0,0)` : ''; }
  /** Ein Raum gibt beim Drücken weich nach und wird heller. */
  druck(n, an) { this.el.querySelectorAll(`[data-raum="${n}"]`).forEach((e) => e.classList.toggle('gedrueckt', an)); }
  /** Lässt einen gedrückten Raum los (der Finger wischt). */
  los() { this.el.querySelectorAll('.gedrueckt').forEach((e) => e.classList.remove('gedrueckt')); }
  /** Ziehen mit der Maus: höchstens 16 px Versatz, federt beim Loslassen zurück. Der Finger drückt nur, er wischt zwischen den Reitern. */
  ziehen(flaeche) {
    let x0 = null, b0 = 0, v = 0, zieht = false, raum = null;
    const frei = () => { if (raum) this.druck(raum, false); raum = null; };
    flaeche.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; b0 = this.x; zieht = false; raum = e.target.closest?.('.raum')?.dataset.raum || null; if (raum) this.druck(raum, true); });
    flaeche.addEventListener('pointermove', (e) => { if (x0 === null) return; if (!zieht) { if (Math.abs(e.clientX - x0) < 8) return; frei(); if (e.pointerType === 'touch') { x0 = null; return; } zieht = true; v = 0; this.feder = false; flaeche.setPointerCapture?.(e.pointerId); } this.schiebe(16 * Math.tanh((b0 + (e.clientX - x0) * 0.16) / 16)); });
    flaeche.addEventListener('click', (e) => { if (zieht) { e.stopPropagation(); e.preventDefault(); zieht = false; } }, true);
    const los = () => { frei(); if (x0 === null) return; x0 = null; if (!zieht) return; if (ruhig()) { this.schiebe(0); return; } let vor = performance.now(); this.feder = true;
      const bild = (t) => { if (!this.feder) return; const n = Math.min(16, Math.max(1, Math.ceil((t - vor) / 16))), dt = Math.min(0.016, Math.max(0, t - vor) / 1000 / n); vor = t; let x = this.x; for (let i = 0; i < n; i++) { v += (-120 * x - 16 * v) * dt; x += v * dt; } if (Math.abs(x) < 0.05 && Math.abs(v) < 0.5) { x = 0; this.feder = false; } this.schiebe(x); if (this.feder) requestAnimationFrame(bild); }; requestAnimationFrame(bild); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) flaeche.addEventListener(n, los);
  }
}
