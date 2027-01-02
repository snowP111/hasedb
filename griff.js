/* Purrpose – Ein Blatt am Kopf nach unten ziehen und so schließen (nur Blätter von unten, nur mit dem Finger).
 * Der Inhalt darunter scrollt wie immer, langes Drücken auf den Titel wählt Text aus.
 * Auf einer Stelle mit data-griff (die Häuser im Zweiervergleich) geht es auch, solange der Inhalt ganz oben steht: Dort gäbe es nach unten nichts zu scrollen. */
/** Schließen? weg in px, tempo in px/ms (nach unten positiv), hoehe = Höhe des Blatts. */
export const schliesst = (weg, tempo, hoehe) => weg > 24 && tempo > -0.15 && (tempo > 0.5 || weg > Math.min(160, hoehe * 0.3));
/** Tempo der letzten 100 ms. spur = [[Zeit, y], …] */
export function zugTempo(spur, jetzt) { const l = spur.filter(([z]) => jetzt - z <= 100); if (l.length < 2) return 0; const [a, b] = [l[0], l[l.length - 1]]; return b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; }
const AB = 8, LANG = 450;

export function griff(d, ruhig) {
  let f = null; const teil = () => d.shadowRoot.querySelector('[part="dialog"]');
  const finde = (e) => [...e.changedTouches].find((x) => x.identifier === f.id);
  function zurueck() {
    const el = teil(), von = el.style.transform; el.style.transform = '';
    if (von && !ruhig()) el.animate([{ transform: von }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  d.addEventListener('touchstart', (e) => {
    if (f) { if (f.zieht) zurueck(); f = null; return; }                       // zweiter Finger: liegen lassen
    if (!d.open || d.placement !== 'bottom' || e.touches.length > 1 || teil().classList.contains('hide')) return;
    const weg = e.composedPath(), ist = (p) => weg.some((x) => x.getAttribute && x.getAttribute('part') === p);
    const innen = weg.some((x) => x.dataset && x.dataset.griff !== undefined) && d.shadowRoot.querySelector('[part="body"]').scrollTop <= 0;
    if (!(ist('header') || innen) || ist('close-button')) return;
    const t = e.changedTouches[0]; f = { id: t.identifier, x: t.clientX, y: t.clientY, seit: e.timeStamp, titel: ist('title'), innen, zieht: false, spur: [[e.timeStamp, t.clientY]] };
  }, { passive: true });
  d.addEventListener('touchmove', (e) => {
    const t = f && finde(e); if (!t) return;
    const dx = t.clientX - f.x, dy = t.clientY - f.y;
    if (!f.zieht) {
      // Im Inhalt entscheidet die erste Bewegung: nach unten hält sie das Scrollen an, sonst gehört der Finger dem Browser oder dem Ablesen
      if (f.innen && (dx || dy)) { if (dy <= Math.abs(dx) || !e.cancelable) { f = null; return; } e.preventDefault(); }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AB) return;
      if (dy < Math.abs(dx) || !e.cancelable || (f.titel && e.timeStamp - f.seit > LANG)) { f = null; return; }
      f.zieht = true;
    }
    if (e.cancelable) e.preventDefault();
    f.spur.push([e.timeStamp, t.clientY]); if (f.spur.length > 24) f.spur.shift();
    f.weg = Math.max(0, dy - AB); if (!ruhig()) teil().style.transform = `translateY(${f.weg.toFixed(1)}px)`;
  }, { passive: false });
  const ende = (e, abgebrochen) => {
    if (!f || !finde(e)) return; const g = f; f = null; if (!g.zieht) return;
    if (e.cancelable) e.preventDefault();
    if (abgebrochen || !schliesst(g.weg, zugTempo(g.spur, e.timeStamp), teil().offsetHeight)) { zurueck(); return; }
    if (!ruhig()) d.style.setProperty('--hide-duration', '180ms'); d.open = false;             // das Ausblenden beginnt dort, wo das Blatt gerade liegt
  };
  d.addEventListener('touchend', (e) => ende(e, false), { passive: false }); d.addEventListener('touchcancel', (e) => ende(e, true));
  d.addEventListener('wa-after-hide', (e) => { if (e.target !== d) return; f = null; teil().style.transform = ''; d.style.removeProperty('--hide-duration'); });
}
