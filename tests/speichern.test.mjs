// Tests für das Speichern ohne Warten (speichern.js, ohne Oberfläche).  Aufruf: node tests/speichern.test.mjs
import { hintergrund } from '../speichern.js';
let gut = 0, schlecht = 0;
const gleich = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) gut++; else { schlecht++; console.log('FEHLER:', n, JSON.stringify(a), 'statt', JSON.stringify(b)); } };
const kurz = () => new Promise((f) => setTimeout(f, 2));
/** Server, der erst auf Zuruf antwortet */
function probe(o) {
  const H = hintergrund(o), p = { H, da: [], log: [], server: 'alt', zeigt: () => H.auf({ w: p.server }).w };
  p.setz = (w) => H.setz('k', w, { lege: (d, x) => { d.w = x; }, schicke: (x) => new Promise((f) => { p.da.push((fehler) => { if (!fehler) p.server = x; f({ error: fehler || null }); }); }), gut: (x) => p.log.push('gut ' + x), schlecht: (x) => p.log.push('schlecht ' + x) });
  p.antwort = async (f) => { p.da.shift()(f); await kurz(); };
  return p;
}
{ const p = probe(); p.setz('neu'); gleich('sofort zu sehen', [p.zeigt(), p.server, p.H.anzahl()], ['neu', 'alt', 1]); await p.antwort(); gleich('gespeichert', [p.zeigt(), p.log, p.H.anzahl()], ['neu', ['gut neu'], 0]); }
{ const p = probe(); p.setz('neu'); await p.antwort('x'); gleich('scheitert: alter Wert', [p.zeigt(), p.log], ['alt', ['schlecht neu']]); }
{ const p = probe(); p.setz('a'); p.setz('b'); p.setz('c'); gleich('nie zwei zugleich', p.da.length, 1); await p.antwort(); gleich('der letzte Wert folgt', [p.da.length, p.zeigt()], [1, 'c']); await p.antwort(); gleich('nur der letzte meldet sich', [p.server, p.log, p.da.length], ['c', ['gut c'], 0]); }
{ const p = probe(); p.setz('a'); p.setz('b'); await p.antwort(); await p.antwort('x'); p.server = 'uralt'; gleich('zweiter scheitert: der bestätigte erste gilt, auch über einem älteren Stand', [p.zeigt(), p.log], ['a', ['schlecht b']]); }
{ const p = probe(); p.setz('a'); p.setz('b'); await p.antwort('x'); await p.antwort(); gleich('erster scheitert, zweiter klappt', [p.zeigt(), p.log], ['b', ['gut b']]); }
{ const p = probe(), frueh = p.H.beginn(); p.setz('neu'); await p.antwort(); p.server = 'alt'; p.H.geladen(frueh); gleich('ein früher begonnenes Laden dreht nichts zurück', p.zeigt(), 'neu'); const spaet = p.H.beginn(); p.server = 'anderes Gerät'; p.H.geladen(spaet); gleich('ein späteres zählt', p.zeigt(), 'anderes Gerät'); }
{ const p = probe(); p.setz('neu'); p.H.geladen(p.H.beginn()); gleich('Laden während des Speicherns: bleibt', p.zeigt(), 'neu'); let ruhig = false; p.H.ruhe().then(() => { ruhig = true; }); await kurz(); gleich('ruhe() wartet', ruhig, false); await p.antwort(); gleich('ruhe() fertig', ruhig, true); }
{ const p = probe({ weg: () => true }); p.setz('neu'); await p.antwort('x'); gleich('beim Abmelden keine Meldung', p.log, []); }
{ const H = hintergrund(); let f = ''; H.setz('k', 1, { lege() {}, schicke: () => { throw new Error('Netz'); }, schlecht: (w, x) => { f = x.message; } }); await kurz(); gleich('geworfener Fehler zählt als gescheitert', f, 'Netz'); }
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
