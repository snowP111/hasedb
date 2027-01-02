// Purrpose – gemeinsame Formen der Stadt: Farben, Zeichen der Arten, Glas, Symbole. Übernommen aus Entwurf A (entwurf/a-daecher.js, figuren.js). Regeln: DESIGN.md
export const n = (v) => Math.round(v * 10) / 10;
/** Fester Zufall: gleiche Zahl, gleiches Bild */
export const wurf = (z) => { let s = z * 7919 + 13; return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; };

/** Licht je Art [hell, tief]. Zeichen je Art: auf der Nacht (HELL) und auf Licht oder Gelb (DUNKEL), jeweils [Haupt, zweite, helle] */
const LICHTER = { zigaretten: ['#ffc1a0', '#ff8f6b'], bier: ['#ffe9a0', '#ffc541'], gras: ['#d3f5c0', '#86d98f'] };
const HELLE = { zigaretten: ['#ff9a76', '#ffc9ae', '#fff4dc'], bier: ['#ffc541', '#ffc541', '#fff4dc'], gras: ['#86d98f', '#86d98f', '#fff'] };
const DUNKLE = { zigaretten: ['#b2412a', '#7a2a1c', '#fff'], bier: ['#a35a0c', '#a35a0c', '#fffaf0'], gras: ['#22663a', '#22663a', '#fff'] };
export const licht = (a) => LICHTER[a] || ['#dfe6ff', '#a9bdf5'], hell = (a) => HELLE[a] || ['#a9bdf5', '#a9bdf5', '#fff'], dunkel = (a) => DUNKLE[a] || ['#2f4496', '#2f4496', '#fff'];
export const WAND = ['#37307c', '#2f3a8a', '#4a3486', '#3b3f95', '#2b2f78'], DACH = ['#e0685f', '#b8518a', '#8a5cc4', '#d98256', '#5f6fd0'];

const blatt = (r, l) => `<path transform="translate(24 33) rotate(${r}) scale(${l})" d="M0 1C-6 -7 -5 -20 0 -29C5 -20 6 -7 0 1Z"/>`;
/** Zeichen einer Art, 48 × 48. Eine Art ohne eigenes Zeichen bekommt einen Stern */
export const zeichen = (a, p = hell(a)) => ({
  zigaretten: `<path d="M35 22C31 18 39 15 35 10C33 7.5 34 5 36 4" fill="none" stroke="${p[1]}" stroke-width="3.6" stroke-linecap="round" opacity=".75"/><rect x="4" y="27" width="40" height="11" rx="5.5" fill="${p[2]}"/><path d="M9.5 27H18V38H9.5A5.5 5.5 0 0 1 9.5 27Z" fill="${p[0]}"/><path d="M38 27h.5a5.5 5.5 0 0 1 0 11H38Z" fill="${p[1]}"/>`,
  bier: `<path d="M33 21h4.5a5.5 5.5 0 0 1 5.5 5.5v4a5.5 5.5 0 0 1-5.5 5.5H33" fill="none" stroke="${p[1]}" stroke-width="4.6"/><path d="M9 14H35V38A5 5 0 0 1 30 43H14A5 5 0 0 1 9 38Z" fill="${p[0]}"/><path d="M8 20C3 15 7 8 13 9C15 3.5 24 3 27 8C33 5.5 40 11 36 18C34.5 21 31 20 30 19V24A3 3 0 0 1 24 24V20C19 22 12 22.5 8 20Z" fill="${p[2]}"/>`,
  gras: `<g fill="${p[0]}">${blatt(0, 1)}${blatt(-42, 0.88)}${blatt(42, 0.88)}${blatt(-84, 0.62)}${blatt(84, 0.62)}</g><path d="M24 30V44" stroke="${p[1]}" stroke-width="3.8" stroke-linecap="round"/>`,
}[a] || `<path d="M24 5L29.5 18.5L44 19.5L33 28.8L36.5 43L24 35.3L11.5 43L15 28.8L4 19.5L18.5 18.5Z" fill="${p[0]}" stroke="${p[0]}" stroke-width="3" stroke-linejoin="round"/>`);
export const zeichenSvg = (a, gewaehlt, g = 30) => `<svg viewBox="0 0 48 48" width="${g}" height="${g}" aria-hidden="true">${zeichen(a, gewaehlt ? dunkel(a) : hell(a))}</svg>`;

/** Glas einer Sorte, 30 × 48. fuellung 0 bis 1, ton = welche Farbe */
export const glas = (fuellung = 0.6, ton = 0) => { const y = n(42 - 26 * Math.max(0.15, Math.min(1, fuellung))), f = ['#86d98f', '#ffc541', '#b6e08a'][ton % 3]; return `<rect y="8" width="30" height="40" rx="9" fill="#fff" opacity=".22"/><path d="M3 ${y}H27V39A6 6 0 0 1 21 45H9A6 6 0 0 1 3 39Z" fill="${f}"/><rect x="3" width="24" height="11" rx="4" fill="#f48a78"/>`; };

const sym = (i) => `<svg class="sym" viewBox="0 0 24 24" aria-hidden="true">${i}</svg>`, gross = (i) => `<svg class="sym" viewBox="0 0 32 32" aria-hidden="true">${i}</svg>`;
/** sy-… = Teile, die sich beim Antippen bewegen (symbole.js). .aus = Loch in der Farbe der Leiste */
export const SYMBOL = {
  start: gross('<g class="sy-haus"><path d="M3.5 15.5L14.3 5.7a2.5 2.5 0 0 1 3.4 0L28.5 15.5A1.7 1.7 0 0 1 27 18V26a2.5 2.5 0 0 1-2.5 2.5H7.5A2.5 2.5 0 0 1 5 26V18a1.7 1.7 0 0 1-1.5-2.5Z"/><path class="aus" d="M13 28.6V22a3 3 0 0 1 6 0v6.6Z"/><path class="sy-licht" d="M13 28.6V22a3 3 0 0 1 6 0v6.6Z"/></g>'),
  kalender: gross('<g class="sy-haus-1"><path d="M4 14L9.5 8.5L15 14V28H4Z"/><path class="aus" d="M8 18h3v5H8Z"/></g><g class="sy-haus-2"><path d="M17 9L22.5 3.5L28 9V28H17Z"/><path class="aus" d="M21 13h3v5h-3ZM21 21h3v4h-3Z"/></g>'),
  vergleich: gross('<path d="M3 20h7v9H3ZM22 15h7v14h-7Z"/><path class="sy-turm" d="M12.5 29V3l2.5 2h2l2.5-2v26Z"/>'),
  ich: gross('<g class="sy-kopf"><path d="M5 15C4 9 4.5 4 6 3c2-.8 5 2 7 4h6c2-2 5-4.8 7-4c1.5 1 2 6 1 12c1 9-4 14-11 14S4 24 5 15Z"/><g class="aus sy-augen"><circle cx="11.5" cy="17" r="2"/><circle cx="20.5" cy="17" r="2"/></g></g>'),
  plus: sym('<rect x="3.5" y="9.8" width="17" height="4.4" rx="2.2"/><rect x="9.8" y="3.5" width="4.4" height="17" rx="2.2"/>'),
  minus: sym('<rect x="3.5" y="9.8" width="17" height="4.4" rx="2.2"/>'),
  suche: sym('<path fill-rule="evenodd" d="M10.5 2.8a7.7 7.7 0 1 0 0 15.4 7.7 7.7 0 0 0 0-15.4zm0 3.6a4.1 4.1 0 1 1 0 8.2 4.1 4.1 0 0 1 0-8.2z"/><rect x="14.3" y="16.3" width="8.2" height="4" rx="2" transform="rotate(45 16 17)"/>'),
  filter: sym('<rect class="h" x="2.5" y="5.4" width="19" height="3.2" rx="1.6"/><rect class="h" x="2.5" y="15.4" width="19" height="3.2" rx="1.6"/><circle cx="8.5" cy="7" r="3.6"/><circle cx="15.5" cy="17" r="3.6"/>'),
  zu: sym('<rect x="2.5" y="9.9" width="19" height="4.2" rx="2.1" transform="rotate(45 12 12)"/><rect x="2.5" y="9.9" width="19" height="4.2" rx="2.1" transform="rotate(-45 12 12)"/>'),
  statistik: sym('<rect class="h" x="2.5" y="11" width="5.2" height="10.5" rx="2.6"/><rect x="9.4" y="3" width="5.2" height="18.5" rx="2.6"/><rect class="h" x="16.3" y="7.5" width="5.2" height="14" rx="2.6"/>'),
  unten: sym('<path d="M4.4 8.8a2.2 2.2 0 0 1 3.1 0l4.5 4.5 4.5-4.5a2.2 2.2 0 0 1 3.1 3.1l-6 6a2.2 2.2 0 0 1-3.2 0l-6-6a2.2 2.2 0 0 1 0-3.1z"/>'),
  ziel: sym('<path fill-rule="evenodd" d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 3.4a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2z"/><rect x="10.5" y="1" width="3" height="5" rx="1.5"/><rect x="10.5" y="18" width="3" height="5" rx="1.5"/><rect x="1" y="10.5" width="5" height="3" rx="1.5"/><rect x="18" y="10.5" width="5" height="3" rx="1.5"/>'),
  zielAn: sym('<path fill-rule="evenodd" d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 2.8a5.2 5.2 0 1 1 0 10.4 5.2 5.2 0 0 1 0-10.4z"/><circle cx="12" cy="12" r="3.4"/><rect x="10.5" y="1" width="3" height="5" rx="1.5"/><rect x="10.5" y="18" width="3" height="5" rx="1.5"/><rect x="1" y="10.5" width="5" height="3" rx="1.5"/><rect x="18" y="10.5" width="5" height="3" rx="1.5"/>'),
  // Serie: freie Tage in Folge. Keine Flamme, neben Gras und Zigaretten hieße die „angezündet“
  blitz: sym('<path d="M13.6 1.8L4.4 13.2a1 1 0 0 0 .8 1.7H10.6L9.4 21.4a.8.8 0 0 0 1.4.6L19.7 10.7a1 1 0 0 0-.8-1.7H13.6L15 2.5a.8.8 0 0 0-1.4-.7Z"/>'),
  frage: '<svg class="sym" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 8.3a4.1 4.1 0 1 1 6.3 3.5c-1.4.9-2.2 1.7-2.2 3.3" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><circle cx="12" cy="19.4" r="1.8"/></svg>',
  stift: sym('<path d="M15.8 3.6a2.4 2.4 0 0 1 3.4 0l1.2 1.2a2.4 2.4 0 0 1 0 3.4L9.6 19 3.8 20.7a.6.6 0 0 1-.7-.7L4.8 14.4Z"/>'),
  // Platz 1. Keine Krone, die ist ein Zubehör und darf jeder tragen
  fahne: '<svg class="sym fahne" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="2" width="3" height="20.5" rx="1.5" fill="#cfc8f2"/><path d="M6 3.5H21.5L17.6 9L21.5 14.5H6Z" fill="#ffcf4a"/></svg>',
  links: sym('<path d="M15.2 4.4a2.2 2.2 0 0 1 0 3.1L10.7 12l4.5 4.5a2.2 2.2 0 0 1-3.1 3.1l-6-6a2.2 2.2 0 0 1 0-3.2l6-6a2.2 2.2 0 0 1 3.1 0z"/>'),
  rechts: sym('<path d="M8.8 4.4a2.2 2.2 0 0 0 0 3.1l4.5 4.5-4.5 4.5a2.2 2.2 0 0 0 3.1 3.1l6-6a2.2 2.2 0 0 0 0-3.2l-6-6a2.2 2.2 0 0 0-3.1 0z"/>'),
};
