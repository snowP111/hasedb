/* HaseBau – Zuordnung der letzten 14 Tage zur Welt. Reine Rechnung ohne three.js, damit sie testbar bleibt.
 * Rauchtag      → Erdhügel auf der Wiese, ein Wurf je Eintrag
 * rauchfrei     → Kammer im Hang; aufeinanderfolgende Tage sind durch einen Gang verbunden
 * kein Eintrag  → nichts, der Boden bleibt unberührt
 * Der Weg läuft in Kehren: erste Reihe nach rechts, zweite zurück, die letzte endet bei heute. */
const kehre = (reihe, k, n) => (reihe % 2 ? n - 1 - k : k);

/** Plätze aller 14 Tage. breit = Querformat (Mac), sonst Hochformat (iPhone). */
export function plaetze(breit) {
  const aus = [];
  if (breit) {
    for (let i = 0; i < 14; i++) {
      const r = i < 7 ? 0 : 1, k = i - r * 7, heute = i === 13;
      const s = r === 0 ? kehre(1, k, 7) : k;                      // oben nach links, unten nach rechts zu heute
      const x = heute ? 4.35 : (s - 3) * 1.28 - 0.35;
      aus.push({ x, y: (r ? -2.95 : -1.3) + ((k * 7 + r * 3) % 5 - 2) * 0.06 + (heute ? 0.12 : 0), gross: heute,
        wx: heute ? 3.1 : (s - 3) * 1.22 + (r ? -0.75 : -0.35), wz: r ? -1.15 : -2.75 });
    }
    return aus;
  }
  const reihen = [5, 5, 4]; let i = 0;
  reihen.forEach((n, r) => {
    for (let k = 0; k < n; k++, i++) {
      const heute = i === 13, s = kehre(r, k, n);
      const x = heute ? 1.62 : (s - 2) * 1.08 + (r === 1 ? 0.06 : -0.04);
      aus.push({ x, y: [-1.2, -2.55, -4.02][r] + ((i * 7) % 5 - 2) * 0.055 + (heute ? 0.2 : 0), gross: heute,
        wx: heute ? 0.68 : (s - 2) * [1.02, 0.93, 0.98][r] + [-0.72, -0.72, -0.46][r], wz: [-4.55, -2.85, -1.2][r] });
    }
  });
  return aus;
}

/**
 * tage: 14 Einträge { anzahl: null | 0 | n, lauf } – lauf = wievielter rauchfreier Tag in Folge (auch von vor dem Fenster).
 * → { orte, gaenge, eingang, hallen, wo } ; wo = 'bau' | 'wiese' (Snoops Platz)
 */
export function plan(tage, breit) {
  const p = plaetze(breit);
  const orte = tage.map((t, i) => ({ ...p[i], i, anzahl: t.anzahl, lauf: t.lauf || 0,
    art: t.anzahl === null || t.anzahl === undefined ? 'offen' : t.anzahl === 0 ? 'frei' : 'geraucht' }));
  // läuft die Serie noch? heute frei, oder heute offen und gestern frei
  const ende = orte[13].art === 'frei' ? 13 : orte[13].art === 'offen' && orte[12].art === 'frei' ? 12 : -1;
  let start = ende; while (start > 0 && orte[start - 1].art === 'frei') start--;
  orte.forEach((o) => { o.aktuell = ende >= 0 && o.i >= start && o.i <= ende; });
  const gaenge = [];
  for (let i = 1; i < 14; i++) if (orte[i].art === 'frei' && orte[i - 1].art === 'frei') gaenge.push([i - 1, i]);
  const serie = ende >= 0 ? orte[ende].lauf : 0;
  return { orte, gaenge, breit: !!breit, eingang: ende >= 0 ? start : -1, serie,
    hallen: [30, 50, 100].filter((n) => serie >= n), wo: orte[13].art === 'frei' ? 'bau' : 'wiese' };
}
