/* HaseBau – Zuordnung der letzten 14 Tage und der vier großen Räume zur Szene. Reine Rechnung ohne Zeichnen, damit sie testbar bleibt.
 * Rauchtag → weicher Erdhügel auf der Wiese · rauchfrei → kleine Kammer im Bau · kein Eintrag → nichts.
 * Die großen Räume sind immer da und führen zu den Reitern. Maße in Szenen-Einheiten: am iPhone 390 breit, am Mac 1000. */
export const ZIELE = {
  schlaf: { ansicht: 'einstellungen', name: 'Schlafzimmer, Profil öffnen' },
  stube: { ansicht: 'smoke', name: 'Wohnzimmer, Smoke öffnen' },
  karte: { ansicht: 'karte', name: 'Kartenzimmer, Karte öffnen' },
  keller: { ansicht: 'sorten', name: 'Vorratskammer, Sorten öffnen' },
};
export function masse(b, h, oben = 47) {
  const breit = b / h > 1, B = breit ? 1000 : Math.max(390, Math.min(560, Math.round(b / 1.4))), s = b / B, H = Math.round(h / s);
  const kante = breit ? Math.round(Math.max(H * 0.415, (oben + 58) / s + 96)) : Math.round(oben / s + Math.max(242, H * 0.352));   // Grasnarbe
  const unten = breit ? H - 24 : H - 92 / s;                        // hier beginnt die Tab-Leiste
  return { breit, B, H, kante, unten, tiefe: unten - kante, frei: (oben + 58) / s };   // frei: bis hier reicht die Kapsel
}
const grenze = (min, v, max) => Math.max(min, Math.min(max, v));
/** Plätze: wiese (Hügel) und kammer je Tag, dazu die Räume. tb/th = Trefferfläche. */
export function plaetze(m) {
  const { breit, kante: k, tiefe: t, B } = m, f = breit ? 1 : B / 390, tage = [];
  let reiheA, reiheB, reiheC, heimY, heimH, raeume;
  if (breit) {
    reiheA = k + 46; heimH = grenze(84, t - 162, 176); const luft = Math.max(0, t - 162 - heimH) / 2;
    heimY = k + 82 + luft + heimH / 2; reiheB = heimY + heimH / 2 + 38 + luft * 0.6; reiheC = reiheB;
    raeume = [{ n: 'schlaf', x: 134, y: heimY, b: 206, h: heimH * 0.9 }, { n: 'stube', x: 382, y: heimY, b: 236, h: heimH }, { n: 'karte', x: 632, y: heimY, b: 206, h: heimH * 0.9 }, { n: 'keller', x: 866, y: heimY, b: 206, h: heimH * 0.86 }];
  } else {
    const rest = t - 152, kH = grenze(60, rest * 0.29, 86); heimH = grenze(96, rest - kH, 176); const luft = Math.max(0, rest - kH - heimH) / 3;
    reiheA = k + 42 + luft * 0.3; heimY = k + 72 + luft + heimH / 2; reiheB = heimY + heimH / 2 + 32 + luft * 0.6; const kY = reiheB + 34 + luft * 0.8 + kH / 2; reiheC = kY + kH * 0.1;
    raeume = [{ n: 'schlaf', x: 57 * f, y: heimY + heimH * 0.1, b: 101 * f, h: heimH * 0.76 }, { n: 'stube', x: 195 * f, y: heimY, b: 166 * f, h: heimH }, { n: 'karte', x: 333 * f, y: heimY + heimH * 0.1, b: 101 * f, h: heimH * 0.76 },
      { n: 'keller', x: 195 * f, y: kY, b: 146 * f, h: kH }];
  }
  raeume.forEach((r) => { r.tb = r.b - 6; r.th = r.h; });
  for (let i = 0; i < 14; i++) {
    let kammer;
    // Der Weg läuft vom Eingang rechts nach links, darunter zurück, am iPhone in der dritten Reihe an der Vorratskammer vorbei
    if (breit) kammer = i < 7 ? { x: 96 + (6 - i) * 122, y: reiheA, b: 72, h: 54, tb: 110, th: 58, reihe: 0 } : { x: 110 + (i - 7) * 130, y: reiheB, b: 72, h: 54, tb: 110, th: 58, reihe: 1 };
    else if (i < 5) kammer = { x: (300 - i * 65) * f, y: reiheA, b: 50, h: 45, tb: 62 * f, th: 48, reihe: 0 };
    else if (i < 10) kammer = { x: (43 + (i - 5) * 76) * f, y: reiheB, b: 52, h: 45, tb: 66 * f, th: 48, reihe: 1 };
    else kammer = { x: [361, 304, 86, 29][i - 10] * f, y: reiheC, b: 46, h: 43, tb: 50 * f, th: 54, reihe: 2 };
    const z = breit ? (i < 7 ? 0 : 1) : Math.floor(i / 5), s = breit ? i % 7 : i % 5;
    const wiese = breit ? { x: 90 + s * 104 + z * 34, y: k - 88 + z * 56, g: z ? 1.3 : 1.12, tb: 100, th: 54 } : { x: (30 + s * 47 + (z === 1 ? 12 : 0) + (z === 2 ? 4 : 0)) * f, y: k - 103 + z * 46, g: [0.82, 0.92, 1.02][z], tb: 46.5 * f, th: 46 };
    tage.push({ i, kammer, wiese });
  }
  return { tage, raeume, tuer: breit ? { x: 938, y: k } : { x: 351 * f, y: k }, reiheA, reiheB, reiheC, heimY, heimH };
}
/**
 * tage: 14 Einträge { anzahl: null | 0 | n, lauf } – lauf = wievielter rauchfreier Tag in Folge (auch von vor dem Fenster).
 * wo = Snoops Platz: 'stube' (Tag eingetragen) oder 'wiese' (heute noch offen).
 */
export function plan(tage, m) {
  const p = plaetze(m);
  const orte = tage.map((t, i) => ({ ...p.tage[i], anzahl: t.anzahl, lauf: t.lauf || 0, heute: i === 13, art: t.anzahl === null || t.anzahl === undefined ? 'offen' : t.anzahl === 0 ? 'frei' : 'geraucht' }));
  const ende = orte[13].art === 'frei' ? 13 : orte[13].art === 'offen' && orte[12].art === 'frei' ? 12 : -1;
  // Läufe: zusammenhängende rauchfreie Tage einer Reihe – sie hängen am selben Gang
  const laeufe = []; let l = null, vor = -1;
  orte.forEach((o) => { if (o.art !== 'frei') { l = null; return; } if (!l || o.kammer.reihe !== vor) laeufe.push(l = []); l.push(o.i); vor = o.kammer.reihe; });
  return { ...p, m, orte, laeufe, serie: ende >= 0 ? orte[ende].lauf : 0, wo: orte[13].art === 'offen' ? 'wiese' : 'stube' };
}
/** Trefferfläche eines Tages: Mitte und Größe in Szenen-Einheiten. Ohne Eintrag liegt sie auf der Wiese. */
export const treffer = (o) => (o.art === 'frei' ? { x: o.kammer.x, y: o.kammer.y, b: o.kammer.tb, h: o.kammer.th } : { x: o.wiese.x, y: o.wiese.y - 10, b: o.wiese.tb, h: o.wiese.th });
