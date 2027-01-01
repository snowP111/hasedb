// Erfundene Daten und kleine Rechenhilfen für den Entwurf. Keine Datenbank, nichts wird gespeichert
window.E = { richtungen: {} };
(() => {
  const ARTEN = { zig: { name: 'Zigaretten', ein: 'Zigarette' }, bier: { name: 'Bier', ein: 'Bier' }, gras: { name: 'Gras', ein: 'Mal' } };
  const HEUTE = '2027-01-15', START = '2026-12-01';
  const tag = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  // 46 Tage bis heute, je Zeichen ein Tag: Zahl = Anzahl, . = nicht eingetragen
  const REIHEN = {
    du: { zig: '8796.8657094650578046503506400530604005300406', bier: '200310020030012000410030002001003000200000000'.slice(0, 40) + '00000', gras: '10200.1003010020010003000100201000200100000' },
    mira: { zig: '5040030400300200030020030000200030000200000000', bier: '0002000300001000020000000300000100000000200000', gras: '0000000000000000000000000000000000000000000000' },
    jonas: { zig: '9787968758697586978067586058697085675807580654', bier: '0300200040030020300400030020030040002003000200', gras: '2110201120210112010210120110210201102010120101' },
    tarik: { zig: '0000000000000000000000000000000000000000000000', bier: '0000300000400000030000004000000300000020000000', gras: '1201100210110021001100201001000210010001000000' } };
  const tage = {};
  for (const [p, r] of Object.entries(REIHEN)) {
    tage[p] = {};
    for (const a of Object.keys(ARTEN)) { const s = r[a].slice(-46); tage[p][a] = {}; [...s].forEach((z, i) => { if (z !== '.') tage[p][a][tag(HEUTE, i - s.length + 1)] = +z; }); }
  }
  delete tage.du.gras[HEUTE]; tage.du.zig[HEUTE] = 6; tage.du.bier[HEUTE] = 0;
  const LEUTE = [{ id: 'du', name: 'Du' }, { id: 'mira', name: 'Mira' }, { id: 'jonas', name: 'Jonas' }, { id: 'tarik', name: 'Tarik' }];
  const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  Object.assign(E, { ARTEN, HEUTE, START, LEUTE, TAGE: tage, tag,
    wtag: (iso) => WT[new Date(iso + 'T12:00:00Z').getUTCDay()],
    zahlTag: (iso) => +iso.slice(8),
    monat: (m) => MON[+m.slice(5, 7) - 1],
    tagName: (iso) => iso === HEUTE ? 'Heute' : iso === tag(HEUTE, -1) ? 'Gestern' : `${WT[new Date(iso + 'T12:00:00Z').getUTCDay()]}, ${+iso.slice(8)}. ${MON[+iso.slice(5, 7) - 1]}`,
    /** Freie Tage am Stück bis heute. Ist heute noch offen, zählt bis gestern */
    serie(t) { let n = 0, d = HEUTE; if (t[d] == null) d = tag(d, -1); while (t[d] === 0) { n++; d = tag(d, -1); } return n; },
    frei(t, n) { let k = 0; for (let i = 0; i < n; i++) if (t[tag(HEUTE, -i)] === 0) k++; return k; },
    /** Alle Kästchen eines Monats, vorne mit null bis Montag aufgefüllt */
    kalender(m) { const erster = m + '-01', vor = (new Date(erster + 'T12:00:00Z').getUTCDay() + 6) % 7, a = Array(vor).fill(null); for (let d = erster; d.startsWith(m); d = tag(d, 1)) a.push(d); return a; },
    /** Fester Zufall: gleiche Zahl, gleiches Bild */
    wurf(n) { let s = n * 7919 + 13; return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; },
  });
})();
