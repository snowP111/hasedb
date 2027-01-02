/* Purrpose – Bande: Zeichen, Code und Link. Ohne Oberfläche (die steht in app.js), Tests: tests/laden.test.mjs, tests/banden-sql.test.mjs
 * Rechte und Regeln prüft allein die Datenbank (supabase/umbau-banden.sql). */
const f = (i) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">${i}</svg>`;
/** Feste Liste, gespeichert wird nur der Name links. Dieselbe Liste steht als Prüfregel in umbau-banden.sql: immer beides ändern, nie umbenennen */
export const MOTIVE = {
  pfote: ['Pfote', f('<ellipse cx="12" cy="16" rx="5.4" ry="4.6"/><circle cx="5.2" cy="10.6" r="2.3"/><circle cx="9.3" cy="6.2" r="2.4"/><circle cx="14.7" cy="6.2" r="2.4"/><circle cx="18.8" cy="10.6" r="2.3"/>')],
  mond: ['Mond', f('<path d="M15.5 3A9.3 9.3 0 1 0 21 15.5 7.6 7.6 0 0 1 15.5 3Z"/>')],
  stern: ['Stern', f('<path d="M12 2.5l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8Z"/>')],
  haus: ['Haus', f('<path fill-rule="evenodd" d="M12 3L2.5 11.5H5V21H19V11.5H21.5ZM10 21V15h4v6Z"/>')],
  laterne: ['Laterne', f('<path d="M9 3h6v2H9ZM6.5 6h11L16 16H8ZM8 17h8v4H8Z"/>')],
  fisch: ['Fisch', f('<path fill-rule="evenodd" d="M2.5 12C6 6.5 13 6 17 10.5L21.5 7V17L17 13.5C13 18 6 17.5 2.5 12ZM7.5 10a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z"/>')],
  wolle: ['Wollknäuel', f('<path d="M12 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM6 9.5c4-3 8-3 12 0M5.5 13c4-3 9-3 13 0M8 17c2.5-2 5.5-2 8 0" stroke="var(--grund, #1b1f4b)" stroke-width="1.4"/><path d="M14 18.4C17 21.5 20 21 22 19.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')],
  blatt: ['Blatt', f('<path d="M20.5 3.5C9 3.5 4 9 4 15c0 1.3.3 2.6.9 3.6L3 20.5 4.5 22l2-2C14 22.500 21.500 16 20.500 3.500Z"/>')],
  blitz: ['Blitz', f('<path d="M14 2L4.500 13.500H11L9.500 22 19.500 10H13Z"/>')],
  krone: ['Krone', f('<path d="M3 7l4.500 4L12 4l4.500 7L21 7l-2 12H5Z"/>')],
  anker: ['Anker', f('<path d="M12 2.500a2.800 2.800 0 0 0-1.300 5.300V10H7.500v2.500h3.200V19c-3-.4-5-2.300-5.700-5L2.500 15.500C3.500 19.500 7.300 22 12 22s8.500-2.500 9.500-6.500L19 14c-.7 2.700-2.700 4.600-5.700 5V12.500h3.200V10h-3.200V7.800A2.800 2.800 0 0 0 12 2.500Z"/>')],
  herz: ['Herz', f('<path d="M12 21C4 15 2.500 11.500 2.500 8.500a5 5 0 0 1 9.500-2 5 5 0 0 1 9.500 2C21.500 11.500 20 15 12 21Z"/>')],
};
/** Anstupsen: Die App schickt nur die Nummer (1 bis 4), den Text der Mitteilung setzt die Funktion „erinnerung“ ein. Nie ein Vorwurf, nie eine Art: Man liest es auf dem Sperrbildschirm mit */
export const SPRUECHE = ['Du schaffst das!', 'Stark, weiter so!', 'Denk an dich!', 'Ich glaub an dich!'];
export const motivName = (z) => (MOTIVE[z] || MOTIVE.pfote)[0], motivSvg = (z) => (MOTIVE[z] || MOTIVE.pfote)[1];

/** So steht der Code in der Datenbank: groß, ohne Strich und Leerzeichen */
export const glattCode = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** So liest man ihn: ABCDE-FGHJK */
export const zeigeCode = (c) => c.slice(0, 5) + '-' + c.slice(5);
/** Link zum Teilen. Der Code steht hinter dem #, so landet er in keinem Protokoll eines Servers */
export const codeLink = (code, adresse) => adresse.split('#')[0] + '#bande=' + code;
/** Code aus der Adresse, dem Link oder dem, was jemand eintippt. '' = keiner */
export function codeAus(text) { const t = String(text || ''), m = t.match(/#bande=([^&\s]+)/), c = glattCode(m ? m[1] : t); return /^[A-HJ-NP-Z2-9]{10}$/.test(c) ? c : ''; }

export const HOECHSTENS = 50;
/** Was nach dem Prüfen eines Codes zu sagen ist. 'ok' und 'dabei' behandelt die Oberfläche */
export const STATUS = {
  falsch: 'Diesen Code gibt es nicht.', zu_viele: 'Zu viele falsche Codes. Versuch es in einer Stunde noch einmal.', voll: `Die Bande ist voll, mehr als ${HOECHSTENS} gehen nicht.`,
  schon: 'Du bist schon in einer Bande. Verlass sie zuerst, dann kannst du beitreten.', dabei: 'In dieser Bande bist du schon.',
};
