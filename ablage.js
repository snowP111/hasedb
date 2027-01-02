/* Purrpose – Ablage: gemerkter Stand und wartende Einträge je Konto und Art auf diesem Gerät. Ohne Oberfläche, Tests: tests/ablage.test.mjs, tests/arten.test.mjs
 *
 * hasebau.stand.<Konto>                 letzter Stand vom Server, mit den Rauchtagen (Gras). Darf jederzeit wegfallen.
 * hasebau.artstand.<Konto>.<Art>        dasselbe für die Tage einer weiteren Art
 * hasebau.wahl.<Konto>                  wer was verfolgt, Preise und Ziele
 * hasebau.entwurf.<Konto>               angefangene Reviews und eine neue Sorte. Geht beim Abmelden und bei einem anderen Konto.
 * hasebau.wartet.<Konto>.<Tag>          ein Eintrag je Tag (Gras). Fällt erst weg, wenn der Server ihn bestätigt hat oder jemand ihn verwirft.
 * hasebau.artwartet.<Konto>.<Art>.<Tag> dasselbe für jede weitere Art. Der eigene Anfang ist Absicht: Ein offener Tab mit v32 hielte sie unter
 *                                       „hasebau.wartet.“ für Rauchtage, schickte sie dorthin und löschte sie. Er kennt sie nicht und lässt sie auch beim
 *                                       Abmelden liegen. Sie gehören immer dem Konto im Schlüssel.
 * Aufbau eines wartenden Eintrags:
 *   n        gewünschter Wert (0 = rauchfrei, null = Eintrag entfernen)
 *   basis    Serverwert, auf dem er beruht. Geschrieben wird nur, wenn der dort noch steht.
 *   fest     Wert gesetzt („rauchfrei“, „entfernen“) statt in Schritten gezählt
 *   versuch  { ziel, fest } abgeschickt, Antwort steht aus. Kommt sie nie an, klärt ein Blick auf den Server, ob er angekommen ist.
 *   ohneNetz ohne Netz entstanden oder hängen geblieben: Bei Widerspruch wird gefragt statt gerechnet
 *   konflikt { server } wartet auf die Antwort der Person */
const ENTWURF = 'hasebau.entwurf.';
const STAND = 'hasebau.stand.', WARTET = 'hasebau.wartet.', ARTSTAND = 'hasebau.artstand.', ARTWARTET = 'hasebau.artwartet.', WAHL = 'hasebau.wahl.', ORTE = 'hasedb.karte.orte-', FEIER = 'hasezaehler.feier.', ZIEL = 'hasezaehler.ziel.';
const NETZ = /fetch|network|load failed|timeout|timed out|abort|connection/i;
export const netzFehler = (fehler) => NETZ.test(`${(fehler && fehler.name) || ''} ${(fehler && fehler.message) || ''}`);

// ------------------------------------------------------------------ Gerätespeicher: Er kann gesperrt oder voll sein, dann wirft jeder Zugriff
function speicher(fenster) {
  const s = (f, sonst) => { try { return f(fenster.localStorage); } catch (e) { return sonst; } };
  return {
    lies: (k) => { const t = s((l) => l.getItem(k), null); if (t === null) return null; try { return JSON.parse(t); } catch (e) { return null; } },
    setz: (k, w) => s((l) => { l.setItem(k, JSON.stringify(w)); return true; }, false),
    weg: (k) => s((l) => l.removeItem(k)),
    namen: (anfang) => s((l) => Array.from({ length: l.length }, (_, i) => l.key(i)).filter((k) => k && k.startsWith(anfang)), []),
  };
}
/** Gibt es einen gemerkten Stand? Dann kann die App sofort starten. */
export const hatStand = (fenster, uid) => !!speicher(fenster).lies(STAND + uid);
/** Wartende Einträge anderer Konten, aller Arten: nur die Schlüssel, nie der Inhalt. */
const fremdeNamen = (fenster, uid) => [WARTET, ARTWARTET].flatMap((a) => speicher(fenster).namen(a).filter((k) => !k.startsWith(a + uid + '.')));
export const fremdeEintraege = (fenster, uid) => fremdeNamen(fenster, uid).length;
export function verwirfFremde(fenster, uid) { const s = speicher(fenster); fremdeNamen(fenster, uid).forEach(s.weg); }
/** Alles Gemerkte außer den wartenden Einträgen löschen. ausser = Konto, dessen Daten bleiben. */
export function vergissStaende(fenster, ausser) {
  const s = speicher(fenster);
  for (const a of [STAND, ARTSTAND, WAHL, ORTE, FEIER, ZIEL]) s.namen(a).filter((k) => !ausser || (k !== a + ausser && !k.startsWith(a + ausser + '.'))).forEach(s.weg);
}

/** Angefangene Texte. art: 'sorte' oder 'review.<Sorte>'. Ist der Speicher gesperrt, bleiben sie bis zum Schließen der App. */
const imKopf = new Map();
export function entwuerfe(fenster, uid) {
  const S = speicher(fenster), K = ENTWURF + uid;
  const alle = () => imKopf.get(K) || S.lies(K) || {};
  function sichern(a) {
    if (!Object.keys(a).length) { imKopf.delete(K); S.weg(K); } else if (S.setz(K, a)) imKopf.delete(K); else imKopf.set(K, a);
  }
  return {
    lies: (art) => alle()[art] ?? null,
    setz: (art, wert) => sichern({ ...alle(), [art]: wert }),
    weg: (art) => { const a = { ...alle() }; delete a[art]; sichern(a); },
  };
}
export function vergissEntwuerfe(fenster, ausser) {
  const s = speicher(fenster);
  for (const k of new Set([...s.namen(ENTWURF), ...imKopf.keys()])) if (!ausser || k !== ENTWURF + ausser) { imKopf.delete(k); s.weg(k); }
}

// ------------------------------------------------------------------ Datenbank: schreiben nur, wenn dort noch die Basis steht
/** Gras steht in rauchtage, alles andere mit seiner Art in zaehltage. */
export function verbindung(sb, uid, art = 'gras') {
  const nur = art === 'gras' ? { user_id: uid } : { user_id: uid, art }, T = () => sb.from(art === 'gras' ? 'rauchtage' : 'zaehltage');
  function fehler({ error, status }) {
    if (!status || status >= 500 || status === 408 || status === 429) return { fehler: 'netz' };       // vielleicht trotzdem angekommen
    if (status === 401 || error.code === '42501') return { fehler: 'sitzung' };
    return { fehler: 'nein', text: error.message };
  }
  const sicher = async (f) => { try { return await f(); } catch (e) { return { fehler: 'netz' }; } };
  return {
    async sitzung() { try { const { data } = await sb.auth.getSession(); return data.session ? data.session.user.id : null; } catch (e) { return null; } },
    hole: (tag) => sicher(async () => { const r = await T().select('anzahl').match(nur).eq('datum', tag); return r.error ? fehler(r) : { wert: r.data.length ? r.data[0].anzahl : null }; }),
    /** { ok } geschrieben, { nichts } dort steht etwas anderes als die Basis */
    schreibe: (tag, basis, ziel) => sicher(async () => {
      const r = await (basis === null ? T().insert({ ...nur, datum: tag, anzahl: ziel })
        : (ziel === null ? T().delete() : T().update({ anzahl: ziel })).match(nur).eq('datum', tag).eq('anzahl', basis)).select('datum');
      if (r.error) return r.error.code === '23505' ? { nichts: true } : fehler(r);
      return r.data.length ? { ok: true } : { nichts: true };
    }),
  };
}

// ------------------------------------------------------------------ Ablage eines Kontos für eine Art
const HOECHSTENS = 200;   // wie die Prüfregel der Datenbank
/**
 * wechsel(): Anzeige hat sich geändert · melde(text, ms)
 * erledigt(tag, wert): sicher auf dem Server oder auf dem Gerät. wert undefined = verworfen oder zu klären
 */
export function ablage({ uid, art = 'gras', db, fenster, wechsel = () => {}, melde = () => {}, erledigt = () => {}, jetzt = Date.now }) {
  const gras = art === 'gras', VOR = gras ? WARTET + uid + '.' : `${ARTWARTET}${uid}.${art}.`, MEIN = gras ? STAND + uid : `${ARTSTAND}${uid}.${art}`;
  const S = speicher(fenster), online = () => fenster.navigator.onLine !== false;
  const fluechtig = new Map();      // Einträge, die der Speicher nicht nimmt: nur mit Netz, gehen direkt raus
  const bekannt = new Map();        // Tag → { wert, nr }: jünger als ein Laden, das vorher begann
  let server = {}, daten = null, zeit = 0, nr = 0, angewandt = 0, zu = false, zuletzt = '';

  const gueltig = (e) => !!e && typeof e === 'object' && [e.n, e.basis].every((x) => x === null || (Number.isInteger(x) && x >= 0));
  const lies = (k) => { const e = fluechtig.get(k) || S.lies(VOR + k); return gueltig(e) ? { ...e } : null; };
  const namen = () => [...new Set([...S.namen(VOR).map((k) => k.slice(VOR.length)), ...fluechtig.keys()])].sort();
  const alle = () => namen().map((k) => [k, lies(k)]).filter((x) => x[1]);
  const amServer = (k) => (k in server ? server[k] : null);

  /** Einträge gehen vor: Ist kein Platz, weicht zuerst der gemerkte Stand. */
  function merke(k, e) {
    if (S.setz(VOR + k, e)) { fluechtig.delete(k); return true; }
    for (const a of [STAND, ARTSTAND, ORTE]) S.namen(a).forEach(S.weg);
    if (S.setz(VOR + k, e)) { fluechtig.delete(k); return true; }
    fluechtig.set(k, e); return false;
  }
  function entferne(k) { fluechtig.delete(k); S.weg(VOR + k); }
  function standSichern() { if (zu || !daten) return; if (!S.setz(MEIN, { zeit, daten: { ...daten, tage: { ...daten.tage, [uid]: server } } })) S.weg(MEIN); }
  function weiss(k, wert) { if (wert === null) delete server[k]; else server[k] = wert; bekannt.set(k, { wert, nr: ++nr }); }

  /** Eigene Tage: Serverstand, darüber alles, was wartet. Bei Widerspruch gilt der Serverwert. */
  function tage() {
    const t = { ...server };
    for (const [k, e] of alle()) if (!e.konflikt) { if (e.n === null) delete t[k]; else t[k] = e.n; }
    return t;
  }
  const wartend = () => alle().filter(([, e]) => e.ohneNetz && !e.konflikt).map(([k]) => k);
  const konflikte = () => alle().filter(([, e]) => e.konflikt).map(([k, e]) => ({ tag: k, hier: e.n, dort: e.konflikt.server }));
  const bild = () => JSON.stringify([Object.entries(tage()).sort(), wartend(), konflikte()]);
  function abgleich() { if (zu) return; const b = bild(); if (b !== zuletzt) { zuletzt = b; wechsel(); } }

  /** tat: { schritt: 1 | -1 } oder { wert: 0 | null }. Liefert 'frage', wenn der Tag erst zu klären ist. */
  function eintragen(k, tat) {
    if (zu) return '';
    const alt = lies(k); if (alt && alt.konflikt) return 'frage';
    const da = alt ? alt.n : amServer(k); if ((tat.schritt < 0 && !da) || (tat.schritt > 0 && da >= HOECHSTENS)) return '';
    const e = alt || { n: da, basis: da, fest: false, ohneNetz: false, seit: jetzt() };
    e.n = tat.schritt ? (da || 0) + tat.schritt : tat.wert;
    if (!tat.schritt) e.fest = true;
    if (!online()) e.ohneNetz = true;
    if (!e.versuch && e.n === e.basis) { entferne(k); abgleich(); erledigt(k); return ''; }     // hin und zurück
    if (!merke(k, e) && !online()) { fluechtig.delete(k); melde('Keine Verbindung und kein Speicher, nicht gespeichert.', 5000); abgleich(); erledigt(k); return ''; }
    abgleich();
    if (online()) senden(); else erledigt(k, e.n);
    return '';
  }

  // ---------------------------------------------------------------- Senden: der Reihe nach, über alle Tabs nur einer
  let laeuft = null, nochmal = false;
  function senden() {
    if (zu) return Promise.resolve();
    nochmal = true;
    return laeuft = laeuft || sperre(async () => { while (nochmal && !zu) { nochmal = false; await runde(); } }).catch(() => {}).finally(() => { laeuft = null; if (nochmal && !zu) senden(); });
  }
  const sperre = (f) => { const l = fenster.navigator.locks; return l ? l.request('hasebau-senden-' + uid + (gras ? '' : '.' + art), f) : f(); };
  async function runde() {
    const offen = alle().filter(([, e]) => !e.konflikt).sort((a, b) => (a[1].seit || 0) - (b[1].seit || 0)).map(([k]) => k);
    if (!offen.length) return;
    // Nie unter einem anderen Konto: Wer angemeldet ist, wird vor jedem Tag geprüft (die Rechte der Datenbank prüfen es noch einmal)
    for (let i = 0; i < offen.length; i++) {
      const darf = online() && (await db.sitzung()) === uid;
      if (zu) return;
      if (!darf || !(await tag(offen[i]))) { offen.slice(i).forEach(haengt); break; }
    }
    standSichern(); abgleich();
  }
  /** Kein Netz: Der Eintrag bleibt liegen. Nimmt ihn auch der Speicher nicht, springt die Zahl zurück. */
  function haengt(k) {
    const e = lies(k); if (!e || e.konflikt) return;
    const neu = !e.ohneNetz; e.ohneNetz = true;
    if (!merke(k, e)) { entferne(k); melde('Keine Verbindung und kein Speicher, nicht gespeichert.', 5000); erledigt(k); } else if (neu) erledigt(k, e.n);
  }
  const zurueck = (e) => { if (e.versuch) { e.fest = e.fest || e.versuch.fest; e.versuch = null; } };
  function angekommen(k, e, s) {
    weiss(k, s); e.basis = s; e.versuch = null;
    if (e.n === s) { standSichern(); entferne(k); erledigt(k, s); } else merke(k, e);             // erst der Stand, dann weg: Dazwischen geht nichts verloren
  }
  /** Ein anderes Gerät war dran und der Eintrag entstand ohne Netz. */
  function widerspruch(k, e, s) {
    if (e.n === s) { angekommen(k, e, s); return; }
    e.konflikt = { server: s }; merke(k, e); erledigt(k);
  }
  /** Mit Netz, aber auf veraltetem Stand getippt: Schritte gelten ab dem Serverwert, ein gesetzter Wert überschreibt nichts Fremdes. */
  function nachziehen(k, e, s) {
    const d = e.n === null ? 0 : e.n - (e.basis || 0);
    if (e.fest ? s !== null && s !== e.n : s === null && d <= 0) { entferne(k); erledigt(k); melde('Stand aktualisiert, nichts geändert', 4000); return; }
    if (!e.fest) e.n = Math.max(0, (s || 0) + d);
    e.basis = s; melde('Stand aktualisiert');
    if (e.n === s) angekommen(k, e, s); else merke(k, e);
  }
  /** Einen Tag schicken. false = kein Netz, der Rest wartet. */
  async function tag(k) {
    for (let i = 0; i < 8; i++) {
      let e = lies(k); if (!e || e.konflikt) return true;
      if (e.versuch) {                                                                              // Antwort fehlte: Steht der Wert schon dort, war er angekommen
        const r = await db.hole(k); if (r.fehler) return false;
        e = lies(k); if (zu || !e || !e.versuch) return true;
        if (r.wert === e.versuch.ziel) { angekommen(k, e, r.wert); continue; }
        zurueck(e); weiss(k, r.wert);
        if (r.wert !== e.basis) { widerspruch(k, e, r.wert); return true; }
      }
      if (e.n === e.basis) { angekommen(k, e, e.basis); return true; }
      const ziel = e.n; e.versuch = { ziel, fest: !!e.fest }; e.fest = false; merke(k, e);
      const r = await db.schreibe(k, e.basis, ziel);
      e = lies(k); if (zu) return true;
      if (!e || !e.versuch) { if (r.ok) weiss(k, ziel); return true; }
      if (r.ok) { angekommen(k, e, ziel); continue; }
      if (r.fehler === 'netz') return false;
      if (r.fehler) {
        zurueck(e);
        if (r.fehler === 'sitzung' || e.ohneNetz) { merke(k, e); if (r.fehler === 'sitzung') return false; } else { entferne(k); erledigt(k); }
        melde('Nicht gespeichert: ' + r.text, 5000); return true;
      }
      const h = await db.hole(k); e = lies(k); if (zu || !e) return true;
      zurueck(e);
      if (h.fehler) { merke(k, e); return false; }
      weiss(k, h.wert);
      if (h.wert === e.basis) merke(k, e); else if (e.ohneNetz) { widerspruch(k, e, h.wert); return true; } else nachziehen(k, e, h.wert);
    }
    return false;                                                                                   // kommt nicht durch: später noch einmal
  }

  return {
    eintragen, senden, tage, wartend, konflikte, abgleich,
    anzahl: () => alle().length,
    beginn: () => ++nr,
    /** Neuer Stand vom Server, seit = beginn() vor dem Laden. false = ein jüngerer gilt schon. */
    neuerStand(d, seit) {
      if (zu || seit < angewandt) return false;
      angewandt = seit; server = { ...(d.tage[uid] || {}) }; daten = d; zeit = jetzt();
      for (const [k, b] of bekannt) if (b.nr > seit) { if (b.wert === null) delete server[k]; else server[k] = b.wert; } else bekannt.delete(k);
      for (const [k, e] of alle()) if (e.konflikt) { const s = amServer(k); if (s === e.n) entferne(k); else if (s !== e.konflikt.server) { e.konflikt = { server: s }; merke(k, e); } }
      standSichern(); zuletzt = bild(); return true;
    },
    /** Gemerkter Stand { zeit, daten } oder null */
    gemerkt() {
      const g = S.lies(MEIN); if (!g || !g.daten || !g.daten.tage || !g.zeit) return null;
      if (!daten) { daten = g.daten; zeit = g.zeit; server = { ...(daten.tage[uid] || {}) }; zuletzt = bild(); }
      return g;
    },
    /** Antwort auf die Rückfrage. gesehen = Serverwert, den die Person dabei sah. */
    antwort(k, hier, gesehen) {
      const e = lies(k); if (!e || !e.konflikt) return Promise.resolve();
      if (hier) { e.konflikt = null; e.basis = gesehen; e.fest = true; e.ohneNetz = true; merke(k, e); } else entferne(k);
      abgleich(); return hier ? senden() : Promise.resolve();
    },
    /** Ein anderer Tab hat etwas geändert. */
    andererTab(schluessel) { if (schluessel === null || schluessel.startsWith(VOR)) abgleich(); },
    /** Abmelden: Danach schreibt diese Ablage nichts mehr. */
    vergessen() { zu = true; fluechtig.clear(); S.namen(VOR).forEach(S.weg); vergissStaende(fenster); vergissEntwuerfe(fenster); },
  };
}

// ------------------------------------------------------------------ Alle Arten eines Kontos zusammen. Jede Art hat ihre eigene Ablage, gerechnet wird nie über Arten hinweg
/**
 * arten: ['gras', …], db(art) = verbindung je Art. Die Rückrufe wie bei ablage(), mit der Art am Ende.
 * Ein Stand vom Server ist { …, tage, mehr }: tage = Rauchtage, mehr = null (Tabellen fehlen) oder { tage: { art: { Konto: … } }, gewohnheiten, ziele }.
 */
export function ablagen({ arten, uid, db, fenster, wechsel = () => {}, melde = () => {}, erledigt = () => {}, jetzt }) {
  const S = speicher(fenster), m = new Map(arten.map((art) => [art, ablage({ uid, art, db: db(art), fenster, ...(jetzt && { jetzt }),
    wechsel: () => wechsel(art), melde: (t, ms) => melde(t, ms, art), erledigt: (k, w) => erledigt(k, w, art) })]));
  const gras = m.get('gras'), andere = arten.filter((a) => a !== 'gras'), alle = [...m.values()];
  return {
    je: (art) => m.get(art),
    senden: () => Promise.all(alle.map((a) => a.senden())),
    anzahl: () => alle.reduce((n, a) => n + a.anzahl(), 0),
    wartend: () => arten.flatMap((art) => m.get(art).wartend().map((tag) => ({ art, tag }))),
    konflikte: () => arten.flatMap((art) => m.get(art).konflikte().map((x) => ({ art, ...x }))),
    /** Eigene Tage aller weiteren Arten, mit allem, was wartet */
    mehrTage: () => Object.fromEntries(andere.map((art) => [art, m.get(art).tage()])),
    beginn: () => new Map(arten.map((art) => [art, m.get(art).beginn()])),
    neuerStand(d, seit) {
      const { mehr, ...rest } = d;
      if (!gras.neuerStand(rest, seit.get('gras'))) return false;
      if (!mehr) { S.weg(WAHL + uid); return true; }
      for (const art of andere) m.get(art).neuerStand({ tage: mehr.tage[art] || {} }, seit.get(art));
      if (!S.setz(WAHL + uid, { gewohnheiten: mehr.gewohnheiten, ziele: mehr.ziele })) S.weg(WAHL + uid);
      return true;
    },
    gemerkt() {
      const g = gras.gemerkt(); if (!g) return null;
      const w = S.lies(WAHL + uid), tage = {};
      for (const art of andere) { const a = m.get(art).gemerkt(); if (a) tage[art] = a.daten.tage; }
      return { zeit: g.zeit, daten: { ...g.daten, mehr: w && w.gewohnheiten && w.ziele ? { tage, ...w } : null } };
    },
    andererTab: (schluessel) => alle.forEach((a) => a.andererTab(schluessel)),
    vergessen: () => alle.forEach((a) => a.vergessen()),
  };
}
