// Purrpose – Speichern ohne Warten: Der neue Wert gilt sofort, geschickt wird dahinter. Ohne Oberfläche, Tests: tests/speichern.test.mjs
// Der Stand vom Server bleibt unberührt, Ungespeichertes liegt darüber (auf). Scheitert es, fällt nur diese Schicht weg: Der alte Wert ist wieder da.
/** @param weg() true = Abmelden läuft, keine Rückmeldung mehr */
export function hintergrund({ weg = () => false } = {}) {
  const m = new Map(); let nr = 0;
  async function lauf(key, e) {
    for (;;) {
      const w = e.wunsch; let r;
      try { r = await w.schicke(w.wert); } catch (x) { r = { error: x }; }
      const fehler = r && r.error;
      if (!fehler) e.sicher = w;
      if (e.wunsch !== w) continue;                                             // inzwischen noch einmal geändert: Der letzte Wert zählt
      e.laeuft = null;
      if (!fehler) e.seit = ++nr; else if (e.sicher) { e.wunsch = e.sicher; e.seit = ++nr; } else m.delete(key);
      if (!weg()) (fehler ? w.schlecht : w.gut)(w.wert, fehler);
      return;
    }
  }
  return {
    /** lege(d, wert) trägt den Wert in einen Stand ein, schicke(wert) liefert { error }. Derselbe key wird nie gleichzeitig geschickt. */
    setz(key, wert, { lege, schicke, gut = () => {}, schlecht = () => {} }) {
      const e = m.get(key) || {}; m.set(key, e); e.wunsch = { wert, lege, schicke, gut, schlecht };
      if (!e.laeuft) e.laeuft = lauf(key, e);
    },
    /** Ungespeichertes und eben Gespeichertes über den Stand d legen. */
    auf(d) { for (const e of m.values()) e.wunsch.lege(d, e.wunsch.wert); return d; },
    beginn: () => ++nr,
    /** Ein Laden, das mit beginn() = seit anfing, ist da: Was vorher gespeichert war, steht schon darin. */
    geladen(seit) { for (const [k, e] of m) if (!e.laeuft && e.seit < seit) m.delete(k); },
    laeuft: (key) => (key ? !!m.get(key)?.laeuft : [...m.values()].some((e) => e.laeuft)),
    anzahl: () => [...m.values()].filter((e) => e.laeuft).length,
    ruhe: () => Promise.all([...m.values()].map((e) => e.laeuft)),
  };
}
