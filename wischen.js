/* Purrpose – die Rechnung hinter dem Wischen (aus HamsterRad, dort erprobt), ohne Oberfläche. Tests: tests/wischen.test.mjs
 * pos zählt in Reitern, positiv = Reiter rechts daneben. Finger nach links = pos wächst, tempo hat dasselbe Vorzeichen. */

/** Ab wann eine Bewegung zählt (Pixel): waagerecht = wischen, senkrecht = normal scrollen, '' = noch offen. */
export const AB = 8, AB_SENKRECHT = 10;
export function achse(dx, dy) {
  const w = Math.abs(dx), s = Math.abs(dy);
  return s >= AB_SENKRECHT && s > w ? 'senkrecht' : w >= AB && w >= s ? 'waagerecht' : '';
}
/** Weg des Fingers → Reiter. Die ersten 8 px entscheiden nur die Richtung und zählen nicht mit, sonst ruckt der Anfang. */
export const fingerWeg = (dx, breite) => -(dx - Math.sign(dx) * Math.min(AB, Math.abs(dx))) / breite;
/** Tempo in Reitern je Sekunde aus den letzten 100 ms. spur = [[zeit, x], …]; stand der Finger vor dem Loslassen still, ist es 0. */
export function fingerTempo(spur, ende, breite) {
  const l = spur.filter(([t]) => ende - t <= 100), a = l[0], b = l[l.length - 1];
  return l.length > 1 && b[0] > a[0] ? -(b[1] - a[1]) / breite / (b[0] - a[0]) * 1000 : 0;
}

/** Gummiband: Was über das Ende hinausgeht, zählt nur zu 15 %. lage = Reiter + pos, letzter = Nummer des letzten Reiters. */
const ZAEH = 0.15;
export const gummi = (lage, letzter) => (lage < 0 ? lage * ZAEH : lage > letzter ? letzter + (lage - letzter) * ZAEH : lage);
/** Umkehrung: wo der Finger ohne Gummiband wäre – damit ein neuer Wisch genau dort weitermacht. */
export const ungummi = (lage, letzter) => (lage < 0 ? lage / ZAEH : lage > letzter ? letzter + (lage - letzter) / ZAEH : lage);

export function wischZiel(pos, tempo) {
  const landet = pos + tempo * 0.1;
  return Math.abs(pos) > 0.03 && Math.abs(landet) > 0.35 && Math.sign(landet) === Math.sign(pos) ? Math.sign(pos) : 0;
}
/** Auf welchem Reiter der Wisch endet: höchstens einer weiter, vor dem ersten und nach dem letzten ist Schluss. */
export const naechster = (reiter, pos, tempo, letzter) => Math.min(letzter, Math.max(0, reiter + wischZiel(pos, tempo)));

/** Feder ohne Nachschwingen: Lage nach `s` Sekunden, Start bei `von` mit `tempo` (je Sekunde). */
export function federn(von, ziel, tempo, s) {
  const w = 15, a = von - ziel, richtung = Math.sign(ziel - von) || 1;
  // Schwung nur zum Ziel hin und höchstens so viel, dass die Feder nicht darüber hinausschießt
  const v = Math.max(0, Math.min(tempo * richtung, Math.abs(a) * w)) * richtung;
  return ziel + (a + (v + a * w) * s) * Math.exp(-w * s);
}

/** Trackpad: Schritt nach rechts = Reiter rechts daneben, egal wie die Scrollrichtung am Mac eingestellt ist. */
export const radSchritt = (ev) => ((ev.webkitDirectionInvertedFromDevice ?? true) ? 1 : -1) * ev.deltaX * (ev.deltaMode === 1 ? 16 : 1);

/** So weit (Pixel) muss man auf dem Trackpad für einen ganzen Tab wischen – die Hälfte oder etwas Schwung reicht. */
const RAD_WEG = 520;

/**
 * Trackpad: Der Browser meldet kein Loslassen, macOS rollt danach noch bis zu einer Sekunde nach. Losgelassen ist,
 * sobald die Schritte dreimal nacheinander kleiner werden und deutlich unter dem größten liegen. Ab da wird das
 * Nachrollen verworfen, bis die Schritte wieder klar anwachsen (neuer Wisch), die Richtung wechseln oder Pause ist.
 * dazu() liefert art: "folgt" | "los" | "nachlauf", weg in Tabs seit Beginn, tempo in Tabs je Sekunde.
 */
export function radWisch() {
  let summe, spitze, letzter, kleiner, tief, nachlauf, zeiten;
  const neu = () => { summe = 0; spitze = 0; letzter = 0; kleiner = 0; tief = Infinity; nachlauf = false; zeiten = []; };
  neu();
  return {
    dazu(dx, zeit) {
      const g = Math.abs(dx);
      if (nachlauf) {
        const waechst = tief < spitze * 0.5 && g > tief * 2 + 10, andersrum = g > 6 && Math.sign(dx) !== Math.sign(letzter);
        tief = Math.min(tief, g);
        if (!waechst && !andersrum) return { art: 'nachlauf', weg: 0, tempo: 0 };
        neu();
      }
      summe += dx;
      kleiner = g < Math.abs(letzter) ? kleiner + 1 : g > Math.abs(letzter) ? 0 : kleiner;
      spitze = Math.max(spitze, g);
      letzter = dx;
      zeiten.push([zeit, dx]);
      if (zeiten.length > 5) zeiten.shift();
      const dauer = zeiten.length > 1 ? zeit - zeiten[0][0] : 0;
      const tempo = dauer > 0 ? zeiten.slice(1).reduce((s, [, d]) => s + d, 0) / dauer * 1000 / RAD_WEG : 0;
      const weg = summe / RAD_WEG;
      if ((kleiner >= 3 && g < spitze * 0.6) || Math.abs(weg) >= 1) { nachlauf = true; tief = g; return { art: 'los', weg, tempo }; }
      return { art: 'folgt', weg, tempo };
    },
    pause: neu,
  };
}
