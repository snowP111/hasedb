/* HaseBau – legt die Szene in die Seite und bewegt sie: Ziehen verschiebt die Ebenen gegeneinander, alles andere läuft in CSS. */
import { masse, plan } from './plan.js';
import { baueSzene } from './szene.js';
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEMPO = { 'e-himmel': 0.9, 'e-innen': 0.42, 'e-moebel': 0.26, 'e-licht': 0.26, 'e-erde': 0, 'e-wiese': 0, 'e-gras': 0, 'e-vorn': -0.18 };
export class Welt {
  constructor(el) { this.el = el; this.x = 0; }
  zeige(tage, optionen = {}) {
    const b = this.el.clientWidth, h = this.el.clientHeight; this.m = masse(b, h, optionen.oben); this.p = plan(tage, this.m); this.f = b / this.m.B;
    const s = baueSzene(this.p, optionen); this.el.innerHTML = s.html; this.punkte = s.punkte.map((q) => ({ x: q.x * this.f, y: q.y * this.f }));
    this.kopf = s.kopf && { x: s.kopf.x * this.f, y: s.kopf.y * this.f }; this.ebenen = [...this.el.children].map((e) => [e, TEMPO[[...e.classList].find((c) => c.startsWith('e-'))] || 0]); this.schiebe(this.x); return this;
  }
  schiebe(x) { this.x = x; for (const [e, t] of this.ebenen) if (t) e.style.transform = x ? `translate3d(${(x * t).toFixed(2)}px,0,0)` : ''; }
  /** Ziehen: höchstens 16 px Versatz, federt beim Loslassen zurück. */
  ziehen(flaeche) {
    let x0 = null, b0 = 0, v = 0, zieht = false;
    flaeche.addEventListener('pointerdown', (e) => { x0 = e.clientX; b0 = this.x; zieht = false; });
    flaeche.addEventListener('pointermove', (e) => { if (x0 === null) return; if (!zieht) { if (Math.abs(e.clientX - x0) < 6) return; zieht = true; v = 0; this.feder = false; flaeche.setPointerCapture?.(e.pointerId); } this.schiebe(16 * Math.tanh((b0 + (e.clientX - x0) * 0.16) / 16)); });
    flaeche.addEventListener('click', (e) => { if (zieht) { e.stopPropagation(); zieht = false; } }, true);
    const los = () => { if (x0 === null) return; x0 = null; if (!zieht) return; if (ruhig()) { this.schiebe(0); return; } let vor = performance.now(); this.feder = true;
      const bild = (t) => { if (!this.feder) return; const n = Math.min(16, Math.max(1, Math.ceil((t - vor) / 16))), dt = Math.min(0.016, Math.max(0, t - vor) / 1000 / n); vor = t; let x = this.x; for (let i = 0; i < n; i++) { v += (-120 * x - 16 * v) * dt; x += v * dt; } if (Math.abs(x) < 0.05 && Math.abs(v) < 0.5) { x = 0; this.feder = false; } this.schiebe(x); if (this.feder) requestAnimationFrame(bild); }; requestAnimationFrame(bild); };
    flaeche.addEventListener('pointerup', los); flaeche.addEventListener('pointercancel', los);
  }
  /** Snoop hüpft: antippen, neuer Eintrag. */
  hopp() { const s = this.el.querySelector('g.snoop'); if (s && !ruhig()) s.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-14px)', offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }); }
  /** Alle paar Sekunden eine kleine Regung (blinzeln, Ohr, Windstoß). Dazwischen und im Hintergrund ruht alles. */
  leben() {
    const alle = (s) => [...this.el.querySelectorAll(s)], regung = () => {
      if (!document.hidden && !ruhig()) { const w = Math.random();
        if (w < 0.5) alle('.augen').forEach((a) => a.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)', offset: 0.45 }, { transform: 'scaleY(1)' }], { duration: 190, easing: 'ease-in-out' }));
        else if (w < 0.65) alle('.ohr').slice(-1).forEach((o) => o.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(9deg)', offset: 0.4 }, { transform: 'rotate(0)' }], { duration: 420, easing: 'ease-in-out' }));
        else alle('.gras').forEach((g, i) => g.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(7deg)', offset: 0.35 }, { transform: 'rotate(-3deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: 2200, delay: (i * 37) % 600, easing: 'ease-in-out' }));
      }
      this.uhr = setTimeout(regung, 2200 + Math.random() * 2600); };
    clearTimeout(this.uhr); this.uhr = setTimeout(regung, 1500);
  }
}
