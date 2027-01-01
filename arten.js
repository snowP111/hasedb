// Purrpose – was sich zählen lässt. Eine weitere Art braucht nur einen Eintrag hier, in der Datenbank ist nichts zu ändern (supabase/umbau-gewohnheiten.sql).
// Der Schlüssel steht so in der Datenbank: 2 bis 20 Kleinbuchstaben, nie umbenennen. Gras steht als einzige Art in rauchtage.
/** ohne = „ohne Bier“ für freie Tage · mehr = Name des Plus-Knopfs · je = Schnitt an Tagen mit · getan = „3× getrunken“ · stueck = Preis je … */
export const ARTEN = {
  gras: { name: 'Gras', ohne: 'ohne Gras', mehr: 'Einmal geraucht', je: 'je Rauchtag', getan: 'geraucht', stueck: 'Preis je Mal' },
  zigaretten: { name: 'Zigaretten', ohne: 'ohne Zigarette', mehr: 'Eine Zigarette mehr', je: 'je Rauchtag', getan: 'geraucht', stueck: 'Preis je Zigarette' },
  bier: { name: 'Bier', ohne: 'ohne Bier', mehr: 'Ein Bier mehr', je: 'je Biertag', getan: 'getrunken', stueck: 'Preis je Bier',
    // Steht dort, solange „ganz aufhören“ gewählt ist (Wortlaut von Lucas)
    hinweis: 'Wenn du täglich viel trinkst, hör nicht von heute auf morgen allein auf. Der Entzug kann gefährlich sein. Sprich vorher mit einer Ärztin oder einem Arzt.' },
};
export const ALLE = Object.keys(ARTEN);

/** Ohne Zeile zählt jeder nur Gras, wie vor v33. wahl: { art: { verfolgt, preis } } */
export const zaehlt = (wahl, art) => { const w = wahl && wahl[art]; return w && typeof w.verfolgt === 'boolean' ? w.verfolgt : art === 'gras'; };
/** Was eine Person verfolgt, in fester Reihenfolge. Nie leer: Haben zwei Geräte zugleich das Letzte ausgeschaltet, gilt Gras. */
export const verfolgte = (wahl) => { const a = ALLE.filter((x) => zaehlt(wahl, x)); return a.length ? a : ['gras']; };
