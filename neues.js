/* Purrpose – was in welcher Version neu ist, und wer beim Öffnen was sieht. Nur Text und Rechnung, gezeigt wird es in app.js. Tests: tests/neues.test.mjs
 * Jede Version braucht hier einen Eintrag, auch wenn niemand etwas bemerkt: dann [] (der Test wird sonst rot).
 * Ein Punkt: { rang: 1 = am wichtigsten, text = ein Satz in der Liste, ansicht und ziel = wohin „Zeigen“ führt, dort = der Satz an der Stelle selbst }. Höchstens drei je Version */
export const NEUES = {
  41: [
    { rang: 1, text: 'Im Vergleich zu zweit siehst du sofort, wer wo vorn liegt.', ansicht: 'vergleich', ziel: '#tuerme .v-turm:not(.du)', dort: 'Tippe jemanden an, um euch zu vergleichen.' },
    { rang: 1, text: 'Du kannst jemanden aus deiner Bande anstupsen.', ansicht: 'vergleich', ziel: '#tuerme .v-turm:not(.du)', dort: 'Tippe jemanden an und dann auf „Anstupsen“.' },
  ],
  40: [
    { rang: 2, text: 'Unter den Türmen stehen nur noch Zahl, Name und kleine Zeichen.', ansicht: 'vergleich', ziel: '#tuerme .v-turm .schrift', dort: 'Das Schild am Turm ist der Platz, der Blitz zählt freie Tage in Folge.' },
    { rang: 3, text: '„Ich“ ist aufgeräumt, Seltenes steckt unter „Mehr“.', ansicht: 'ich', ziel: '#mehr', dort: 'Hier findest du jetzt Sicherung, Karte und Abmelden.' },
    { rang: 1, text: 'Das Fragezeichen erklärt dir jeden Reiter.', ansicht: 'start', ziel: '#ansicht-start .hilfe', dort: 'Es steht auf jedem Reiter an dieser Stelle.' },
  ],
};
const HOECHSTENS = 3;
/** Je Konto und Gerät: die Version, die zuletzt gezeigt wurde. 0 = neues Konto, der Rundgang steht noch aus */
export const GESEHEN = (konto) => 'hasezaehler.gesehen.' + konto;
/**
 * Was ist zu zeigen? gesehen = gemerkte Version oder null, eintraege = hat das Konto schon etwas eingetragen (auch Wartendes).
 * 'rundgang' = ganz neu · Liste = „Neu“, das Wichtigste aus allen verpassten Versionen · null = nichts
 */
export function wasZeigen({ gesehen, version, eintraege, neues = NEUES }) {
  if (!(version > 0)) return null;
  if (gesehen === 0 || (gesehen === null && !eintraege)) return 'rundgang';
  const liste = Object.entries(neues).filter(([v]) => +v > (gesehen ?? 0) && +v <= version).flatMap(([v, punkte]) => punkte.map((p) => ({ ...p, v: +v })));
  return liste.length ? liste.sort((a, b) => a.rang - b.rang || b.v - a.v).slice(0, HOECHSTENS) : null;
}
/** Gespeicherten Text lesen. Unlesbares gilt wie nichts gemerkt */
export const gesehenAus = (t) => (/^\d{1,5}$/.test(t || '') ? +t : null);
