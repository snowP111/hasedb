// Entwurf Vergleich – die Seite: Pult oben (Entwurf, Personen, Lage), darunter die Ansicht wie in der App. Alles nur im Speicher, neu laden setzt zurück
import { bande, stand, challenge, ICH } from './daten.js?v=1';
import { kater, platzText, freiText, vorlagen, SYMBOL, ALLE } from './teile.js?v=1';
import * as B from './blaetter.js?v=1';
import a from './a.js?v=1';
import b from './b.js?v=1';
import c from './c.js?v=1';
const $ = (q, w = document) => w.querySelector(q), ENTWURF = { a, b, c }, ZAHLEN = [1, 4, 12, 30];
const LAGE = { '': 'Alltag', ohne: 'Noch keine Bande', verwalten: 'Mitglieder verwalten', leer: 'Jemand ohne Einträge', lang: 'Lange Namen', gleich: 'Gleichstand' };
const Z = { e: 'a', n: 4, lage: '', art: 'gras', tage: 30, alle: false, chAlle: false, haus: '', dabei: true }, neu = { name: '', zeichen: 'mond' };
let gang = null, blatt = null, io = null;

/** Adresse: #a-30-gleich-bier-90 */
function lies() {
  const t = location.hash.slice(1).split('-'); if (ENTWURF[t[0]]) Z.e = t[0]; if (ZAHLEN.includes(+t[1])) Z.n = +t[1]; Z.lage = Object.hasOwn(LAGE, t[2] || '') ? t[2] || '' : ''; if (ALLE.includes(t[3])) Z.art = t[3]; if ([7, 30, 90].includes(+t[4])) Z.tage = +t[4];
}
const merke = () => history.replaceState(null, '', `#${Z.e}-${Z.n}-${Z.lage}-${Z.art}-${Z.tage}`);
/** Andere Bande: Was man im Entwurf verändert hat, gilt nur bis hier */
function frisch() { gang = bande(Z.n, Z.lage); Object.assign(Z, { alle: false, chAlle: false, haus: '', dabei: true }); }

function pult() {
  $('#pult').innerHTML = `<div role="group" aria-label="Entwurf">${Object.keys(ENTWURF).map((e) => `<button data-pult="e" data-wert="${e}" aria-pressed="${e === Z.e}" aria-label="Entwurf ${e.toUpperCase()}, ${ENTWURF[e].name}">${e.toUpperCase()}</button>`).join('')}</div>
    <label><span class="nur-vorlesen">Personen</span><select data-pult="n">${ZAHLEN.map((n) => `<option value="${n}" ${n === Z.n ? 'selected' : ''}>${n === 1 ? 'Nur du' : n + ' Personen'}</option>`).join('')}</select></label>
    <div class="nur-breit" role="group" aria-label="Personen">${ZAHLEN.map((n) => `<button data-pult="n" data-wert="${n}" aria-pressed="${n === Z.n}" aria-label="${n === 1 ? '1 Person' : n + ' Personen'}">${n}</button>`).join('')}</div>
    <label><span class="nur-vorlesen">Lage</span><select data-pult="lage">${Object.entries(LAGE).map(([k, t]) => `<option value="${k}" ${k === Z.lage ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
}
const leiste = () => `<div class="reiter v-reiter" aria-hidden="true"><i class="marke"></i>${['start', 'kalender', 'vergleich', 'ich'].map((x) => `<span class="${x === 'vergleich' ? 'aktiv' : ''}">${SYMBOL[x]}${x === 'vergleich' ? '<span class="reiter-wort">Vergleich</span>' : ''}</span>`).join('')}</div>`;

const rechne = () => ({ s: stand(gang, Z.art, Z.tage), c: challenge(gang, Z.dabei) });
function zeichne(halten) {
  const app = $('#app'), alt = $('.v-rolle'), lage = halten && alt ? alt.scrollTop : 0, W = app.clientWidth, H = app.clientHeight, breit = W > 820, { s, c: ch } = rechne(), E = ENTWURF[Z.e];
  const fokus = halten && document.activeElement?.dataset?.tu && app.contains(document.activeElement) ? [document.activeElement.dataset.tu, document.activeElement.dataset.wert] : null;
  const o = { Z, b: gang, s, c: ch, W, H, breit, einladen: B.einladen(gang, 'Boris wartet auf deine Bande'), beitreten: B.beitreten() }, art = Z.lage === 'ohne' ? 'ohne' : gang.leute.length === 1 ? 'allein' : 'normal';
  app.innerHTML = `${vorlagen()}<div class="v-rolle e-${Z.e} ${art}">${E[art](o)}</div>${art === 'normal' ? `<button class="v-ich" data-tu="zu-mir" aria-label="${platzText(s.ich)}, ${freiText(s.ich.frei)}. Zu deinem Platz">${kater(s.ich)}<b>${platzText(s.ich)}</b><span>${freiText(s.ich.frei)}</span></button>` : ''}${leiste()}`;
  const rolle = $('.v-rolle'); E.danach?.({ Z, rolle }); rolle.scrollTop = lage; pult(); merke();
  // Die Leiste mit dem eigenen Platz kommt nur, wenn er sonst nicht zu sehen ist
  io?.disconnect(); const ich = rolle.querySelectorAll('[data-ich]'), l = $('.v-ich'), da = new Set();
  if (l && ich.length) { io = new IntersectionObserver((xs) => { for (const x of xs) da[x.intersectionRatio > 0.6 ? 'add' : 'delete'](x.target); l.classList.toggle('weg', da.size > 0); l.inert = da.size > 0; }, { root: rolle, rootMargin: '0px 0px -84px 0px', threshold: [0, 0.6, 0.65, 1] }); ich.forEach((x) => io.observe(x)); }
  if (fokus) app.querySelector(`[data-tu="${fokus[0]}"]${fokus[1] ? `[data-wert="${fokus[1]}"]` : ''}`)?.focus({ preventScroll: true });
}

// ------------------------------------------------------------------ Blätter
const lade = $('#lade');
function auf(f, danach) { blatt = { f, danach }; const oben = $('.v-inhalt', lade)?.scrollTop || 0, war = lade.open; lade.innerHTML = f(); if (!war) lade.showModal(); else $('.v-inhalt', lade).scrollTop = oben; danach?.(); }
const zu = () => { if (lade.open) lade.close(); };
lade.addEventListener('close', () => { if (lade.open) return; /* kommt verspätet, vielleicht ist schon das nächste Blatt offen */ blatt = null; lade.innerHTML = ''; if (Z.lage === 'verwalten') { Z.lage = ''; pult(); merke(); } });
lade.addEventListener('click', (e) => { if (e.target === lade) zu(); });
const verwalte = (offen) => auf(() => B.bandeBlatt(Z, gang, stand(gang, Z.art, Z.tage), offen));
const fokusAuf = (q) => $(q, lade)?.focus({ preventScroll: true });
let rufUhr; function ruf(t) { const r = $('#ruf'); (lade.open ? lade : document.body).append(r); r.textContent = t; r.classList.add('da'); clearTimeout(rufUhr); rufUhr = setTimeout(() => { r.classList.remove('da'); document.body.append(r); }, 2600); }
const kopiere = async () => { try { await navigator.clipboard.writeText(gang.code); ruf('Code kopiert'); } catch { ruf(`Code: ${gang.code}`); } };

const TU = {
  art: (w) => { Z.art = w; zeichne(true); }, tage: (w) => { Z.tage = +w; zeichne(true); }, alle: () => { Z.alle = true; zeichne(true); },
  duell: (w) => { const s = stand(gang, Z.art, Z.tage), p = s.alle.find((x) => x.id === w); if (p) auf(() => B.duell(Z, s, p), () => B.diagramme(Z, s, p)); },
  haus: (w) => $('#b-strasse')?.geh(w),
  'zu-mir': () => { const el = $('[data-ich]'), weich = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'; if (Z.e === 'b') { $('.v-rolle').scrollTo({ top: 0, behavior: weich }); $('#b-strasse').geh(ICH); } else el?.scrollIntoView({ block: 'center', behavior: weich }); },
  bande: () => verwalte(), einladen: () => verwalte(), zu, kopieren: kopiere,
  teilen: async () => { if (navigator.share) { try { await navigator.share({ text: `Komm in meine Bande: ${gang.code}` }); } catch { /* abgebrochen */ } } else kopiere(); },
  mitglied: (w) => { const offen = $('.v-mitglieder .auf [data-tu="mitglied"]', lade)?.dataset.wert === w; verwalte(offen ? '' : w); fokusAuf(`[data-tu="mitglied"][data-wert="${w}"]`); },
  leitung: (w) => { for (const p of gang.leute) p.leitung = p.id === w; verwalte(); ruf(`${gang.leute.find((p) => p.id === w).name} leitet jetzt`); fokusAuf('.v-zu'); },
  entfernen: (w) => { const p = gang.leute.find((x) => x.id === w); auf(() => B.frage('Aus der Bande nehmen?', `${esc(p.name)} und die Bande sehen sich dann nicht mehr. Die eigenen Einträge bleiben erhalten.`, 'weg', w, 'Entfernen')); },
  weg: (w) => { gang.leute = gang.leute.filter((p) => p.id !== w); zeichne(true); if (gang.leute.length > 1) verwalte(); else zu(); }, zurueck: () => verwalte(),
  ziel: (w) => { const s = stand(gang, Z.art, Z.tage); gang.ziel = Math.max(10, s.ziel + +w); verwalte(); zeichne(true); fokusAuf(`[data-tu="ziel"][data-wert="${w}"]`); },
  verlassen: () => auf(() => B.frage('Bande verlassen?', 'Ihr seht eure Tage dann nicht mehr. Deine Einträge bleiben erhalten.', 'raus', '', 'Verlassen')), raus: () => { zu(); Z.lage = 'ohne'; zeichne(); },
  challenge: () => auf(() => B.challengeBlatt(Z, challenge(gang, Z.dabei), Z.chAlle)), 'ch-alle': () => { Z.chAlle = true; TU.challenge(); }, 'ch-raus': () => { Z.dabei = false; zeichne(true); TU.challenge(); fokusAuf('.v-zu'); },
  gruenden: () => auf(() => B.gruenden(neu)), motiv: (w) => { neu.name = $('#g-name').value; neu.zeichen = w; auf(() => B.gruenden(neu)); fokusAuf(`[data-wert="${w}"]`); },
};
const esc = (s) => s.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x]);
document.addEventListener('click', (e) => { const k = e.target.closest('[data-tu]'); if (k) TU[k.dataset.tu]?.(k.dataset.wert); const p = e.target.closest('button[data-pult]'); if (p) stelle(p.dataset.pult, p.dataset.wert); });
document.addEventListener('change', (e) => { if (e.target.matches('select[data-pult]')) stelle(e.target.dataset.pult, e.target.value); });
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'beitritt') { if (!/^[a-z]{4}-?\d\d$/i.test($('#code').value.trim())) { $('#code-fehler').textContent = 'Vier Buchstaben und zwei Ziffern, zum Beispiel MAUZ-27.'; $('#code').focus(); return; } Z.lage = ''; if (Z.n === 1) Z.n = 4; frisch(); zeichne(); ruf(`Willkommen bei ${gang.name}`); }
  if (e.target.id === 'gruendung') { const name = $('#g-name').value.trim(); if (!name) { $('#g-fehler').textContent = 'Wie heißt deine Bande?'; $('#g-name').focus(); return; } zu(); Z.lage = ''; Z.n = 1; frisch(); gang.name = name; gang.zeichen = neu.zeichen; zeichne(); }
});
function stelle(was, wert) {
  const q = document.activeElement?.matches('#pult *') ? [document.activeElement.tagName, was, document.activeElement.dataset.wert] : null;
  Z[was] = was === 'n' ? +wert : wert; if (was === 'n' && Z.lage === 'ohne') Z.lage = ''; if (was === 'lage' && wert && Z.n === 1 && wert !== 'ohne') Z.n = 4;
  if (was !== 'e') frisch(); zeichne(); if (Z.lage === 'verwalten') verwalte();
  else if (q) $(`#pult ${q[0]}[data-pult="${was}"]${q[2] ? `[data-wert="${wert}"]` : ''}`)?.focus();
}
let breite = 0; new ResizeObserver(() => { const k = $('#app').clientWidth + 'x' + $('#app').clientHeight; if (k === breite || document.activeElement?.matches('input')) return; breite = k; zeichne(true); if (blatt) auf(blatt.f, blatt.danach); }).observe($('#app'));
addEventListener('hashchange', () => { lies(); frisch(); zu(); zeichne(); if (Z.lage === 'verwalten') verwalte(); });
lies(); frisch(); breite = $('#app').clientWidth + 'x' + $('#app').clientHeight; zeichne(); if (Z.lage === 'verwalten') verwalte(); window.fertig = true;
