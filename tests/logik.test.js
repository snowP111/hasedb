// node tests/logik.test.js
'use strict';
const L = require('../logik.js');
let ok = 0, fail = 0;
const eq = (name, a, b) => { const s = JSON.stringify(a) === JSON.stringify(b); if (s) ok++; else { fail++; console.log('FEHLER:', name, '→', JSON.stringify(a), '≠', JSON.stringify(b)); } };

// Karte vorausladen: nur mit gutem Netz
eq('gutes Netz', [L.darfVoraus({ effectiveType: '4g' }, 300), L.darfVoraus(undefined, 300)], [true, true]);
eq('Datensparen, langsam, lange geladen, nie geladen', [L.darfVoraus({ saveData: true, effectiveType: '4g' }, 300), L.darfVoraus({ effectiveType: '3g' }, 300), L.darfVoraus(undefined, 1600), L.darfVoraus(undefined, Infinity)], [false, false, false, false]);

// Terpene (wie Terpene.java)
eq('ß-Caryophyllen', L.normalisiere('ß-Caryophyllen'), 'Caryophyllen');
eq('a-2-Pinen', L.normalisiere('a-2-Pinen'), 'Pinen');
eq('Limonene', L.normalisiere('Limonene'), 'Limonen');
eq('Tippfehler', L.normalisiere(' caryopyllen '), 'Caryophyllen');
eq('D-Limonen', L.normalisiere('D-Limonen'), 'Limonen');
eq('Liste ohne Doppelte', L.terpenListe('ß-Myrcen, Myrcen; Myrcene / Linalool'), ['Myrcen', 'Linalool']);

// Filter
const hs = [
  { id: 1, name: 'Lava Cake', thc: 24.5, terpene: 'Myrcen, Limonen', bestrahlt: false, reviews: [{ text: 'gut' }] },
  { id: 2, name: 'Amnesia', thc: 22, terpene: 'ß-Caryophyllen, Myrcene', bestrahlt: true, reviews: [] },
  { id: 3, name: 'Gelato', thc: 27.1, terpene: 'Limonen', bestrahlt: false, reviews: [{ text: '  ' }] },
];
const namen = (f) => hs.filter((h) => L.passt(h, f)).map((h) => h.name);
eq('Name', namen({ name: 'la' }), ['Lava Cake', 'Gelato']);
eq('THC-Bereich', namen({ thcMin: 22, thcMax: 24.5 }), ['Lava Cake', 'Amnesia']);
eq('alle Terpene', namen({ terpene: ['Myrcen', 'Limonen'] }), ['Lava Cake']);
eq('bestrahlt', namen({ bestrahlt: true }), ['Amnesia']);
eq('mit Review (leere zählt nicht)', namen({ mitReview: true }), ['Lava Cake']);
eq('ohne Review', namen({ mitReview: false }), ['Amnesia', 'Gelato']);

// Statistik
const s = L.statistik(hs);
eq('Anzahl', s.anzahl, 3); eq('Median', s.median, 24.5); eq('Min/Max', [s.min, s.max], [22, 27.1]);
eq('Terpen-Häufigkeit', s.terpene.slice(0, 2), [{ name: 'Limonen', wert: 2 }, { name: 'Myrcen', wert: 2 }]);
eq('Top', s.top.map((t) => t.name), ['Gelato', 'Lava Cake', 'Amnesia']);
eq('THC-Verteilung', L.thcVerteilung(hs, 2), [{ name: '22–24', wert: 1 }, { name: '24–26', wert: 1 }, { name: '26–28', wert: 1 }]);
eq('leer', L.statistik([]).leer, true);

// Smoke-Counter (wie RauchStatistik.java)
const H = new Date(2026, 10, 25); // 25.11.2026
const tage = { '2026-11-20': 2, '2026-11-21': 0, '2026-11-22': 0, '2026-11-23': 0, '2026-11-24': 0 };
let r = L.rauch(tage, H);
eq('Serie, heute offen zählt weiter', r.serie, 4);
eq('Rekord', r.rekord, 4);
r = L.rauch({ ...tage, '2026-11-25': 1 }, H); eq('heute geraucht → 0', r.serie, 0);
r = L.rauch({ ...tage, '2026-11-25': 0 }, H); eq('heute rauchfrei → 5', r.serie, 5);
r = L.rauch({ '2026-11-22': 0, '2026-11-24': 0 }, H); eq('Lücke reißt Serie', [r.serie, r.rekord], [1, 1]);
const m = L.rauch(tage, H).monat(2026, 10);
eq('Monat', m, { rauchfrei: 4, geraucht: 1, einheiten: 2, offen: 20 });
eq('Ø pro Rauchtag', L.rauch({ a: 0, '2026-11-01': 2, '2026-11-02': 3 }, H).schnittProRauchtag, 2.5);
eq('letzte Tage', L.rauch(tage, H).letzteTage(3).map((t) => t.anzahl), [0, 0, null]);
eq('Wochentag (20.11. = Freitag)', L.rauch(tage, H).proWochentag(), [0, 0, 0, 0, 2, 0, 0]);
eq('Monatswechsel Serie', L.rauch({ '2026-10-31': 0, '2026-11-01': 0 }, new Date(2026, 10, 2)).serie, 2);

// Vergleich
const v = L.vergleich([{ name: 'Lucas', tage }, { name: 'Max', tage: { '2026-11-24': 3, '2026-11-23': 0 } }], 7, H);
eq('Vergleich Summen', v.summen, [2, 3]);
eq('Vergleich rauchfrei', v.rauchfrei, [4, 1]);
eq('Vergleich Serien', v.serien, [4, 0]);
eq('Vergleich Tage', v.tage.length, 7);

// Vergleich mit vier Personen (Gruppen-Umbau)
const v4 = L.vergleich([{ name: 'Lucas', tage }, { name: 'Max', tage: { '2026-11-24': 3, '2026-11-23': 0 } }, { name: 'Anna', tage: {} }, { name: 'patong', tage: { '2026-11-25': 0 } }], 7, H);
eq('Vergleich 4: Summen', v4.summen, [2, 3, 0, 0]);
eq('Vergleich 4: rauchfrei', v4.rauchfrei, [4, 1, 0, 1]);
eq('Vergleich 4: eingetragen', v4.eingetragen, [5, 2, 0, 1]);
eq('Vergleich 4: Werte je Tag', v4.tage[0].werte.length, 4);

// Snoop feiert
eq('Feier: Meilenstein 7', L.feier(6, 7, 10), { art: 'meilenstein', tage: 7 });
eq('Feier: neuer Rekord', L.feier(11, 12, 11), { art: 'rekord', tage: 12 });
eq('Feier: Rekord schlägt Meilenstein', L.feier(6, 7, 6), { art: 'rekord', tage: 7 });
eq('Feier: erster Rekord ohne Vorgeschichte zählt nicht', L.feier(0, 1, 0), null);
eq('Feier: nichts', L.feier(4, 5, 9), null);
eq('Feier: Serie sinkt', L.feier(7, 0, 7), null);
eq('Feier: 150 ist Meilenstein', L.istMeilenstein(150), true);
eq('Feier: 60 nicht', L.istMeilenstein(60), false);

// Challenge
const um = (t) => new Date(t);                                             // Zeitpunkte mit Zeitzone, damit der Test überall gleich rechnet
const folge = (von, werte) => Object.fromEntries(werte.map((a, i) => [L.plusIso(von, i), a]).filter(([, a]) => a !== null));
const ch = (beginn, dauer, leute, jetzt) => L.challenge({ beginn, dauer }, Object.entries(leute).map(([n, w]) => ({ id: n, name: n, tage: Array.isArray(w) ? folge(beginn, w) : w })), um(jetzt));
const kurz = (s) => s.reihe.map((r) => `${r.platz} ${r.name} ${r.frei}/${r.fehlt}/${r.geraucht}`);
const B = '2027-02-01', NACH = '2027-02-04T12:00:00+01:00';                 // 3 Tage: 1. bis 3. Februar, danach beendet
let c = ch(B, 3, { Anna: [5, 5, 0], Ben: [0, 0, 9] }, NACH);
eq('Challenge: rauchfreie Tage zuerst', kurz(c), ['1 Ben 2/0/9', '2 Anna 1/0/10']);
eq('Challenge: Gewinner', c.gewinner.map((r) => r.name), ['Ben']);
eq('Challenge: Gleichstand, weniger ohne Eintrag', kurz(ch(B, 3, { Anna: [0, null, null], Ben: [0, 7, null], Cem: [0, 9, 9] }, NACH)), ['1 Cem 1/0/18', '2 Ben 1/1/7', '3 Anna 1/2/0']);
eq('Challenge: Gleichstand, weniger geraucht', kurz(ch(B, 3, { Anna: [0, 3, 1], Ben: [0, 1, 2] }, NACH)), ['1 Ben 1/0/3', '2 Anna 1/0/4']);
c = ch(B, 3, { Cem: [0, 1, 2], Anna: [2, 0, 1], Ben: [9, 9, 9], Dana: [0, 2, 2] }, NACH);
eq('Challenge: ganz gleich, Platz geteilt', kurz(c), ['1 Anna 1/0/3', '1 Cem 1/0/3', '2 Dana 1/0/4', '3 Ben 0/0/27']);
// Plätze zählen 1, 2, 2, 3. Wer gewinnt, ändert sich dadurch nicht: gegen die alte Zählung (1, 2, 2, 4) geprüft, laufend und beendet
{ let same = 0, dicht = 0, n = 0, z = 7; const wuerfel = (k) => { z = (z * 48271) % 2147483647; return z % k; };
  for (let r = 0; r < 400; r++) for (const jetzt of ['2027-02-03T12:00:00+01:00', NACH]) {
    const leute = {}; for (let k = 0, m = 1 + wuerfel(6); k < m; k++) leute['P' + k] = [0, 0, 0].map(() => [0, 0, 1, 2, null][wuerfel(5)]);
    const s = ch(B, 3, leute, jetzt), gleich = (x, y) => x.frei === y.frei && x.fehlt === y.fehlt && x.geraucht === y.geraucht, alt = []; s.reihe.forEach((x, k) => alt.push(k && gleich(x, s.reihe[k - 1]) ? alt[k - 1] : k + 1));
    n++; if (JSON.stringify(s.gewinner.map((x) => x.name)) === JSON.stringify(s.reihe.filter((x, k) => alt[k] === 1).map((x) => x.name).slice(0, s.gewinner.length ? undefined : 0))) same++;
    if (s.reihe.every((x, k) => x.platz === (k ? s.reihe[k - 1].platz + (gleich(x, s.reihe[k - 1]) ? 0 : 1) : 1))) dicht++; }
  eq('Challenge: 1, 2, 2, 3 in jedem Fall', dicht, n); eq('Challenge: Gewinner wie mit der alten Zählung', same, n); }
eq('Challenge: mehrere Gewinner', c.gewinner.map((r) => r.name), ['Anna', 'Cem']);
eq('Challenge: ohne Eintrag ist nie rauchfrei', kurz(ch(B, 3, { Anna: [] }, NACH)), ['1 Anna 0/3/0']);
c = ch(B, 3, { Anna: [0], Ben: [0, 0], Cem: [0, 4] }, '2027-02-02T20:00:00+01:00');
eq('Challenge: heute offen ist kein Fehler', kurz(c), ['1 Ben 2/0/0', '2 Anna 1/0/0', '3 Cem 1/0/4']);
eq('Challenge: heute offen ist gemerkt', c.reihe.map((r) => r.heuteOffen), [false, true, false]);
eq('Challenge: Tag 2, noch kein Gewinner', [c.phase, c.tagNr, c.gewinner.length], ['laeuft', 2, 0]);
eq('Challenge: nachgetragen wirkt sofort', [[0, null, 0], [0, 0, 0]].map((w) => kurz(ch(B, 3, { Anna: w }, NACH))[0]), ['1 Anna 2/1/0', '1 Anna 3/0/0']);
eq('Challenge: Tage davor und danach zählen nicht', kurz(ch(B, 3, { Anna: { '2027-01-31': 0, '2027-02-01': 0, '2027-02-04': 8 } }, NACH)), ['1 Anna 1/2/0']);
c = ch(B, 3, { Anna: [0, 0], Ben: [0, 0, 1] }, '2027-02-04T11:59:59+01:00');
eq('Challenge: vor 12:00 kein Gewinner', [c.phase, c.gewinner.length, c.reihe[1].fehlt], ['auswertung', 0, 1]);
c = ch(B, 3, { Anna: [0, 0], Ben: [0, 0, 1] }, NACH);
eq('Challenge: ab 12:00 steht der Gewinner fest', [c.phase, c.gewinner.map((r) => r.name)], ['beendet', ['Ben']]);
eq('Challenge: Tage später weiter beendet, auch vormittags', ch(B, 3, { Anna: [0] }, '2027-02-09T08:00:00+01:00').phase, 'beendet');
c = ch(B, 3, {}, NACH);
eq('Challenge: niemand macht mit', [c.reihe, c.gewinner], [[], []]);
c = ch(B, 3, { Anna: { '2027-01-31': 0 } }, '2027-01-31T23:59:59+01:00');
eq('Challenge: geplant', [c.phase, c.tagNr, c.mitmachen, kurz(c)], ['geplant', 0, true, ['1 Anna 0/0/0']]);
eq('Challenge: Mitmachen bis zum Ende des Starttags', ['2027-02-01T23:59:59+01:00', '2027-02-02T00:00:00+01:00'].map((t) => ch(B, 3, {}, t).mitmachen), [true, false]);
c = ch('2026-12-30', 5, { Anna: [0, 0, 0, 2, 0] }, '2027-01-04T12:00:00+01:00');
eq('Challenge: Jahreswechsel', [c.ende, kurz(c)], ['2027-01-03', ['1 Anna 4/0/2']]);
eq('Challenge: Monatswechsel im Schaltjahr', ch('2028-02-28', 3, {}, '2028-03-01T10:00:00+01:00').ende, '2028-03-01');
// Zeitumstellung: 28.03.2027 hat 23 Stunden, 31.10.2027 hat 25
c = ch('2027-03-27', 3, { Anna: [0, 0, 0] }, '2027-03-29T23:59:00+02:00');
eq('Challenge: Sommerzeit, letzter Tag', [c.phase, c.tagNr, c.reihe[0].frei], ['laeuft', 3, 3]);
eq('Challenge: Sommerzeit am Folgetag', ['2027-03-28T11:59:00+02:00', '2027-03-28T12:00:00+02:00'].map((t) => ch('2027-03-27', 1, {}, t).phase), ['auswertung', 'beendet']);
eq('Challenge: Winterzeit am Folgetag', ['2027-10-31T11:59:00+01:00', '2027-10-31T12:00:00+01:00'].map((t) => ch('2027-10-30', 1, {}, t).phase), ['auswertung', 'beendet']);
eq('Challenge: Winterzeit, Tage zählen', ch('2027-10-30', 3, { Anna: [0, 0, 0] }, '2027-11-01T09:00:00+01:00').tagNr, 3);
eq('Berlin statt UTC', [L.berlin(um('2026-12-31T23:30:00Z')), L.berlin(um('2027-07-01T22:00:00Z'))], [{ tag: '2027-01-01', stunde: 0 }, { tag: '2027-07-02', stunde: 0 }]);

// Rückblick: Monat mit Tagen von–bis alle gleich füllen
const fuelle = (o, j, m, von, bis, a) => { for (let d = von; d <= bis; d++) o[L.iso(new Date(j, m, d))] = a; return o; };
const HEUTE = new Date(2027, 5, 15);
eq('Rückblick: 28 bis 31 Tage', [[2027, 1], [2028, 1], [2027, 3], [2027, 0]].map(([j, m]) => { const r = L.rueckblick(fuelle({}, j, m, 1, 31, 0), j, m, new Date(2029, 0, 1)); return [r.felder.length, r.rauchfrei, r.serie]; }), [[28, 28, 28], [29, 29, 29], [30, 30, 30], [31, 31, 31]]);
let rt = fuelle(fuelle({}, 2027, 2, 20, 31, 0), 2027, 3, 1, 3, 0); fuelle(rt, 2027, 3, 4, 4, 2); fuelle(rt, 2027, 3, 6, 10, 0);
let rb = L.rueckblick(rt, 2027, 3, HEUTE);
eq('Rückblick: Serie über den Monatswechsel zählt nur im Monat', [rb.serie, rb.rauchfrei, rb.geraucht, rb.offen], [5, 8, 1, 21]);
eq('Rückblick: Vormonat ganz', rb.vormonat, { monat: 2, rauchfrei: 12 });
eq('Rückblick: Vormonat März', L.rueckblick(rt, 2027, 2, HEUTE).serie, 12);
rb = L.rueckblick(rt, 2027, 2, HEUTE);
eq('Rückblick: leerer Vormonat', [rb.vormonat, rb.leer, rb.laufend], [null, false, false]);
eq('Rückblick: leerer Monat', L.rueckblick(rt, 2027, 4, HEUTE).leer, true);
eq('Rückblick: Jahreswechsel', L.rueckblick({ '2026-12-31': 0, '2027-01-01': 0 }, 2027, 0, HEUTE).vormonat, { monat: 11, rauchfrei: 1 });
// laufend: heute ist der 15.06., noch offen; die Zukunft und heute zählen nicht
rt = fuelle(fuelle({}, 2027, 4, 1, 31, 0), 2027, 5, 1, 10, 0); rt['2027-06-20'] = 0;
rb = L.rueckblick(rt, 2027, 5, HEUTE);
eq('Rückblick: laufender Monat', [rb.laufend, rb.rauchfrei, rb.offen, rb.serie, rb.felder[14], rb.felder[19]], [true, 10, 5, 10, 'offen', 'zukunft']);
eq('Rückblick: laufend, Vormonat bis gestern', rb.vormonat, { monat: 4, rauchfrei: 14 });
eq('Rückblick: laufend, heute eingetragen', L.rueckblick({ ...rt, '2027-06-15': 1 }, 2027, 5, HEUTE).vormonat.rauchfrei, 15);
eq('Rückblick: laufend, Vormonat erst später gefüllt', L.rueckblick({ '2027-05-20': 0, '2027-06-01': 0 }, 2027, 5, HEUTE).vormonat, null);
eq('Rückblick: 31. März gegen kurzen Februar', L.rueckblick(fuelle({ '2027-03-31': 0 }, 2027, 1, 1, 28, 0), 2027, 2, new Date(2027, 2, 31)).vormonat.rauchfrei, 28);
eq('Rückblick: Wochentag des Ersten (Mo = 0)', L.rueckblick({}, 2027, 1, HEUTE).versatz, 0);

// Vergessene Tage: die 7 Tage vor heute, erst ab dem ersten Eintrag
{
  const h = new Date(2026, 11, 31);
  const st = { y: 300, zeit: 1e6, tag: '2026-12-31' };
  eq('Scrollstand: bleibt kurz gemerkt', L.stelle(st, 1e6 + 9 * 60000, '2026-12-31'), 300);
  eq('Scrollstand: nach 10 Minuten oben', L.stelle(st, 1e6 + 10 * 60000, '2026-12-31'), 0);
  eq('Scrollstand: neuer Tag oben', L.stelle(st, 1e6 + 1000, '2027-01-01'), 0);
  eq('Scrollstand: nie dort gewesen', L.stelle(undefined, 1e6, '2026-12-31'), 0);
  eq('offen: ohne einen Eintrag nichts', L.offeneTage({}, h), []);
  eq('offen: heute zählt nicht', L.offeneTage({ '2026-12-30': 0 }, h), []);
  eq('offen: Lücken, älteste zuerst', L.offeneTage({ '2026-12-01': 1, '2026-12-25': 0, '2026-12-28': 2 }, h), ['2026-12-24', '2026-12-26', '2026-12-27', '2026-12-29', '2026-12-30']);
  eq('offen: vor dem ersten Eintrag fehlt nichts', L.offeneTage({ '2026-12-28': 0 }, h), ['2026-12-29', '2026-12-30']);
  eq('offen: über den Jahreswechsel', L.offeneTage({ '2026-12-28': 0 }, new Date(2027, 0, 2)), ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
}

// Rückgängig
eq('zurück: Schritt als Gegenschritt', L.gegenTat({ schritt: 1 }, 2, 3, 3), { schritt: -1 });
eq('zurück: Gegenschritt auch, wenn ein anderes Gerät dazwischen war', L.gegenTat({ schritt: 1 }, 2, 3, 5), { schritt: -1 });
eq('zurück: erster Tipp des Tages wird wieder „kein Eintrag“', L.gegenTat({ schritt: 1 }, undefined, 1, 1), { wert: null });
eq('zurück: erster Tipp, aber inzwischen mehr', L.gegenTat({ schritt: 1 }, undefined, 1, 5), { schritt: -1 });
eq('zurück: rauchfrei', L.gegenTat({ wert: 0 }, undefined, 0, 0), { wert: null });
eq('zurück: Entfernen', L.gegenTat({ wert: null }, 4, undefined, undefined), { wert: 4 });
eq('zurück: gesetzter Wert, inzwischen anders, bleibt', L.gegenTat({ wert: 0 }, 2, 0, 3), null);

// Sicherung
eq('CSV: sortiert, mit Semikolon', L.rauchtageCsv({ '2026-12-02': 3, '2026-12-01': 0 }), 'Datum;Anzahl\r\n2026-12-01;0\r\n2026-12-02;3\r\n');
{
  const d = L.sicherung({ uid: 'ich', name: 'Lu', stand: '2026-12-31', tage: { '2026-12-01': 0 },
    hases: [{ id: 1, name: 'A', thc: 20, terpene: 'Myrcen', bestrahlt: false, reviews: [{ user_id: 'ich', text: 'meins' }, { user_id: 'andere', text: 'fremd-review' }] }],
    orte: [{ user_id: 'ich', name: 'Mein Ort', lat: 1, lon: 2 }, { user_id: 'andere', name: 'Fremder Ort', geteilt: true }] });
  eq('Sicherung: Inhalt', [d.rauchtage.length, d.sorten.length, d.reviews.map((r) => r.text), d.orte.map((o) => o.name)], [1, 1, ['meins'], ['Mein Ort']]);
  eq('Sicherung: nichts Fremdes', /fremd|Fremd|andere/.test(JSON.stringify(d)), false);
}

// Laden in Seiten, mehr als 1000 Zeilen (grenze = so viel liefert der Server höchstens)
(async () => {
  const zeilen = Array.from({ length: 2345 }, (_, i) => i);
  for (const [n, grenze, zaehlt, abfragen] of [[2345, 1000, true, 3], [2345, 500, true, 5], [2000, 1000, true, 2], [2345, 1000, false, 4], [108, 1000, true, 1], [0, 1000, true, 1]]) {
    let anzahl = 0;
    const a = await L.alleZeilen(async (von, bis) => { anzahl++; return { data: zeilen.slice(0, n).slice(von, Math.min(bis + 1, von + grenze)), error: null, count: zaehlt ? n : null }; });
    eq(`Seiten: ${n} Zeilen, Grenze ${grenze}`, [a.data.length, new Set(a.data).size, anzahl], [n, n, abfragen]);
  }
  const f = await L.alleZeilen(async (von) => (von ? { data: null, error: { message: 'weg' } } : { data: zeilen.slice(0, 1000), error: null, count: 2345 }));
  eq('Seiten: Fehler auf Seite 2 gibt nichts Halbes zurück', [f.data, f.error.message], [null, 'weg']);

  console.log(`${ok} bestanden, ${fail} fehlgeschlagen`);
  process.exit(fail ? 1 : 0);
})();
