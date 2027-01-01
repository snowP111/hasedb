/* Purrpose – Symbole der Tab-Leiste: Beim Antippen bewegt sich jedes einmal so, wie es heißt (Regeln: DESIGN.md, „Bewegung“).
 * Teile und Ruhelage stehen in welt/formen.js (SYMBOL), die Drehpunkte in style.css. Nur transform und opacity, höchstens 0,7 s. */
const t = (x, offset, o) => ({ transform: x, ...(offset !== undefined && { offset }), ...(o !== undefined && { opacity: o }) });
/** Reiter → [Teil, Bilder, Dauer, Verzögerung]. Anfang und Ende sind immer die Ruhelage, sonst spränge das Symbol. */
export const REGUNGEN = {
  // In der Tür geht das Licht an: kurzes Flackern, dann hell, am Ende wieder aus
  start: [['.sy-licht', [{ opacity: 0 }, { opacity: 0.9, offset: 0.1 }, { opacity: 0.3, offset: 0.2 }, { opacity: 1, offset: 0.34 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], 700, 0],
    ['.sy-haus', [t('none'), t('scale(1.05, .93)', 0.2), t('scale(.98, 1.04)', 0.5), t('none')], 420, 0]],
  // Ein Haus nach dem anderen hüpft, wie Tage
  kalender: [['.sy-haus-1', [t('none'), t('scale(1.08, .9)', 0.18), t('translateY(-4px)', 0.48), t('scale(1.05, .94)', 0.8), t('none')], 440, 0],
    ['.sy-haus-2', [t('none'), t('scale(1.08, .9)', 0.18), t('translateY(-4px)', 0.48), t('scale(1.05, .94)', 0.8), t('none')], 440, 150]],
  // Der mittlere Turm wächst und federt nach
  vergleich: [['.sy-turm', [t('none'), t('scaleY(.72)', 0.25), t('scaleY(1.09)', 0.6), t('scaleY(.97)', 0.82), t('none')], 560, 0]],
  // Der Kater legt den Kopf schief und blinzelt
  ich: [['.sy-kopf', [t('none'), t('rotate(-12deg)', 0.28), t('rotate(7deg)', 0.62), t('none')], 620, 0],
    ['.sy-augen', [t('none'), t('scaleY(.1)', 0.5), t('none')], 220, 240]],
};
const laeuft = new WeakMap();
/** Symbol eines Knopfs einmal bewegen. Läuft es noch, beginnt es neu. */
export function rege(knopf) {
  for (const a of laeuft.get(knopf) || []) a.cancel();
  laeuft.delete(knopf);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  laeuft.set(knopf, (REGUNGEN[knopf.dataset.ansicht] || []).flatMap(([teil, bilder, duration, delay]) => { const el = knopf.querySelector(teil); return el ? [el.animate(bilder, { duration, delay, easing: 'ease-in-out' })] : []; }));
}
