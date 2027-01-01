/* HaseBau – Symbole der Tab-Leiste: Beim Antippen bewegt sich jedes einmal so, wie es heißt (Regeln: DESIGN.md, „Bewegung“).
 * Teile und Ruhelage stehen in welt/formen.js (SYMBOL), die Drehpunkte in style.css. Nur transform und opacity, höchstens 0,7 s. */
const t = (x, offset, o) => ({ transform: x, ...(offset !== undefined && { offset }), ...(o !== undefined && { opacity: o }) });
/** Reiter → [Teil, Bilder, Dauer, Verzögerung]. Anfang und Ende sind immer die Ruhelage, sonst spränge das Symbol. */
export const REGUNGEN = {
  // Licht im Bau geht an: kurzes Flackern, dann hell, am Ende wieder aus
  start: [['.sy-licht', [{ opacity: 0 }, { opacity: 0.9, offset: 0.1 }, { opacity: 0.3, offset: 0.2 }, { opacity: 1, offset: 0.34 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], 700, 0],
    ['.sy-bau', [t('none'), t('scale(1.04, .93)', 0.2), t('scale(.98, 1.04)', 0.5), t('none')], 420, 0]],
  // Der Deckel hüpft, der Inhalt schwappt nach
  sorten: [['.sy-deckel', [t('none'), t('translateY(-4.5px) rotate(-11deg)', 0.34), t('none', 0.66), t('translateY(-1.1px) rotate(3deg)', 0.82), t('none')], 520, 0],
    ['.sy-inhalt', [t('none'), t('rotate(11deg)', 0.24), t('rotate(-8deg)', 0.5), t('rotate(4deg)', 0.76), t('none')], 640, 60]],
  // Zwei Wölkchen: Die alten verwehen, neue steigen von der Glut auf
  smoke: [['.sy-wolke-1', [t('none', 0, 0.5), t('translate(1px, -4px) scale(1.25)', 0.28, 0), t('translate(1.5px, 6px) scale(.3)', 0.3, 0), t('translate(.5px, 2px) scale(.8)', 0.6, 0.5), t('none', 1, 0.5)], 600, 0],
    ['.sy-wolke-2', [t('none', 0, 0.5), t('translate(-1px, -4px) scale(1.3)', 0.28, 0), t('translate(5px, 9px) scale(.3)', 0.3, 0), t('translate(1.5px, 3px) scale(.8)', 0.66, 0.5), t('none', 1, 0.5)], 600, 100]],
  // Die Nadel springt und landet, der Schatten wird dabei kleiner
  karte: [['.sy-nadel', [t('none'), t('scale(1.08, .88)', 0.14), t('translateY(-6px) scale(.96, 1.05)', 0.44), t('translateY(0) scale(1.1, .86)', 0.72), t('none')], 560, 0],
    ['.sy-schatten', [t('none', 0, 0.5), t('scale(1.05)', 0.14, 0.5), t('scale(.55)', 0.44, 0.25), t('scale(1.12)', 0.72, 0.5), t('none', 1, 0.5)], 560, 0]],
  // Die Ohren wackeln gegeneinander
  einstellungen: [['.sy-ohr-l', [t('none'), t('rotate(-15deg)', 0.25), t('rotate(7deg)', 0.52), t('rotate(-4deg)', 0.78), t('none')], 560, 0],
    ['.sy-ohr-r', [t('none'), t('rotate(15deg)', 0.25), t('rotate(-7deg)', 0.52), t('rotate(4deg)', 0.78), t('none')], 560, 70]],
};
const laeuft = new WeakMap();
/** Symbol eines Knopfs einmal bewegen. Läuft es noch, beginnt es neu. */
export function rege(knopf) {
  for (const a of laeuft.get(knopf) || []) a.cancel();
  laeuft.delete(knopf);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  laeuft.set(knopf, (REGUNGEN[knopf.dataset.ansicht] || []).flatMap(([teil, bilder, duration, delay]) => { const el = knopf.querySelector(teil); return el ? [el.animate(bilder, { duration, delay, easing: 'ease-in-out' })] : []; }));
}
