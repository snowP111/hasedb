/*
 * HaseDB – Logik ohne Oberfläche (aus der Java-Version übertragen: Terpene, HaseFilter,
 * Statistik, RauchStatistik) plus Vergleich zweier Personen. Testbar mit Node.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- Datum (immer lokal, nie UTC)
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ausIso = (t) => { const [j, m, d] = t.split('-').map(Number); return new Date(j, m - 1, d); };
  const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const heute = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };

  // ---------------------------------------------------------------- Terpene
  const VARIANTEN = { caryopyllen: 'Caryophyllen', mycren: 'Myrcen' };
  /** "ß-Caryophyllen" → "Caryophyllen", "a-2-Pinen" → "Pinen", "Limonene" → "Limonen" */
  function normalisiere(t) {
    if (t == null) return '';
    let n = String(t).trim().replace(/^(?:[αβßaAbBdDlL](?:-\d+)?-)+/, '').trim();
    if (!n) return '';
    if (n.toLowerCase().endsWith('ene')) n = n.slice(0, -1);
    const k = n.toLowerCase();
    if (VARIANTEN[k]) return VARIANTEN[k];
    return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
  }
  function terpenListe(text) {
    const s = new Set();
    for (const teil of String(text || '').split(/[,;/]/)) { const n = normalisiere(teil); if (n) s.add(n); }
    return [...s];
  }

  // ---------------------------------------------------------------- Filter (leer/null = egal)
  /** f = { name, thcMin, thcMax, terpene:[…] (alle müssen enthalten sein), bestrahlt: true|false|null, mitReview: true|false|null } */
  function passt(h, f) {
    if (f.name && !h.name.toLowerCase().includes(f.name.trim().toLowerCase())) return false;
    if (f.thcMin != null && h.thc < f.thcMin - 1e-9) return false;
    if (f.thcMax != null && h.thc > f.thcMax + 1e-9) return false;
    if (f.bestrahlt != null && !!h.bestrahlt !== f.bestrahlt) return false;
    if (f.mitReview != null && hatReview(h) !== f.mitReview) return false;
    if (f.terpene && f.terpene.length) { const l = terpenListe(h.terpene); if (!f.terpene.every((t) => l.includes(t))) return false; }
    return true;
  }
  const hatReview = (h) => (h.reviews || []).some((r) => r.text && r.text.trim());

  // ---------------------------------------------------------------- Statistik
  function statistik(hases) {
    const thc = hases.map((h) => h.thc).sort((a, b) => a - b), n = thc.length;
    const median = n ? (n % 2 ? thc[(n - 1) / 2] : (thc[n / 2 - 1] + thc[n / 2]) / 2) : 0;
    const zaehler = {};
    for (const h of hases) for (const t of terpenListe(h.terpene)) zaehler[t] = (zaehler[t] || 0) + 1;
    const terpene = Object.entries(zaehler).map(([name, wert]) => ({ name, wert }))
      .sort((a, b) => b.wert - a.wert || a.name.localeCompare(b.name, 'de'));
    return {
      anzahl: n, leer: n === 0,
      schnitt: n ? thc.reduce((a, b) => a + b, 0) / n : 0, median, min: n ? thc[0] : 0, max: n ? thc[n - 1] : 0,
      bestrahlt: hases.filter((h) => h.bestrahlt).length,
      mitReview: hases.filter(hatReview).length,
      terpene,
      top: hases.slice().sort((a, b) => b.thc - a.thc).slice(0, 5).map((h) => ({ name: h.name, wert: h.thc })),
    };
  }
  /** THC-Werte in Bereiche der Breite schritt (z. B. "22–24"). */
  function thcVerteilung(hases, schritt) {
    if (!hases.length) return [];
    const s = statistik(hases), start = Math.floor(s.min / schritt) * schritt, ende = Math.floor(s.max / schritt) * schritt;
    const b = new Map();
    for (let v = start; v <= ende + 1e-9; v += schritt) b.set(Math.round(v / schritt), 0);
    for (const h of hases) { const k = Math.floor(h.thc / schritt + 1e-9); b.set(k, (b.get(k) || 0) + 1); }
    return [...b.entries()].map(([k, wert]) => ({ name: `${Math.round(k * schritt)}–${Math.round(k * schritt + schritt)}`, wert }));
  }

  // ---------------------------------------------------------------- Smoke-Counter
  // tage: { "2026-11-20": 0 (rauchfrei) | n (n-mal geraucht) }; fehlender Tag = nicht eingetragen
  // vor: { bis, serie, rekord, woche } = was vor diesen Tagen liegt, zusammengefasst (stand_laden in umbau-banden.sql). In tage steht dann nichts bis einschließlich bis.
  // Das Ergebnis ist dasselbe wie mit allen Einträgen, nur monat() und eingetragen kennen bloß die Tage, die da sind
  function rauch(tage, h, vor) {
    h = h || heute();
    const hIso = iso(h);
    const sortiert = Object.keys(tage).sort();
    function aktuelleSerie() {
      const w = tage[hIso];
      if (w > 0) return 0;
      let d = w == null ? plusTage(h, -1) : h, n = 0;
      while (tage[iso(d)] === 0) { n++; d = plusTage(d, -1); }
      return vor && iso(d) === vor.bis ? n + vor.serie : n;
    }
    function laengsteSerie() {
      let best = vor ? vor.rekord : 0, akt = vor ? vor.serie : 0, vorher = akt ? ausIso(vor.bis) : null;
      for (const k of sortiert) {
        if (tage[k] === 0) {
          const d = ausIso(k);
          akt = vorher && iso(plusTage(vorher, 1)) === k ? akt + 1 : 1;
          if (akt > best) best = akt;
          vorher = d;
        } else { akt = 0; vorher = null; }
      }
      return best;
    }
    function monat(j, m) { // m: 0–11
      const pre = `${j}-${String(m + 1).padStart(2, '0')}-`;
      const werte = sortiert.filter((k) => k.startsWith(pre)).map((k) => tage[k]);
      const letzter = new Date(j, m + 1, 0);
      const ende = letzter > h ? h : letzter;
      const bisher = ende < new Date(j, m, 1) ? 0 : ende.getDate();
      return {
        rauchfrei: werte.filter((a) => a === 0).length, geraucht: werte.filter((a) => a > 0).length,
        einheiten: werte.reduce((a, b) => a + b, 0), offen: Math.max(0, bisher - werte.length),
      };
    }
    const rauchWerte = sortiert.map((k) => tage[k]).filter((a) => a > 0);
    function letzteTage(n) {
      const out = [];
      for (let i = n - 1; i >= 0; i--) { const d = plusTage(h, -i), k = iso(d); out.push({ datum: d, iso: k, anzahl: tage[k] === undefined ? null : tage[k] }); }
      return out;
    }
    function proWochentag() { // Montag zuerst
      const v = vor ? vor.woche.slice() : [0, 0, 0, 0, 0, 0, 0];
      for (const k of sortiert) v[(ausIso(k).getDay() + 6) % 7] += tage[k];
      return v;
    }
    return {
      heuteEingetragen: tage[hIso] !== undefined, heute: tage[hIso],
      serie: aktuelleSerie(), rekord: laengsteSerie(), monat,
      eingetragen: sortiert.length,
      schnittProRauchtag: rauchWerte.length ? rauchWerte.reduce((a, b) => a + b, 0) / rauchWerte.length : 0,
      letzteTage, proWochentag,
    };
  }

  /**
   * Vergleich zweier (oder mehr) Personen über die letzten n Tage.
   * personen: [{ id, name, tage, vor }] → { tage:[{iso, werte:[…]}], summen:[…], rauchfrei:[…], serien:[…], rekorde:[…] }
   */
  function vergleich(personen, n, h) {
    h = h || heute();
    const r = personen.map((p) => rauch(p.tage, h, p.vor));
    const je = r.map((x) => x.letzteTage(n)), tage = je[0] ? je[0].map((t, i) => ({ iso: t.iso, datum: t.datum, werte: je.map((x) => x[i].anzahl) })) : [];   // je Person einmal, sonst rechnet die App bei 50 Personen Sekunden
    const summen = personen.map((_, pi) => tage.reduce((a, t) => a + (t.werte[pi] || 0), 0));
    const rauchfrei = personen.map((_, pi) => tage.filter((t) => t.werte[pi] === 0).length);
    const eingetragen = personen.map((_, pi) => tage.filter((t) => t.werte[pi] !== null).length);
    return { tage, summen, rauchfrei, eingetragen, serien: r.map((x) => x.serie), rekorde: r.map((x) => x.rekord), wochentage: r.map((x) => x.proWochentag()) };
  }

  // ---------------------------------------------------------------- Rückblick auf einen Monat (Bild: rueckblick.js)
  /**
   * m: 0–11. Zählt nur Einträge dieses Monats bis h, die Serie endet an den Monatsgrenzen.
   * vormonat: null ohne Einträge dort, sonst { monat, rauchfrei }. Beim laufenden Monat nur bis zum selben Tag
   * (gestern, solange heute offen ist), sonst stünde ein halber Monat gegen einen ganzen.
   */
  function rueckblick(tage, j, m, h) {
    h = h || heute();
    const hIso = iso(h), erster = new Date(j, m, 1), laenge = new Date(j, m + 1, 0).getDate(), laufend = j === h.getFullYear() && m === h.getMonth();
    const felder = [];
    let rauchfrei = 0, geraucht = 0, offen = 0, serie = 0, lauf = 0;
    for (let d = 1; d <= laenge; d++) {
      const k = iso(new Date(j, m, d)), a = k > hIso ? undefined : tage[k];
      const art = k > hIso ? 'zukunft' : a === undefined ? 'offen' : a === 0 ? 'frei' : 'rauch';
      if (art === 'frei') { rauchfrei++; lauf++; if (lauf > serie) serie = lauf; } else lauf = 0;
      if (art === 'rauch') geraucht++; else if (art === 'offen') offen++;
      felder.push(art);
    }
    const davor = new Date(j, m - 1, 1), davorLaenge = new Date(j, m, 0).getDate();
    const bis = laufend ? Math.min(davorLaenge, tage[hIso] === undefined ? h.getDate() - 1 : h.getDate()) : davorLaenge;
    let eintraege = 0, frei = 0;
    for (let d = 1; d <= bis; d++) { const a = tage[iso(new Date(davor.getFullYear(), davor.getMonth(), d))]; if (a !== undefined) { eintraege++; if (a === 0) frei++; } }
    return {
      jahr: j, monat: m, laufend, leer: !(rauchfrei + geraucht), rauchfrei, geraucht, offen, serie, felder,
      versatz: (erster.getDay() + 6) % 7, vormonat: eintraege ? { monat: davor.getMonth(), rauchfrei: frei } : null,
    };
  }

  // ---------------------------------------------------------------- Scrollstand der Reiter
  /** Gemerkte Scrollstelle { y, zeit, tag }: gilt 10 Minuten und nur am selben Tag, sonst oben. */
  function stelle(s, jetzt, tag) { return s && s.tag === tag && jetzt - s.zeit < 10 * 60000 ? s.y : 0; }

  // ---------------------------------------------------------------- Ziel je Art
  // ziele: [{ ab, ziel: 'aufhoeren' | 'hoechstens' | 'keins', grenze }]. Jeder Tag zählt nach dem Ziel, das an ihm galt.
  /** Grenze an einem Tag: 0 = ganz aufhören, n = höchstens n, null = kein Ziel. */
  function grenzeAm(ziele, k) {
    let z = null;
    for (const x of ziele || []) if (x.ab <= k && (!z || x.ab > z.ab)) z = x;
    return !z || z.ziel === 'keins' ? null : z.ziel === 'aufhoeren' ? 0 : z.grenze;
  }
  /** 'geschafft' | 'drueber' | 'offen' (kein Eintrag, oder heute noch unter der Grenze) | '' (kein Ziel). Heute steht bei „höchstens“ erst fest, wenn der Tag vorbei ist. */
  function zielTag(tage, ziele, k, hIso) {
    const g = grenzeAm(ziele, k), n = tage[k];
    if (g === null) return '';
    if (n === undefined) return 'offen';
    if (n > g) return 'drueber';
    return k >= hIso && g > 0 ? 'offen' : 'geschafft';
  }
  /** Geschaffte Tage in Folge. Ein fehlender Eintrag unterbricht wie bei der freien Serie, nur heute darf noch offen sein. */
  function zielSerie(tage, ziele, h) {
    h = h || heute();
    const hIso = iso(h), ab = (ziele || []).map((z) => z.ab).sort()[0], wie = (d) => zielTag(tage, ziele, iso(d), hIso);
    let serie = 0, rekord = 0;
    if (ab) for (let d = ausIso(ab); iso(d) <= hIso; d = plusTage(d, 1)) {
      const w = wie(d);
      if (w === 'geschafft') serie++; else if (!(w === 'offen' && iso(d) === hIso)) serie = 0;
      if (serie > rekord) rekord = serie;
    }
    return { serie, rekord };
  }

  // ---------------------------------------------------------------- Nach Mitternacht
  /** Von 0 bis 5 Uhr lässt sich noch für gestern zählen. Liefert gestern oder '' */
  function nochGestern(jetzt) { return jetzt.getHours() < 5 ? iso(plusTage(jetzt, -1)) : ''; }

  // ---------------------------------------------------------------- Vergessene Tage
  /** Tage ohne Eintrag in den letzten 7 Tagen vor heute, älteste zuerst. Vor dem allerersten Eintrag fehlt nichts. */
  function offeneTage(tage, h) {
    h = h || heute();
    const erster = Object.keys(tage).sort()[0], offen = [];
    for (let i = 7; i >= 1 && erster; i--) { const k = iso(plusTage(h, -i)); if (k > erster && tage[k] === undefined) offen.push(k); }
    return offen;
  }

  // ---------------------------------------------------------------- Rückgängig
  /**
   * alt = Wert vor der Änderung, neu = danach (undefined = kein Eintrag), jetzt = Wert beim Antippen. tat wie in ablage.eintragen.
   * Liefert die Gegen-Änderung oder null, wenn dort inzwischen etwas anderes steht.
   * Schritte werden als Gegenschritt zurückgenommen: So bleibt erhalten, was ein anderes Gerät dazugezählt hat.
   */
  function gegenTat(tat, alt, neu, jetzt) {
    if (tat.schritt && (alt !== undefined || jetzt !== neu)) return { schritt: -tat.schritt };
    return jetzt === neu ? { wert: alt === undefined ? null : alt } : null;
  }

  /** Rauchtage als Tabelle für Excel und Numbers (deutsch: Semikolon). */
  const rauchtageCsv = (tage) => ['Datum;Anzahl', ...Object.keys(tage).sort().map((k) => `${k};${tage[k]}`)].join('\r\n') + '\r\n';

  /** Dasselbe mit allen Arten. arten: [{ name, tage }], nie zusammengezählt. */
  const eintraegeCsv = (arten) => ['Datum;Art;Anzahl', ...arten.flatMap((a) => Object.keys(a.tage).map((k) => [k, a.name, a.tage[k]])).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((z) => z.join(';'))].join('\r\n') + '\r\n';

  /** Inhalt der Sicherung. mehr = { zaehltage: { art: tage }, gewohnheiten: { art: … }, ziele: { art: […] } }, nur Eigenes. Felder einzeln gewählt, damit nie eine fremde Kennung oder ein fremdes Review hineinrutscht. */
  function sicherung({ uid, name, tage, hases, orte, stand, mehr }) {
    return {
      app: 'Purrpose', stand, name,
      rauchtage: Object.keys(tage).sort().map((datum) => ({ datum, anzahl: tage[datum] })),
      ...(mehr && {
        zaehltage: Object.keys(mehr.zaehltage).flatMap((art) => Object.keys(mehr.zaehltage[art]).sort().map((datum) => ({ datum, art, anzahl: mehr.zaehltage[art][datum] }))),
        gewohnheiten: Object.keys(mehr.gewohnheiten).map((art) => ({ art, verfolgt: mehr.gewohnheiten[art].verfolgt, preis: mehr.gewohnheiten[art].preis ?? null })),
        ziele: Object.keys(mehr.ziele).flatMap((art) => mehr.ziele[art].map((z) => ({ art, ab: z.ab, ziel: z.ziel, grenze: z.grenze ?? null }))),
      }),
      sorten: hases.map((h) => ({ id: h.id, name: h.name, thc: h.thc, terpene: h.terpene, bestrahlt: !!h.bestrahlt })),
      reviews: hases.flatMap((h) => (h.reviews || []).filter((r) => r.user_id === uid).map((r) => ({ sorte_id: h.id, sorte: h.name, text: r.text, geaendert: r.geaendert }))),
      orte: orte.filter((o) => o.user_id === uid).map((o) => ({ name: o.name, kategorie: o.kategorie, notiz: o.notiz || '', lat: o.lat, lon: o.lon, geteilt: !!o.geteilt, erstellt: o.erstellt })),
    };
  }

  // ---------------------------------------------------------------- Laden in Seiten
  /**
   * Supabase liefert je Abfrage höchstens 1000 Zeilen. abfrage(von, bis) → { data, error, count } mit fester Sortierung.
   * Weiter um so viele Zeilen, wie wirklich kamen (die Grenze kann auch niedriger eingestellt sein).
   */
  async function alleZeilen(abfrage, je) {
    je = je || 1000;
    const data = [];
    for (;;) {
      const r = await abfrage(data.length, data.length + je - 1);
      if (r.error) return { data: null, error: r.error };
      data.push(...r.data);
      if (!r.data.length || (r.count != null && data.length >= r.count)) return { data, error: null };
    }
  }

  // ---------------------------------------------------------------- Challenge (Regeln: STAND.md, Rechte: supabase/umbau-challenge.sql)
  const BERLIN = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit' });
  /** Zeitpunkt → Tag und Stunde in Berlin, egal wo das Gerät gerade ist. */
  function berlin(jetzt) {
    const t = Object.fromEntries(BERLIN.formatToParts(jetzt || new Date()).map((x) => [x.type, x.value]));
    return { tag: `${t.year}-${t.month}-${t.day}`, stunde: +t.hour };
  }
  const plusIso = (t, n) => iso(plusTage(ausIso(t), n));
  /**
   * Stand einer Challenge. c: { beginn, dauer }, teilnehmer: [{ id, name, tage }], jetzt: Date
   * phase: geplant | laeuft | auswertung (letzter Tag vorbei, bis 12:00 nachtragen) | beendet
   * reihe: sortiert nach rauchfreien Tagen, dann weniger ohne Eintrag, dann weniger geraucht; Gleiche teilen sich den Platz.
   * gewinner: alle auf Platz 1, aber erst wenn sie beendet ist.
   */
  function challenge(c, teilnehmer, jetzt) {
    const { tag, stunde } = berlin(jetzt), ende = plusIso(c.beginn, c.dauer - 1), folgetag = plusIso(ende, 1);
    const phase = tag < c.beginn ? 'geplant' : tag <= ende ? 'laeuft' : tag === folgetag && stunde < 12 ? 'auswertung' : 'beendet';
    const tage = [];
    for (let i = 0; i < c.dauer; i++) { const t = plusIso(c.beginn, i); if (t > tag) break; tage.push(t); }
    const reihe = teilnehmer.map((p) => {
      const r = { id: p.id, name: p.name, frei: 0, fehlt: 0, geraucht: 0, heuteOffen: false };
      for (const t of tage) {
        const a = p.tage[t];
        if (a === undefined || a === null) { if (t === tag) r.heuteOffen = true; else r.fehlt++; } else if (a === 0) r.frei++; else r.geraucht += a;
      }
      return r;
    });
    const rang = (a, b) => b.frei - a.frei || a.fehlt - b.fehlt || a.geraucht - b.geraucht;
    reihe.sort((a, b) => rang(a, b) || a.name.localeCompare(b.name, 'de'));
    reihe.forEach((r, i) => { r.platz = !i ? 1 : reihe[i - 1].platz + (rang(reihe[i - 1], r) ? 1 : 0); });   // 1, 2, 2, 3: Nach einem Gleichstand geht es mit der nächsten Zahl weiter
    return { phase, tagNr: tage.length, dauer: c.dauer, ende, heute: tag, mitmachen: tag <= c.beginn, reihe, gewinner: phase === 'beendet' ? reihe.filter((r) => r.platz === 1) : [] };
  }

  // Meilensteine für den Kater: 3, 7, 14, 30, 50, 100, danach alle 50 Tage; neuer Rekord ab 3 Tagen
  const MEILENSTEINE = [3, 7, 14, 30, 50, 100];
  const istMeilenstein = (n) => MEILENSTEINE.includes(n) || (n > 100 && n % 50 === 0);
  /** Was ist beim Wechsel von serieVorher auf serieNachher zu feiern? null | { art: 'rekord' | 'meilenstein', tage } */
  function feier(serieVorher, serieNachher, rekordVorher) {
    if (!(serieNachher > serieVorher)) return null;
    if (serieNachher > rekordVorher && serieNachher >= 3 && rekordVorher > 0) return { art: 'rekord', tage: serieNachher };
    if (istMeilenstein(serieNachher)) return { art: 'meilenstein', tage: serieNachher };
    return null;
  }

  /**
   * Haltung des Katers, aus allen gezählten Arten (Regeln: DESIGN.md). arten: [{ tage, ziele }], tag = Tag, für den gerade gezählt wird
   * Schlafen heißt nur: Nacht (22 bis 5 Uhr) und alles eingetragen, oder gar keine Daten.
   */
  function haltung(arten, tag, jetzt, feiert) {
    if (!arten.some((a) => Object.keys(a.tage).length)) return 'schlaf';
    if (feiert) return 'feiert';
    const h = jetzt.getHours(), voll = (k) => arten.every((a) => a.tage[k] !== undefined), heuteIso = iso(jetzt);
    if ((h >= 22 && voll(heuteIso)) || (h < 5 && voll(plusIso(heuteIso, -1)))) return 'schlaf';
    if (!voll(tag)) return 'fragt';
    return arten.every((a) => a.tage[tag] === 0 || a.tage[tag] <= (grenzeAm(a.ziele, tag) || 0)) ? 'fit' : 'muede';
  }
  /** Im Vergleich: mehr als die Hälfte der Tage frei = fit, sonst müde. Ohne einen einzigen Eintrag schläft er. */
  const vergleichHaltung = (frei, tage, eintraege) => (!eintraege ? 'schlaf' : frei * 2 > tage ? 'fit' : 'muede');

  // ---------------------------------------------------------------- Aussehen des Katers: die letzten 30 Tage (Regeln: DESIGN.md)
  const FENSTER = 30, AB_TAGEN = 7;
  /** Ein Tag für das Aussehen: 1 = nicht geschafft, 0 = geschafft, null = zählt nicht mit. Geschafft = frei oder mit „höchstens“ in der Grenze, heute dann erst, wenn der Tag vorbei ist */
  function tagZaehlt(tage, ziele, k, hIso) {
    const n = tage[k]; if (n === undefined || n === null) return null;
    const g = grenzeAm(ziele, k) || 0;
    return n > g ? 1 : g > 0 && k === hIso ? null : 0;
  }
  /** Anteil → Stufe: minus = prägt das Aussehen, plus = so weit darf er glänzen. Die Abstände sind so gewählt, dass ein Tag nie zwei Grenzen überspringt */
  const stufeVon = (x) => (x >= 0.75 ? -3 : x >= 0.5 ? -2 : x >= 0.25 ? -1 : x >= 0.125 ? 0 : x >= 0.05 ? 1 : x > 0 ? 2 : 3);
  /** Mit wenigen Einträgen wirkt eine Art noch nicht voll: ab 7 Tagen nimmt sie nur Glanz, ab 10 prägt sie, ab 12 gilt der ganze Anteil */
  const DECKEL = { 7: 0.0499, 8: 0.1249, 9: 0.2499, 10: 0.4999, 11: 0.7499 };
  /**
   * Wie sieht der Kater aus? arten: [{ art, tage, ziele }] in fester Reihenfolge (sie entscheidet bei Gleichstand), nur was die Person verfolgt.
   * Liefert { look: '' | 'fit' | Art, stufe: 0 bis 3, augen: 0 bis 3 rote Augen, heute: die Augen kommen nur vom heutigen Gras }.
   * Nur aus den Einträgen gerechnet, damit er auf jedem Gerät gleich aussieht. Welche Art prägt, wird darum vom ersten Eintrag an Tag für Tag mitgezählt: Sie wechselt erst, wenn eine andere zwei Tage Vorsprung hat.
   * Je Art steht alles für sich, nichts wird über Arten zusammengezählt.
   * praegt: { bis, art } = welche Art am Tag bis prägte, wenn ältere Einträge fehlen. Die 30 Tage bis dahin müssen da sein. Ab dem Tag danach wird wie immer weitergezählt.
   */
  function aussehen(arten, h, praegt) {
    h = h || heute();
    const hIso = iso(h); let anfang = arten.flatMap((a) => Object.keys(a.tage)).filter((k) => k <= hIso).sort()[0];
    if (praegt && (!anfang || anfang > praegt.bis) && praegt.bis <= hIso) anfang = praegt.bis;
    const stand = arten.map((a) => ({ a, werte: [], n: 0, schlecht: 0, anteil: null })); let vorn = null;
    if (anfang) for (let d = ausIso(anfang), k = anfang; k <= hIso; d = plusTage(d, 1), k = iso(d)) {
      for (const s of stand) {
        const w = tagZaehlt(s.a.tage, s.a.ziele, k, hIso); s.werte.push(w); if (w !== null) { s.n++; s.schlecht += w; }
        const alt = s.werte.length > FENSTER ? s.werte[s.werte.length - 1 - FENSTER] : null; if (alt !== null) { s.n--; s.schlecht -= alt; }
        s.anteil = s.n < AB_TAGEN ? null : Math.min(s.schlecht / s.n, DECKEL[s.n] || 1);
      }
      if (praegt && k <= praegt.bis) { vorn = stand.find((s) => s.a.art === praegt.art) || null; continue; }
      const da = stand.filter((s) => s.anteil !== null), erster = da.reduce((b, s) => (!b || s.anteil > b.anteil ? s : b), null);
      if (!vorn || vorn.anteil === null) vorn = erster;
      else if ((erster.anteil - vorn.anteil) * Math.min(erster.n, vorn.n) >= 2 - 1e-9) vorn = erster;
    }
    const je = stand.filter((s) => s.anteil !== null).map((s) => {
      // Glanz: jeder geschaffte Tag ein Punkt, je 7 eine Stufe. Ein Ausrutscher kostet 6 Punkte, also höchstens eine Stufe, nicht alles
      let p = 0; for (const w of s.werte.slice(-FENSTER)) if (w !== null) p = w ? Math.max(0, p - 6) : Math.min(21, p + 1);
      const glanz = Math.floor(p / 7); return { glanz, wert: Math.max(Math.min(stufeVon(s.schlecht / s.n), glanz), 9 - s.n) };
    });
    const wert = je.length ? Math.min(Math.max(...je.map((x) => x.glanz)), ...je.map((x) => x.wert)) : 0;
    const look = wert > 0 ? 'fit' : wert < 0 ? vorn.a.art : '', stufe = Math.abs(wert), gras = arten.some((a) => a.art === 'gras' && a.tage[hIso] > 0);
    return { look, stufe, augen: look === 'gras' ? stufe : gras ? 1 : 0, heute: gras && look !== 'gras' };
  }

  /** Darf die App von sich aus etwas laden? Nicht bei Datensparmodus oder langsamem Netz. Safari nennt beides nicht, dann zählt, wie lange der Stand gebraucht hat (ms). */
  function darfVoraus(verbindung, ms) {
    const v = verbindung || {};
    return !v.saveData && !/^(slow-2g|2g|3g)$/.test(v.effectiveType || '') && ms < 1500;
  }

  const api = { iso, ausIso, plusTage, heute, normalisiere, terpenListe, passt, hatReview, statistik, thcVerteilung, rauch, vergleich, berlin, plusIso, challenge, feier, istMeilenstein, rueckblick, alleZeilen, stelle, haltung, vergleichHaltung, aussehen, offeneTage, gegenTat, rauchtageCsv, eintraegeCsv, sicherung, grenzeAm, zielTag, zielSerie, nochGestern, darfVoraus};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Logik = api;
})(typeof window !== 'undefined' ? window : globalThis);
