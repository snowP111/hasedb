// Tests gegen das Warten: sofort starten, Speichern dahinter, Karte vorausladen, Knöpfe, Kater, Abmelden. Im echten Browser, Aufruf im Kopf von tests/browser.mjs
// Einzelne Fälle: … node tests/schneller.test.mjs <Teil des Namens>
import { geraet, datenbank, iso, LUCAS, PATONG } from './browser.mjs';
let gut = 0, schlecht = 0;
const F = {}, nur = process.argv[2] || '';
const LAHM = { ms: 1200, kbs: 1e5 };
const zeile = (DB, id) => DB.tabellen.reviews.find((r) => r.hase_id === id && r.user_id === LUCAS);
/** Schreiben in Tabellen, die der Nachbau nur bestätigt */
const merkt = (DB) => async (name, q) => {
  if (name === 'POST reviews') { const b = q.postDataJSON(); DB.tabellen.reviews = [...DB.tabellen.reviews.filter((r) => !(r.hase_id === b.hase_id && r.user_id === b.user_id)), b]; }
  if (name === 'POST profile') { const b = q.postDataJSON(); Object.assign(DB.tabellen.profile.find((p) => p.user_id === b.user_id), b); }
  if (name === 'PATCH hases') Object.assign(DB.tabellen.hases.find((h) => h.id === +new URL(q.url()).searchParams.get('id').slice(3)), q.postDataJSON());
};
const auf = async (o = {}) => { const DB = o.DB || datenbank(), G = await geraet(DB, { mac: !!process.env.MAC, ...o }); G.stoerung = merkt(DB); await G.vorher(o.uid); return G; };
const pause = (G, ms) => G.p.waitForTimeout(ms);
const text = (G, s) => G.p.evaluate((x) => document.querySelector(x)?.textContent ?? null, s);
const sichtbar = (G, s) => G.p.evaluate((x) => { const e = document.querySelector(x); return !!e && e.checkVisibility(); }, s);
const blatt = async (G, id) => { await G.reiter('sorten'); await G.p.click(`[data-hase="${id}"]`); await pause(G, 450); };
const blattZu = async (G) => { await G.p.keyboard.press('Escape'); await pause(G, 700); };

// ------------------------------------------------------------------ 1 Sofort starten
F['Start: gemerkter Stand sofort, Hinweis erst wenn es dauert'] = async (ok) => {
  const G = await auf(); G.DB.setz(LUCAS, iso(0), 4); G.netz = { ms: 4500, kbs: 1e5 };
  G.netz.ms = 0; await G.los(); await G.da(); G.netz.ms = 4500;                       // Dateien aus dem Speicher, ab jetzt ist die Datenbank langsam
  await G.p.evaluate(() => { window.__hase.Z.geladen -= 3600e3; }); await G.frisch(); await G.los();
  await G.da(); ok('Stand ist da, während geladen wird', await G.p.evaluate(() => window.__hase.Z.laedt)); ok('noch kein Hinweis', !(await sichtbar(G, '#ansicht-start .stand')));
  await G.reiter('kalender'); ok('„Tage offen“ wartet', !(await sichtbar(G, '#offene')));
  await pause(G, 3600); ok('dauert es, kommt der Hinweis', /^Stand: /.test(await text(G, '#ansicht-kalender .stand')) && await sichtbar(G, '#ansicht-kalender .stand'));
  await G.frisch(); await pause(G, 900); ok('danach ist er weg', !(await sichtbar(G, '#ansicht-kalender .stand'))); ok('und „Tage offen“ da', await sichtbar(G, '#offene'));
  return G;
};
F['Start: Antwort kommt nach dem Reiterwechsel'] = async (ok) => {
  const G = await auf(); G.DB.setz(LUCAS, iso(0), 4); G.DB.tabellen.hases[0].name = 'Aaa neu'; G.netz = LAHM; await G.los(); await G.da();
  ok('erst der gemerkte Wert', (await G.wert()) === '–'); await G.reiter('sorten'); ok('alte Liste', /A-Sorte/.test(await text(G, '#sorten-liste')));
  await G.frisch(); await pause(G, 800); ok('offener Reiter zeigt das Neue', /Aaa neu/.test(await text(G, '#sorten-liste'))); ok('niemand springt zurück', await G.p.evaluate(() => window.__hase.Z.ansicht === 'sorten'));
  await G.reiter('start'); ok('der andere auch', (await G.wert()) === '4'); return G;
};
F['Start: Tippen während des Nachladens'] = async (ok) => {
  const G = await auf(); G.DB.tabellen.hases[0].name = 'Aaa neu'; G.DB.tabellen.profile[0].name = 'Vom Server'; G.netz = LAHM; await G.los(); await G.da();
  await G.reiter('sorten'); await G.p.click('#such-name'); await G.p.keyboard.type('a'); await G.frisch(); await pause(G, 900);
  ok('Fokus und Text bleiben, Liste ruht', await G.p.evaluate(() => document.activeElement.id === 'such-name' && document.activeElement.value === 'a' && !/Aaa neu/.test(document.querySelector('#sorten-liste').textContent)));
  await G.p.keyboard.type('a'); ok('beim Weitertippen gilt das Neue', /Aaa neu/.test(await text(G, '#sorten-liste')));
  await G.los(); await G.da(); await G.reiter('ich'); await G.p.fill('#profil-name', 'Halb getip'); await G.p.evaluate(() => document.activeElement.blur()); G.DB.tabellen.profile[0].name = 'Noch neuer';
  await G.frisch(); await G.p.evaluate(() => { dispatchEvent(new Event('online')); }); await pause(G, 3600);
  ok('angefangener Name bleibt', (await G.p.inputValue('#profil-name')) === 'Halb getip'); return G;
};
F['Start: offenes Blatt und Finger'] = async (ok) => {
  const G = await auf(); G.DB.tabellen.hases[0].name = 'Aaa neu'; zeile(G.DB, 1).text = 'vom anderen Gerät'; G.netz = LAHM; await G.los(); await G.da(); await blatt(G, 1);
  const vor = await text(G, '#blatt-inhalt'); await G.frisch(); await pause(G, 900); ok('im offenen Blatt ändert sich nichts', (await text(G, '#blatt-inhalt')) === vor && /altes Review/.test(vor)); ok('dahinter auch nicht', !/Aaa neu/.test(await text(G, '#sorten-liste')));
  await blattZu(G); await pause(G, 500); ok('danach steht das Neue da', /Aaa neu/.test(await text(G, '#sorten-liste')));
  G.DB.setz(LUCAS, iso(0), 7); await G.reiter('start'); await G.p.evaluate(() => { const e = new Event('touchstart', { bubbles: true }); e.touches = e.changedTouches = [{ identifier: 1, clientX: 200, clientY: 400 }]; document.querySelector('#kater').dispatchEvent(e); dispatchEvent(new Event('online')); });
  await pause(G, 3800); ok('unter dem Finger ändert sich nichts', (await G.wert()) === '–');
  await G.p.evaluate(() => { const e = new Event('touchend', { bubbles: true }); e.touches = []; e.changedTouches = [{ identifier: 1, clientX: 200, clientY: 400 }]; document.querySelector('#kater').dispatchEvent(e); }); await pause(G, 900); ok('nach dem Loslassen schon', (await G.wert()) === '7'); return G;
};
F['Start: nichts springt, Fokus bleibt'] = async (ok) => {
  const G = await auf(); G.DB.setz(LUCAS, iso(0), 2); G.netz = LAHM; await G.los(); await G.da(); await G.reiter('kalender');
  await G.p.evaluate(() => { document.querySelector('#ansicht-kalender').scrollTop = 120; document.querySelector(`#kalender [data-tag]`).focus({ preventScroll: true }); });
  const lage = () => G.p.evaluate(() => [Math.round(document.querySelector('#kalender').getBoundingClientRect().top), document.activeElement.dataset.tag, document.querySelector('#offene').hidden]);
  const [y, tag, zu] = await lage(); await G.frisch(); await pause(G, 900); const [y2, tag2, zu2] = await lage();
  ok('Zeile „Tage offen“ kam dazu', zu && !zu2); ok('der Kalender steht am selben Platz', Math.abs(y - y2) <= 1, `${y} → ${y2}`); ok('Fokus auf demselben Tag', tag && tag === tag2, `${tag} → ${tag2}`); return G;
};
// Dauert das Laden über 3 s, kommt und geht dazu die Zeile „Stand: …“. Der Nachbarreiter wird dabei im Voraus gezeichnet und darf die offene Seite nicht verschieben
F['Start: nichts springt, auch wenn es lange dauert'] = async (ok) => {
  const G = await auf(); G.DB.setz(LUCAS, iso(0), 2); await G.los(); await G.da(); await G.frisch(); await G.reiter('kalender'); await pause(G, 900); G.netz = { ms: 3100, kbs: 1e5 };   // die Antwort kommt, kurz bevor der Nachbar gezeichnet wird
  await G.p.evaluate(() => { const Z = window.__hase.Z, a = document.querySelector('#ansicht-kalender'), k = document.querySelector('#kalender'); a.scrollTop = 120; window.__oben = []; Z.laedt = true; window.__hase.zeichne(); a.scrollTop = 120;
    const t0 = performance.now(), y = () => { window.__oben.push([Math.round(performance.now() - t0), Math.round(k.getBoundingClientRect().top), !!document.querySelector('#ansicht-kalender .stand:not([hidden])')]); requestAnimationFrame(y); }; y(); dispatchEvent(new Event('online')); });
  await pause(G, 5200); const r = await G.p.evaluate(() => window.__oben), y = r.map((x) => x[1]); ok('der Hinweis kam und ging', r.some((x) => x[2]) && !r.at(-1)[2]); ok('„Tage offen“ steht da', await sichtbar(G, '#offene')); ok('in keinem Bild verschoben', Math.max(...y) - Math.min(...y) <= 1, JSON.stringify(r.filter((x, i) => !i || x[1] !== r[i - 1][1]))); return G;
};
F['Start: abgelaufene Anmeldung'] = async (ok) => {
  const G = await auf(), alt = () => G.p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); s.expires_at = 1000; localStorage.setItem(k, JSON.stringify(s)); }, G.sitzungKey);
  await alt(); G.netz = LAHM; await G.los(); await G.da(); ok('abgelaufen: Stand sofort', await G.p.evaluate(() => window.__hase.Z.laedt)); await G.frisch(); ok('dann erneuert', true);
  G.DB.setz(LUCAS, iso(0), 3); await pause(G, 500); await alt(); G.DB.gesperrt.add(LUCAS); await G.los(); await G.p.waitForSelector('#login:not([hidden])', { timeout: 15000 });
  ok('ungültig: Anmeldung, App zu', await G.p.evaluate(() => document.querySelector('#app').hidden)); await pause(G, 300);
  ok('Daten sind weg', await G.p.evaluate(() => !Object.keys(localStorage).some((k) => /^hasebau\.stand|auth-token$/.test(k)))); return G;
};
F['Start: anderes Konto'] = async (ok) => {
  const G = await auf(); G.netz = LAHM; await G.anmelden(PATONG); await G.p.evaluate(() => { sessionStorage.clear(); });
  await G.p.addInitScript(() => { window.__sah = []; new MutationObserver(() => { const n = window.__hase?.Z; if (n?.user) window.__sah.push(n.user.id + '|' + JSON.stringify(n.tage[n.user.id] || {})); }).observe(document, { subtree: true, childList: true, attributes: true }); });
  await G.los(); await G.da(); await G.frisch(); const tage = await G.p.evaluate(() => window.__hase.Z.tage[window.__hase.Z.user.id]);
  ok('eigene Tage', JSON.stringify(tage) === JSON.stringify({ [iso(1)]: 1 }), JSON.stringify(tage)); ok('nie die des anderen Kontos', await G.p.evaluate((l) => window.__sah.every((x) => !x.startsWith(l)), LUCAS));
  ok('dessen Stand ist gelöscht', await G.p.evaluate((l) => !localStorage.getItem('hasebau.stand.' + l), LUCAS)); return G;
};
F['Start: ohne Netz wie bisher'] = async (ok) => {
  const G = await auf(); await G.offline(true); await G.los(); await G.da(); await pause(G, 300);
  ok('Hinweis sofort', /^Stand: /.test(await text(G, '#ansicht-start .stand'))); await G.plus(); await pause(G, 600); ok('Eintrag wartet', /1 Eintrag wartet/.test(await text(G, '#ansicht-start .stand')));
  await blatt(G, 1); await G.p.click('[data-aktion="review"]'); ok('Reviews nur mit Netz', (await text(G, '#meldung-text')) === 'Geht nur mit Netz'); await blattZu(G);
  await G.offline(false); await pause(G, 1500); ok('mit Netz kommt er an', G.DB.wert(LUCAS, iso(0)) === 1); ok('Hinweis weg', !(await sichtbar(G, '#ansicht-sorten .stand'))); return G;
};
F['Start: zwei Geräte, eines ohne Netz'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.offline(true); await pause(G, 200); await G.plus(); await pause(G, 300); G.DB.setz(LUCAS, iso(0), 5); G.aus = false; await G.c.setOffline(false); G.netz = LAHM; await G.los(); await G.da();
  ok('nicht vor dem frischen Stand gefragt', !(await G.p.evaluate(() => document.querySelector('#blatt').open))); await G.p.waitForSelector('.klaerung', { timeout: 9000 }); ok('nichts überschrieben', G.DB.wert(LUCAS, iso(0)) === 5);
  await G.p.click('[data-wahl="hier"]'); await pause(G, 3500); ok('„hier“ gilt', G.DB.wert(LUCAS, iso(0)) === 1); return G;
};
F['Start: Challenge-Ergebnis und Feier erst mit frischem Stand'] = async (ok) => {
  const DB = datenbank(); DB.tabellen.challenges = [{ id: 'c1', ersteller: LUCAS, beginn: iso(9), dauer: 3, challenge_teilnahme: [{ user_id: LUCAS }, { user_id: PATONG }] }];
  const G = await auf({ DB }); G.netz = LAHM; await G.los(); await G.da(); await G.reiter('vergleich'); const t = await text(G, '#challenge');
  ok('kein Ergebnis, kein neuer Start', /kommt gleich/.test(t) && !/gewonnen|Challenge starten/.test(t), t); ok('keine Feier', !(await sichtbar(G, '#meldung')));
  await G.frisch(); await pause(G, 800); ok('dann das Ergebnis', /gewonnen/.test(await text(G, '#challenge'))); ok('und die Feier', /gewonnen/.test(await text(G, '#meldung-text'))); return G;
};
F['Start: Feier eines Rekords wartet auf den frischen Stand'] = async (ok) => {
  const DB = datenbank(); for (let n = 1; n < 7; n++) DB.setz(LUCAS, iso(n), 0); const G = await auf({ DB }); G.netz = LAHM; await G.los(); await G.da(); await G.frei(); await pause(G, 300);
  ok('Zahl sofort', (await G.wert()) === '0'); ok('noch keine Feier', !/Rekord|Tage rauchfrei/.test(await text(G, '#meldung-text'))); await G.frisch(); await pause(G, 3800);
  ok('danach gefeiert', /7 Tage rauchfrei/.test(await text(G, '#meldung-text')), await text(G, '#meldung-text')); return G;
};
F['Start: ohne gemerkten Stand wartet der Kater'] = async (ok) => {
  const G = await geraet(datenbank(), { netz: { ms: 0, kbs: 1e6 } }); await G.anmelden(); G.netz = { ms: 3000, kbs: 1e6 }; await G.los(); await G.p.waitForSelector('#lade'); await pause(G, 1500);
  ok('kein erfundener Balken', !(await G.p.$('.lade-weg'))); ok('der Kater sitzt da und wedelt', await G.p.evaluate(() => document.querySelector('#lade-kater').getBoundingClientRect().height > 100 && document.querySelector('#lade').getAnimations({ subtree: true }).length > 0));
  await G.p.screenshot({ path: process.env.BILDER ? process.env.BILDER + '/lade.png' : undefined }); await G.da(); ok('dann ist die App da', true); return G;
};

// ------------------------------------------------------------------ 2 Speichern ohne Warten
F['Speichern: Review sofort, Nachladen dreht es nicht zurück'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await blatt(G, 1); G.netz = LAHM; await G.p.click('[data-aktion="review"]'); await G.p.fill('.review.ich textarea', 'ganz neu'); await G.p.click('[data-aktion="review-speichern"]');
  ok('steht sofort da', (await text(G, '.review.ich .review-text')) === 'ganz neu'); ok('Entwurf liegt bereit', await G.p.evaluate(() => Object.entries(localStorage).some(([k, v]) => k.startsWith('hasebau.entwurf.') && v.includes('ganz neu'))));
  await blattZu(G); await G.p.evaluate(() => { dispatchEvent(new Event('online')); }); const sah = []; for (let i = 0; i < 12; i++) { sah.push(await G.p.evaluate((l) => window.__hase.Z.hases[0].reviews.find((r) => r.user_id === l).text, LUCAS)); await pause(G, 350); }
  ok('nie wieder der alte Text', sah.every((t) => t === 'ganz neu'), sah.join()); ok('gespeichert', zeile(G.DB, 1).text === 'ganz neu'); ok('Entwurf weg', await G.p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('hasebau.entwurf.')))); return G;
};
F['Speichern: Review scheitert'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await blatt(G, 1); G.netz = { ms: 500, kbs: 1e5 }; G.stoerung = async (n) => (n === 'POST reviews' ? { status: 500, text: '{"message":"kaputt"}' } : null);
  await G.p.click('[data-aktion="review"]'); await G.p.fill('.review.ich textarea', 'geht schief'); await G.p.click('[data-aktion="review-speichern"]'); ok('erst einmal da', (await text(G, '.review.ich .review-text')) === 'geht schief'); await pause(G, 1100);
  ok('Meldung', /Review nicht gespeichert: kaputt/.test(await text(G, '#meldung-text')), await text(G, '#meldung-text')); ok('alter Wert zurück', await G.p.evaluate((l) => window.__hase.Z.hases[0].reviews.find((r) => r.user_id === l).text === 'altes Review', LUCAS));
  ok('Text als Entwurf im Blatt', (await G.p.inputValue('.review.ich textarea')) === 'geht schief'); G.stoerung = merkt(G.DB); await G.p.click('[data-aktion="review-speichern"]'); await pause(G, 1500); ok('zweiter Versuch klappt', zeile(G.DB, 1).text === 'geht schief'); return G;
};
F['Speichern: App zu, bevor der Server antwortet'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await blatt(G, 1); G.stoerung = async (n) => (n === 'POST reviews' ? 'tot' : null); await G.p.click('[data-aktion="review"]'); await G.p.fill('.review.ich textarea', 'unterwegs'); await G.p.click('[data-aktion="review-speichern"]');
  await G.los(); await G.da(); await G.frisch(); await blatt(G, 1); ok('Text ist noch da', (await G.p.inputValue('.review.ich textarea')) === 'unterwegs'); return G;
};
F['Speichern: Sorte ändern'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await blatt(G, 2); G.netz = { ms: 500, kbs: 1e5 }; const los = async (n) => { await G.p.click('[data-aktion="bearbeiten"]'); await G.p.fill('#hase-form [name="name"]', n); await G.p.click('#hase-form [type="submit"]'); };
  await los('Umbenannt'); ok('sofort im Blatt und in der Liste', await G.p.evaluate(() => document.querySelector('#blatt').label === 'Umbenannt' && /Umbenannt/.test(document.querySelector('#sorten-liste').textContent))); await pause(G, 1600); ok('gespeichert', G.DB.tabellen.hases[1].name === 'Umbenannt');
  G.stoerung = async (n) => (n === 'PATCH hases' ? { status: 500, text: '{"message":"kaputt"}' } : null); await los('Zweiter Name'); await pause(G, 1400);
  ok('scheitert: alter Name', await G.p.evaluate(() => document.querySelector('#blatt').label === 'Umbenannt')); ok('Blatt sagt es', /nicht gespeichert/.test(await text(G, '#blatt-inhalt .entwurf'))); await G.p.click('#blatt-inhalt .entwurf button'); ok('Eingabe ist noch da', (await G.p.inputValue('#hase-form [name="name"]')) === 'Zweiter Name');
  await G.p.click('#form-verwerfen'); ok('verwerfen geht', (await G.p.inputValue('#hase-form [name="name"]')) === 'Umbenannt'); return G;
};
F['Speichern: Name'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('ich'); G.netz = { ms: 500, kbs: 1e5 }; await G.p.fill('#profil-name', 'Lola'); await G.p.click('#profil-speichern'); ok('sofort', await G.p.evaluate((l) => window.__hase.Z.profile[l] === 'Lola', LUCAS)); await pause(G, 1500); ok('gespeichert', G.DB.tabellen.profile[0].name === 'Lola');
  G.stoerung = async (n) => (n === 'POST profile' ? { status: 500, text: '{"message":"kaputt"}' } : null); await G.p.fill('#profil-name', 'Fehlt'); await G.p.click('#profil-speichern'); await pause(G, 1500); ok('scheitert: alter Name gilt', await G.p.evaluate((l) => window.__hase.Z.profile[l] === 'Lola', LUCAS));
  await G.los(); await G.da(); await G.frisch(); await G.reiter('ich'); ok('Entwurf auch nach dem Neustart', (await G.p.inputValue('#profil-name')) === 'Fehlt' && await sichtbar(G, '#name-entwurf')); await G.p.click('#name-verwerfen'); ok('verworfen', (await G.p.inputValue('#profil-name')) === 'Lola' && !(await sichtbar(G, '#name-entwurf'))); return G;
};

// ------------------------------------------------------------------ 3 Karte vorausladen
const kartenRufe = (G) => G.rufe.filter((r) => /karte |GET orte|maplibre-gl\.js/.test(r));
F['Karte: lädt voraus, ohne Standort'] = async (ok) => {
  const G = await auf(); G.rufe.length = 0; await G.los(); await G.da(); ok('nicht beim Start', !kartenRufe(G).length); await G.frisch(); await pause(G, 4000); const r = kartenRufe(G);
  ok('Bibliothek, Stil und Orte', r.some((x) => /maplibre/.test(x)) && r.some((x) => /styles/.test(x)) && r.some((x) => /orte/.test(x)), r.join()); ok('Orte gemerkt', await G.p.evaluate((l) => /Kiosk/.test(localStorage.getItem('hasedb.karte.orte-' + l)), LUCAS)); ok('Standort nie gefragt', await G.p.evaluate(() => window.__standort === 0)); return G;
};
F['Karte: nicht beim Datensparen oder langsamem Netz'] = async (ok) => {
  const G = await auf(); await G.p.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }); }); G.rufe.length = 0; await G.los(); await G.da(); await G.frisch(); await pause(G, 3800); ok('Datensparmodus', !kartenRufe(G).length, kartenRufe(G).join()); await G.zu();
  const H = await auf(); await H.p.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: undefined }); }); H.netz = { ms: 1700, kbs: 1e5 }; H.rufe.length = 0; await H.los(); await H.da(); await H.frisch(); await pause(H, 3800); ok('langsames Netz ohne Auskunft des Browsers', !kartenRufe(H).length, kartenRufe(H).join()); return H;
};

// ------------------------------------------------------------------ 4 Knöpfe, 5 Kater
F['Knopf und Kater: neue Sorte'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.reiter('sorten'); await G.p.click('#sorte-neu'); await pause(G, 450); for (const [n, w] of [['name', 'Neu'], ['thc', '20'], ['terpene', 'Myrcen']]) await G.p.fill(`#hase-form [name="${n}"]`, w);
  const K = '#hase-form [type="submit"]', wie = () => G.p.evaluate((k) => { const b = document.querySelector(k), r = b.getBoundingClientRect(); return { t: b.textContent, w: Math.round(r.width), h: Math.round(r.height), busy: b.getAttribute('aria-busy'), aus: b.getAttribute('aria-disabled'), fokus: document.activeElement === b, sagt: b.nextElementSibling?.textContent, kater: !!document.querySelector('.warte-kater:not([hidden])') }; }, K);
  G.netz = { ms: 2200, kbs: 1e5 }; const vor = await wie(); G.rufe.length = 0; await G.p.focus(K); await G.p.evaluate((k) => { const b = document.querySelector(k); b.click(); b.click(); }, K);
  const a = await wie(); ok('erst kein neuer Text', a.t === 'Hinzufügen' && a.busy === 'true' && a.aus === 'true', JSON.stringify(a)); await pause(G, 450); const b = await wie(); ok('nach 0,3 s spricht er', b.t === 'Wird hinzugefügt …' && b.sagt === b.t, JSON.stringify(b)); ok('gleiche Größe, Fokus bleibt', b.w === vor.w && b.h === vor.h && b.fokus, JSON.stringify([vor, b])); ok('der Kater noch nicht', !b.kater);
  await G.p.keyboard.press('Enter'); await pause(G, 800); ok('nach 1 s der Kater', (await wie()).kater); await G.p.screenshot({ path: process.env.BILDER ? process.env.BILDER + '/knopf.png' : undefined }); await pause(G, 1500);
  ok('nur einmal geschickt', G.rufe.filter((r) => r === 'POST hases').length === 1, G.rufe.join()); ok('der Kater weg', !(await G.p.evaluate(() => !!document.querySelector('.warte-kater:not([hidden])')))); ok('Meldung', /hinzugefügt/.test(await text(G, '#meldung-text'))); return G;
};
F['Knopf: schnelle Antwort bleibt stumm'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); await G.p.evaluate(async () => { const { warteAuf } = await import('./warten.js?v=34'); const b = document.createElement('button'); b.className = 'knopf'; b.textContent = 'Los'; document.body.append(b); window.__t = []; new MutationObserver(() => window.__t.push(b.textContent)).observe(b, { childList: true }); window.__r = await warteAuf(b, 'Dauert …', async () => 7); window.__b = b.outerHTML; });
  ok('kein Flackern', await G.p.evaluate(() => window.__t.length === 0 && window.__r === 7 && !/aria|style="[^"]/.test(window.__b)), await G.p.evaluate(() => window.__b)); return G;
};
F['Kater: Weniger Bewegung'] = async (ok) => {
  const G = await auf({ ruhig: true }); await G.los(); await G.da(); await G.frisch(); await G.p.evaluate(async () => { const { katerWartet } = await import('./warten.js?v=34'); window.__ende = katerWartet('Probe'); }); await pause(G, 1200);
  ok('zu sehen und still', await G.p.evaluate(() => { const s = document.querySelector('.warte-kater'); return s.checkVisibility() && s.getAnimations({ subtree: true }).length === 0; })); await G.p.evaluate(() => window.__ende()); return G;
};
F['Knopf: Challenge verlassen, Nachladen dazwischen'] = async (ok) => {
  const DB = datenbank(); DB.tabellen.challenges = [{ id: 'c1', ersteller: PATONG, beginn: iso(-2), dauer: 7, challenge_teilnahme: [{ user_id: LUCAS }] }]; const G = await auf({ DB }); await G.los(); await G.da(); await G.frisch(); await G.reiter('vergleich'); G.netz = { ms: 900, kbs: 1e5 }; G.rufe.length = 0;
  await G.p.click('#challenge [data-ch="auf"]'); await pause(G, 500); await G.p.click('[data-ch="raus"]'); await pause(G, 400); await G.p.click('#bestaetigen-ja'); await pause(G, 900); await G.p.evaluate(() => { dispatchEvent(new Event('online')); }); await pause(G, 300); ok('Knopf wartet weiter', (await text(G, '[data-ch="raus"]')) === 'Wird verlassen …', await text(G, '#ch-blatt'));
  await pause(G, 2600); ok('einmal geschickt, Knopf frei', G.rufe.filter((r) => r === 'DELETE challenge_teilnahme').length === 1 && (await text(G, DB.banden ? '#ch-blatt [data-ch="mit"]' : '[data-ch="raus"]')) === (DB.banden ? 'Mitmachen' : 'Verlassen')   /* mit Banden kommt der Stand ohne mich schon zurück */, G.rufe.join()); return G;
};
F['Knopf: Anmelden'] = async (ok) => {
  const G = await geraet(datenbank(), { netz: { ms: 0, kbs: 1e6 } }); await G.los(); await G.p.waitForSelector('#login:not([hidden])'); G.netz = { ms: 700, kbs: 1e6 }; await G.p.fill('#login-mail', 'lucas@example.org'); await G.p.fill('#login-pw', 'x'); await G.p.click('#login-form [type="submit"]'); await pause(G, 1100);
  ok('bleibt stehen und sagt, was passiert', (await text(G, '#login-form [type="submit"]')) === 'Wird angemeldet …' && await sichtbar(G, '#login')); await G.da(); ok('dann die App, Anmeldung zu', !(await sichtbar(G, '#login'))); return G;
};

// ------------------------------------------------------------------ 6 Abmelden
const abmelden = async (G) => { await G.reiter('ich'); const weg = G.p.waitForEvent('request', { predicate: (r) => r.isNavigationRequest(), timeout: 20000 }), t = Date.now(); await G.p.evaluate(() => { document.querySelector('#mehr').open = true; }); await G.p.click('#abmelden'); await weg; const ms = Date.now() - t; await G.p.waitForSelector('#login:not([hidden])'); return ms; };
const spurlos = (G) => G.p.evaluate(() => !Object.keys(localStorage).some((k) => /auth-token|^hasebau\.(stand|entwurf|wartet)/.test(k)));
F['Abmelden: ohne Service Worker, Server tot'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); const s = await abmelden(G); ok('schnell', s < 1000, s + ' ms'); ok('nichts bleibt', await spurlos(G));
  await G.vorher(); G.stoerung = async () => 'tot'; const t = await abmelden(G); ok('Server tot: höchstens etwa 3 s', t < 3400, t + ' ms'); ok('trotzdem abgemeldet', await spurlos(G)); return G;
};
F['Abmelden: Abo endet, auch mitten in einer Prüfung'] = async (ok) => {
  const G = await auf(); await G.p.addInitScript(() => {
    const abo = { endpoint: 'https://push/1', options: {}, unsubscribe: async () => { localStorage.setItem('abo', 'beendet'); return true; }, toJSON: () => ({ endpoint: 'https://push/1', keys: { p256dh: 'a', auth: 'b' } }) };
    const pushManager = { getSubscription: async () => (localStorage.getItem('abo') === 'da' ? abo : null), subscribe: async () => { localStorage.setItem('abo', 'da'); return abo; } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({ pushManager }), getRegistration: async () => ({ pushManager }), register: async () => {}, addEventListener() {} } });
    Object.defineProperty(Notification, 'permission', { value: 'granted' });
  });
  await G.p.evaluate((l) => { localStorage.setItem('abo', 'da'); localStorage.setItem('hasedb.erinnerung', JSON.stringify({ user: l, adresse: 'https://push/1', woche: '18:00', ende: '14:00', an: true })); }, LUCAS);
  await G.los(); await G.da(); await G.frisch(); G.stoerung = async () => 'tot'; await G.p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await pause(G, 200); const t = await abmelden(G);
  ok('höchstens etwa 3 s', t < 3400, t + ' ms'); ok('Abo beendet', await G.p.evaluate(() => localStorage.getItem('abo') === 'beendet')); ok('nichts gemerkt', await G.p.evaluate(() => !localStorage.getItem('hasedb.erinnerung'))); return G;
};
F['Abmelden: Ungespeichertes wird genannt'] = async (ok) => {
  const G = await auf(); await G.los(); await G.da(); await G.frisch(); G.stoerung = async (n) => (n === 'POST profile' ? 'tot' : null); await G.reiter('ich'); await G.p.fill('#profil-name', 'Neu'); await G.p.click('#profil-speichern'); await G.p.evaluate(() => { document.querySelector('#mehr').open = true; }); await G.p.click('#abmelden'); await pause(G, 1700);
  ok('fragt nach', /noch nicht gespeichert/.test(await text(G, '#bestaetigen-text')) && await G.p.evaluate(() => document.querySelector('#bestaetigen').open)); ok('der Kater ruht dabei', await G.p.evaluate(() => !document.querySelector('.warte-kater:not([hidden])'))); await G.p.click('#bestaetigen-nein'); await pause(G, 500); ok('Knopf wieder frei', (await G.p.textContent('#abmelden')) === 'Abmelden'); return G;
};

F['Karte: öffnen, der Kater wartet nur dort'] = async (ok) => {
  const G = await auf({ karte: true }); G.netz = { ms: 900, kbs: 1e5 }; await G.los(); await G.da(); await G.reiter('karte'); await G.p.waitForFunction(() => document.querySelector('.warte-kater')?.checkVisibility()).catch(() => {}); ok('der Kater wartet', (await text(G, '.warte-kater')) === 'Karte wird geladen …', await text(G, '.warte-kater')); await G.p.screenshot({ path: process.env.BILDER ? process.env.BILDER + '/karte.png' : undefined });
  await G.reiter('sorten'); ok('beim Weggehen weg', !(await sichtbar(G, '.warte-kater'))); await G.reiter('karte'); await G.p.waitForFunction(() => window.__karte?.map.getSource('openmaptiles'), null, { timeout: 20000 }); ok('fertig: weg', await G.p.waitForFunction(() => !document.querySelector('.warte-kater')?.checkVisibility(), null, { timeout: 25000 }).then(() => true, () => false));
  ok('füllt die Seite', await G.p.evaluate(() => { const c = document.querySelector('#karte-map canvas'), e = document.querySelector('#karte-map'); return c.clientWidth === e.clientWidth && c.clientHeight === e.clientHeight; })); ok('Standort nie gefragt', await G.p.evaluate(() => window.__standort === 0));
  await G.p.waitForSelector('.mk'); await G.p.evaluate(() => document.querySelector('.mk').click()); await pause(G, 400);
  // Die Antwort kommt erst, wenn der Text geprüft ist. Mit festen Zeiten klappte das nur zwischen 400 und 1100 ms nach dem Tippen, unter Last war es dann mal rot
  let los; const halt = new Promise((f) => { los = f; }), sonst = G.stoerung; G.stoerung = async (n, q) => { if (n === 'DELETE orte') await halt; return sonst(n, q); };
  await G.p.click('#ort-loeschen'); await pause(G, 400); await G.p.click('#bestaetigen-ja'); ok('Ort löschen spricht', await G.p.waitForFunction(() => document.querySelector('#ort-loeschen').textContent === 'Wird gelöscht …').then(() => true, () => false)); ok('bis zur Antwort bleibt er stehen', !!(await G.p.$('.mk')));
  los(); ok('gelöscht', await G.p.waitForSelector('.mk', { state: 'detached' }).then(() => true, () => false)); return G;
};

const faelle = Object.entries(F).filter(([n]) => n.includes(nur)); let i = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (i < faelle.length) {
    const [n, f] = faelle[i++]; let G;
    const ok = (was, b, x = '') => { if (b) gut++; else { schlecht++; console.log('FEHLER:', n, '|', was, x); } };
    try { G = await f(ok); ok('keine Fehler im Browser', !G.fehler.length, G.fehler.join()); } catch (e) { ok('läuft durch', false, e.stack.split('\n').slice(0, 9).join('\n')); }
    if (G) await G.zu().catch(() => {});
  }
}));
console.log(`${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
