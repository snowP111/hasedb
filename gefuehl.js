/* Purrpose – Kurze, leichte Vibration am Handy, abschaltbar unter „Ich“.
 * Das iPhone kann es nicht: Safari kennt navigator.vibrate nicht, und der Umweg über einen versteckten Schalter geht seit iOS 26.5 nicht mehr. */
const KEY = 'hasebau.vibration';
export function gefuehl(w) {
  const n = w.navigator, kann = typeof n.vibrate === 'function' && /Android.*Mobile/.test(n.userAgent);   // am Mac und auf Tablets gibt es die Funktion ohne Motor
  let an = true; try { an = w.localStorage.getItem(KEY) !== 'aus'; } catch (e) { /* dann an */ }
  return {
    kann, get an() { return an; },
    setze(x) { an = x; try { if (x) w.localStorage.removeItem(KEY); else w.localStorage.setItem(KEY, 'aus'); } catch (e) { /* gilt bis zum Schließen */ } },
    /** ms: 8 = Reiter, 12 = Eintrag */
    tipp(ms) { if (kann && an) try { n.vibrate(ms); } catch (e) { /* egal */ } },
  };
}
