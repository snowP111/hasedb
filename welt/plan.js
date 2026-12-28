/* HaseBau – Zuordnung der letzten 14 Tage zur Szene. Reine Rechnung ohne Zeichnen, damit sie testbar bleibt.
 * Rauchtag → weicher Erdhügel auf der Wiese · rauchfrei → Kammer im Bau · kein Eintrag → nichts.
 * Snoops Zuhause (Stube, Schlafkammer, Küche, Keller) ist immer da, die Kammern der Tage kommen dazu.
 * Maße in Szenen-Einheiten: am iPhone 390 breit, am Mac 1000. */
export function masse(b, h, oben = 47) {
  const breit = b / h > 1, B = breit ? 1000 : 390, H = Math.round(B * h / b), s = b / B;
  const kante = breit ? Math.round(H * 0.415) : Math.round(oben / s + Math.max(238, H * 0.357));   // Grasnarbe
  const unten = breit ? H - 26 : H - 92 / s;                                                      // hier beginnt die Tab-Leiste
  return { breit, B, H, kante, unten, tiefe: unten - kante, frei: (oben + 58) / s };   // frei: bis hier reicht die Kapsel
}
/** Plätze: wiese (Hügel) und kammer je Tag, dazu die festen Räume. */
export function plaetze(m) {
  const { breit, kante: k, tiefe: t } = m, tage = [];
  const keller = !breit && t > 350;
  const reiheA = k + (breit ? 46 : 42), rest = t - (breit ? 46 : 42);
  const heimH = breit ? Math.min(168, t * 0.47) : Math.min(172, keller ? t * 0.42 : t * 0.53), heimY = reiheA + (breit ? 34 : 28) + heimH / 2 + 2;
  const reiheB = heimY + heimH / 2 + (breit ? 38 : 34);
  for (let i = 0; i < 14; i++) {
    const erste = i < 7, q = erste ? 6 - i : i - 7;                          // oben nach links, unten zurück nach rechts: heute endet rechts
    const kammer = breit ? { x: erste ? 96 + q * 118 : 122 + q * 126, y: erste ? reiheA : reiheB, b: 74, h: 54 }
      : { x: erste ? 31 + q * 47.5 : 37 + q * 52.6, y: erste ? reiheA : reiheB, b: erste ? 44 : 48, h: 42 };
    if (i % 2) kammer.y += breit ? 5 : 3;
    const r = breit ? (erste ? 0 : 1) : Math.floor(i / 5), c = breit ? i % 7 : i % 5;
    const wiese = breit ? { x: 90 + c * 104 + r * 34, y: k - 88 + r * 52, g: r ? 1.3 : 1.12 } : { x: 32 + c * 50 + (r === 1 ? 12 : 0) + (r === 2 ? 4 : 0), y: k - 96 + r * 41, g: [0.82, 0.92, 1.02][r] };
    tage.push({ i, kammer, wiese });
  }
  const raeume = breit ? [
    { n: 'keller', x: 108, y: heimY + 8, b: 168, h: heimH * 0.78 }, { n: 'schlaf', x: 304, y: heimY - 2, b: 178, h: heimH * 0.84 }, { n: 'stube', x: 524, y: heimY, b: 226, h: heimH },
    { n: 'kueche', x: 738, y: heimY + 2, b: 172, h: heimH * 0.82 }, { n: 'lese', x: 912, y: heimY + 6, b: 140, h: heimH * 0.78 }]
    : [{ n: 'schlaf', x: 57, y: heimY + heimH * 0.1, b: 100, h: heimH * 0.7 }, { n: 'stube', x: 196, y: heimY, b: 172, h: heimH }, { n: 'kueche', x: 334, y: heimY + heimH * 0.08, b: 98, h: heimH * 0.72 },
      ...(keller ? [{ n: 'keller', x: 176, y: reiheB + 32 + (m.unten - reiheB - 32) / 2 - 3, b: 268, h: Math.min(74, m.unten - reiheB - 40) }] : [])];
  return { tage, raeume, tuer: breit ? { x: 938, y: k } : { x: 351, y: k }, reiheA, reiheB, heimY, heimH };
}
/**
 * tage: 14 Einträge { anzahl: null | 0 | n, lauf } – lauf = wievielter rauchfreier Tag in Folge (auch von vor dem Fenster).
 * wo = Snoops Platz: 'stube' (Tag eingetragen) oder 'wiese' (heute noch offen).
 */
export function plan(tage, m) {
  const p = plaetze(m);
  const orte = tage.map((t, i) => ({ ...p.tage[i], anzahl: t.anzahl, lauf: t.lauf || 0, heute: i === 13, art: t.anzahl === null || t.anzahl === undefined ? 'offen' : t.anzahl === 0 ? 'frei' : 'geraucht' }));
  const ende = orte[13].art === 'frei' ? 13 : orte[13].art === 'offen' && orte[12].art === 'frei' ? 12 : -1;
  const laeufe = []; let l = null;
  orte.forEach((o) => { if (o.art === 'frei') { if (!l) laeufe.push(l = []); l.push(o.i); } else l = null; });
  return { ...p, m, orte, laeufe, serie: ende >= 0 ? orte[ende].lauf : 0, wo: orte[13].art === 'offen' ? 'wiese' : 'stube' };
}
export const punkt = (o) => (o.art === 'frei' ? { x: o.kammer.x, y: o.kammer.y } : { x: o.wiese.x, y: o.wiese.y - 8 });
