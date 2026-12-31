// HaseBau – Warten auf den Server: Knöpfe, die sagen, was passiert, und Snoop, wenn es länger dauert.
export const TEXT_NACH = 300, SNOOP_NACH = 1000;
let figur = null, offen = [], ruht = false;
/** Während einer Rückfrage wartet die App auf die Person, nicht umgekehrt. */
export function pause(an) { ruht = an; if (figur || !an) zeige(); }

/** Snoop mit einem Satz, erst nach einer Sekunde. Liefert die Funktion zum Beenden. art: 'graebt' (holt etwas) oder 'uhr' (wartet auf eine Antwort) */
export function snoopWartet(text, art = 'uhr') {
  const w = { text, art, da: false }, uhr = setTimeout(() => { w.da = true; zeige(); }, SNOOP_NACH);
  offen.push(w);
  return () => { clearTimeout(uhr); offen = offen.filter((x) => x !== w); if (w.da) zeige(); };
}
function zeige() {
  const w = ruht ? null : offen.filter((x) => x.da).at(-1);
  if (!figur) {
    if (!w) return;
    figur = document.createElement('div'); figur.className = 'warte-snoop'; figur.setAttribute('aria-hidden', 'true'); figur.hidden = true;   // vorgelesen wird der Knopf
    if ('popover' in figur) figur.popover = 'manual';
    figur.append(window.Snoop.erzeuge(), document.createElement('span')); document.body.append(figur);
  }
  if (!w) { figur.hidden = true; if (figur.hidePopover && figur.matches(':popover-open')) figur.hidePopover(); return; }
  window.Snoop.zubehoer(figur.firstChild, window.Snoop.eigenesZubehoer()); window.Snoop.haltung(figur.firstChild, w.art);
  figur.lastChild.textContent = w.text; figur.hidden = false;
  const m = document.getElementById('meldung'); figur.style.setProperty('--tiefer', m && !m.hidden ? m.offsetHeight + 8 + 'px' : '0px');   // unter einer Meldung, die noch zu lesen ist
  // Als Popover liegt er auch über offenen Blättern
  if (figur.showPopover) { if (figur.matches(':popover-open')) figur.hidePopover(); figur.showPopover(); }
}

/** f() läuft, solange der Knopf wartet. Ein zweiter Tipp tut nichts (undefined). Der Text kommt nach 0,3 s, die Breite bleibt. */
export async function warteAuf(knopf, text, f, art) {
  if (wartet(knopf)) return undefined;
  const alt = [...knopf.childNodes], war = knopf.style.cssText, vorlesen = document.createElement('span');
  let satz = null;
  vorlesen.className = 'nur-vorlesen'; vorlesen.setAttribute('role', 'status');
  knopf.style.width = knopf.offsetWidth + 'px'; knopf.style.height = knopf.offsetHeight + 'px'; knopf.style.flex = 'none';
  // aria-disabled statt disabled: So behält der Knopf den Fokus und wird nicht blass, bevor er etwas sagt
  knopf.setAttribute('aria-busy', 'true'); knopf.setAttribute('aria-disabled', 'true'); knopf.after(vorlesen);
  const uhr = setTimeout(() => { satz = document.createElement('span'); satz.className = 'wartet-text'; satz.textContent = text; knopf.replaceChildren(satz); vorlesen.textContent = text; }, TEXT_NACH);
  const fertig = snoopWartet(text, art);
  try { return await f(); } finally {
    clearTimeout(uhr); fertig(); vorlesen.remove();
    if (satz && satz.parentNode === knopf) knopf.replaceChildren(...alt);      // sonst hat inzwischen jemand einen neuen Text gesetzt
    knopf.style.cssText = war; knopf.removeAttribute('aria-busy'); knopf.removeAttribute('aria-disabled');
  }
}
export const wartet = (knopf) => knopf.getAttribute('aria-busy') === 'true';
// Tipps auf einen wartenden Knopf kommen nirgends an, auch nicht als Absenden eines Formulars
addEventListener('click', (e) => { if (e.target.closest?.('[aria-busy="true"]')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
