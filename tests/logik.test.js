// node tests/logik.test.js
'use strict';
const L = require('../logik.js');
let ok = 0, fail = 0;
const eq = (name, a, b) => { const s = JSON.stringify(a) === JSON.stringify(b); if (s) ok++; else { fail++; console.log('FEHLER:', name, '→', JSON.stringify(a), '≠', JSON.stringify(b)); } };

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
eq('Challenge: ganz gleich, Platz geteilt', kurz(c), ['1 Anna 1/0/3', '1 Cem 1/0/3', '3 Dana 1/0/4', '4 Ben 0/0/27']);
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

console.log(`${ok} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
