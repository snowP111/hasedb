/* Purrpose – Wischen zwischen den Reitern: nimmt Finger und Trackpad entgegen, rechnet mit wischen.js und sagt der App,
 * wo die Seiten gerade liegen. Gezeichnet wird höchstens einmal je Bild. */
import { achse, AB, fingerWeg, fingerTempo, gummi, ungummi, naechster, federn, radSchritt, radWisch } from './wischen.js?v=36';

export class Seiten {
  /** app: letzter (Nummer), reiter() = aktueller, darf(ziel, x) = '' | 'ja' | 'rand', beginn(), lege(lage), fertig(reiter), ruhig() */
  constructor(flaeche, app) {
    this.flaeche = flaeche; this.app = app; this.zustand = ''; this.r = 0; this.pos = 0; this.finger = null; this.wischEnde = -1000;   // nicht 0: Sonst gälte in den ersten 400 ms nach dem Laden jeder Tipp als Ende eines Wischs
    const o = { capture: true, passive: false };
    flaeche.addEventListener('touchstart', (e) => this.auf(e), { capture: true, passive: true });
    flaeche.addEventListener('touchmove', (e) => this.zieht(e), o);
    flaeche.addEventListener('touchend', (e) => this.ab(e, false), o);
    flaeche.addEventListener('touchcancel', (e) => this.ab(e, true), o);
    // Nach einem Wisch zählt kein Tipp auf das, was unter dem Finger lag
    flaeche.addEventListener('click', (e) => { if (performance.now() - this.wischEnde > 400) return; this.wischEnde = -1000; e.stopPropagation(); e.preventDefault(); }, true);
    this.rad = radWisch(); this.radArt = ''; this.sx = this.sy = 0;
    flaeche.addEventListener('wheel', (e) => this.rollt(e), o);
    addEventListener('resize', () => { if (!this.zustand) return; const r = this.r; this.weg(); this.r = r; this.app.fertig(r); });
  }
  /** Bewegt sich gerade etwas (Finger, Feder oder angehaltene Seite)? */
  get aktiv() { return !!this.zustand; }

  // ------------------------------------------------------------------ Lage und Feder
  beginne() {
    if (!this.zustand) { this.r = this.app.reiter(); this.pos = 0; }
    this.zustand = 'zieht'; this.p0 = ungummi(this.r + this.pos, this.app.letzter) - this.r; this.app.beginn();
  }
  schiebe(weg) { this.pos = gummi(this.r + Math.max(-1, Math.min(1, this.p0 + weg)), this.app.letzter) - this.r; this.bitte(); }
  loslassen(tempo) {
    const r = naechster(this.r, this.pos, tempo, this.app.letzter);
    this.pos += this.r - r; this.r = r;                                     // ab hier zählt der neue Reiter, die Seite liegt noch, wo sie ist
    if (this.app.ruhig()) { this.halt(); return; }
    this.feder(tempo);
  }
  feder(tempo) { this.zustand = 'federt'; this.von = this.pos; this.tempo = tempo; this.t0 = performance.now(); this.bitte(); }
  bitte() { if (!this.bild) this.bild = requestAnimationFrame(() => this.male()); }
  male() {
    this.bild = 0;
    if (this.zustand === 'federt') {
      this.pos = federn(this.von, 0, this.tempo, (performance.now() - this.t0) / 1000);
      if (Math.abs(this.pos) * this.flaeche.clientWidth < 0.5) { this.halt(); return; }
      this.bitte();
    }
    if (!this.app.ruhig()) this.app.lege(this.r + this.pos);
  }
  /** Sofort fertig: Die Seite liegt auf ihrem Reiter. */
  halt() { cancelAnimationFrame(this.bild); this.bild = 0; this.zustand = ''; this.pos = 0; this.app.fertig(this.r); }
  /** Alles vergessen, z. B. weil ein Tipp auf die Tab-Leiste dazwischenkam. */
  weg() {
    cancelAnimationFrame(this.bild); this.bild = 0; this.zustand = ''; this.pos = 0; this.finger = null;
    if (this.radZieht) { this.radZieht = false; this.radArt = 'senkrecht'; }   // der Rest dieser Bewegung zählt nicht mehr
  }

  // ------------------------------------------------------------------ Finger
  auf(e) {
    if (e.touches.length > 1) { if (this.finger) this.lass(0); return; }   // zweiter Finger: kein Wisch mehr
    this.wischEnde = -1000; this.finger = null;
    const t = e.changedTouches[0], art = this.app.darf(e.target, t.clientX); if (!art) return;
    this.finger = { id: t.identifier, x: t.clientX, y: t.clientY, ziel: e.target, rand: art === 'rand', stand: '', spur: [[e.timeStamp, t.clientX]] };
    // Unterwegs angefasst: Die Seite bleibt stehen, wo sie ist. Ist sie so gut wie da, zählt es als normaler Tipp, auf der Tab-Leiste immer.
    if (this.zustand === 'federt' && Math.abs(this.pos) > 0.02 && !e.target.closest('nav.reiter')) { this.zustand = 'haelt'; this.finger.haelt = true; }
  }
  zieht(e) {
    const f = this.finger, t = f && [...e.changedTouches].find((x) => x.identifier === f.id); if (!t || f.stand === 'senkrecht') return;
    if (!f.stand) {
      const dx = t.clientX - f.x, a = achse(dx, t.clientY - f.y);
      if (f.rand && a !== 'senkrecht') e.stopPropagation();                 // die Karte rührt sich erst, wenn es kein Wisch ist
      if (!a) return;
      if (a === 'senkrecht' || !e.cancelable) { f.stand = 'senkrecht'; if (f.haelt) this.feder(0); return; }
      f.stand = a; if (f.rand) f.ziel.dispatchEvent(new TouchEvent('touchcancel', { bubbles: true }));
      this.beginne(); this.b = this.flaeche.clientWidth;
    }
    if (e.cancelable) e.preventDefault(); if (f.rand) e.stopPropagation();
    f.spur.push([e.timeStamp, t.clientX]); if (f.spur.length > 24) f.spur.shift();
    this.schiebe(fingerWeg(t.clientX - f.x, this.b));
  }
  ab(e, abgebrochen) {
    const f = this.finger; if (!f || ![...e.changedTouches].some((x) => x.identifier === f.id)) return;
    if (f.stand === 'waagerecht' || (f.haelt && !f.stand)) { if (e.cancelable) e.preventDefault(); if (f.rand && f.stand) e.stopPropagation(); }
    this.lass(abgebrochen ? 0 : fingerTempo(f.spur, e.timeStamp, this.b));
  }
  lass(tempo) {
    const f = this.finger; this.finger = null;
    if (f.stand === 'waagerecht') { this.wischEnde = performance.now(); this.loslassen(tempo); } else if (f.haelt && !f.stand) { this.wischEnde = performance.now(); this.feder(0); }
  }

  // ------------------------------------------------------------------ Trackpad
  rollt(e) {
    if (e.ctrlKey || this.finger) return;                                   // ctrl = mit zwei Fingern zoomen
    clearTimeout(this.uhr); this.uhr = setTimeout(() => this.pause(), 120);
    if (this.radArt === 'senkrecht') return;
    if (!this.radArt && !this.app.darf(e.target, e.clientX)) { this.radArt = 'senkrecht'; return; }
    const dx = radSchritt(e), dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    const s = this.rad.dazu(dx, e.timeStamp);
    if (!this.radArt) {
      this.sx += dx; this.sy += dy; this.radArt = achse(this.sx, this.sy);
      if (this.radArt === 'senkrecht') { this.rad.pause(); return; }
      if (Math.abs(dx) >= Math.abs(dy)) { e.preventDefault(); e.stopPropagation(); }   // sonst blättert der Browser im Verlauf zurück
      if (!this.radArt) return;
    }
    if (s.art === 'nachlauf' && Math.abs(dy) > 4 && Math.abs(dy) > 2 * Math.abs(dx)) { this.radArt = 'senkrecht'; this.rad.pause(); return; }
    e.preventDefault(); e.stopPropagation();
    if (s.art === 'nachlauf') return;
    if (!this.radZieht) { this.radZieht = true; this.beginne(); }
    this.schiebe(s.weg);
    if (s.art === 'los') { this.radZieht = false; this.loslassen(s.tempo); }
  }
  /** 120 ms ohne Ereignis gelten als losgelassen. */
  pause() {
    this.rad.pause(); this.radArt = ''; this.sx = this.sy = 0;
    if (this.radZieht) { this.radZieht = false; if (this.zustand === 'zieht') this.loslassen(0); }
  }
}
