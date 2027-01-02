/* Purrpose – Laden: macht aus den Antworten der Datenbank den Stand, mit dem die App rechnet. Ohne Oberfläche, Tests: tests/banden-sql.test.mjs, tests/laden.test.mjs
 *
 * Zwei Wege, ein Ergebnis:
 *   ausTabellen  alle Tabellen einzeln, solange supabase/umbau-banden.sql nicht gelaufen ist. Kann weg, sobald es überall gelaufen ist.
 *   ausStand     eine Antwort von stand_laden. Von den anderen kommen 90 Tage, dazu vor und praegt (siehe rauch und aussehen in logik.js).
 * Stand: { tage, mehr: { tage, gewohnheiten, ziele } | null, mehrFehlt, hases, profile, gruppe, zubehoer, snoopSpalte, challenges, challengeFehlt, alleArten,
 *          vor: { Konto: { Art: … } }, praegt: { Konto: … }, bande: { … } | null (keine) | undefined (Umbau fehlt), orteVon: { leute, gruppe } | undefined } */
const je = (zeilen, wert) => Object.fromEntries(zeilen.map((x) => [x.user_id, wert(x)]));
function mitReviews(hases, reviews) {
  const rev = new Map(); for (const x of reviews) { if (!rev.has(x.hase_id)) rev.set(x.hase_id, []); rev.get(x.hase_id).push(x); }
  return hases.map((x) => ({ ...x, reviews: (rev.get(x.id) || []).filter((y) => y.text && y.text.trim()) }));
}

/** t: Zeilen je Tabelle. zubehoer, mehr oder challenges = null: gibt es dort noch nicht */
export function ausTabellen({ hases, reviews, rauchtage, profile, zubehoer, challenges, mehr, ...rest }) {
  const tage = {}; for (const x of rauchtage) (tage[x.user_id] ||= {})[x.datum] = x.anzahl;
  const m = mehr ? { tage: {}, gewohnheiten: {}, ziele: {} } : null;
  if (m) {
    for (const x of mehr.zaehltage) ((m.tage[x.art] ||= {})[x.user_id] ||= {})[x.datum] = x.anzahl;
    for (const x of mehr.gewohnheiten) (m.gewohnheiten[x.user_id] ||= {})[x.art] = { verfolgt: x.verfolgt, preis: x.preis };
    for (const x of mehr.ziele) ((m.ziele[x.user_id] ||= {})[x.art] ||= []).push({ ab: x.ab, ziel: x.ziel, grenze: x.grenze });
  }
  return { mehr: m, mehrFehlt: !m, hases: mitReviews(hases, reviews), tage, profile: je(profile, (x) => x.name), gruppe: je(profile, (x) => x.gruppe),
    snoopSpalte: !!zubehoer, zubehoer: zubehoer ? je(zubehoer, (x) => x.snoop || '') : {}, challenges, vor: {}, praegt: {}, ...rest };
}

/** Was stand_laden beim nächsten Mal weglassen darf */
export const kennt = (basis) => (basis ? { ...Object.fromEntries(Object.entries(basis.personen).map(([p, x]) => [p, x.marke])), sorten: basis.sorten.marke } : {});

/**
 * a = Antwort von stand_laden, basis = was das vorige ausStand geliefert hat, und zwar das, dessen Marken mitgeschickt wurden.
 * Liefert { stand, basis }. null = etwas fehlt, dann ohne Marken neu laden. Wer nicht mehr in der Antwort steht, fällt ganz weg.
 */
export function ausStand(a, basis) {
  const personen = {}, sorten = a.sorten.hases ? a.sorten : basis && basis.sorten.marke === a.sorten.marke ? basis.sorten : null;
  for (const [p, x] of Object.entries(a.personen || {})) {
    personen[p] = 'tage' in x ? x : basis && basis.personen[p] && basis.personen[p].marke === x.marke ? basis.personen[p] : null;
    if (!personen[p]) return null;
  }
  if (!sorten) return null;
  const s = { mehr: { tage: {}, gewohnheiten: {}, ziele: {} }, mehrFehlt: false, hases: mitReviews(sorten.hases, sorten.reviews), tage: {}, profile: {}, gruppe: {}, snoopSpalte: true, zubehoer: {},
    challenges: a.challenges, challengeFehlt: false, alleArten: true, vor: {}, praegt: {}, bande: a.bande || null, orteVon: { leute: Object.keys(personen), gruppe: a.gruppe } };
  for (const [p, x] of Object.entries(personen)) {
    if (x.name !== null) { s.profile[p] = x.name; s.gruppe[p] = x.gruppe; s.zubehoer[p] = x.snoop || ''; }
    for (const [art, t] of Object.entries(x.tage || {})) if (art === 'gras') s.tage[p] = t; else (s.mehr.tage[art] ||= {})[p] = t;
    if (x.vor && x.vor.gras) s.tage[p] ||= {};                                                     // hat Einträge, nur ältere: gehört weiter in den Vergleich
    if (x.gewohnheiten) s.mehr.gewohnheiten[p] = x.gewohnheiten;
    if (x.ziele) s.mehr.ziele[p] = x.ziele;
    if (x.vor) s.vor[p] = x.vor;
    if (x.praegt) s.praegt[p] = x.praegt;
  }
  return { stand: structuredClone(s), basis: { personen, sorten } };   // Kopie: Die App ändert ihren Stand, die Basis muss bleiben, wie der Server sie geschickt hat
}
/** Darf dieser Ort noch zu sehen sein? Für die Orte, die das Gerät sich gemerkt hat */
export const ortSichtbar = (o, uid, orteVon) => !orteVon || !o.user_id || o.user_id === uid || orteVon.gruppe.includes(o.user_id) || (!!o.geteilt && orteVon.leute.includes(o.user_id));
