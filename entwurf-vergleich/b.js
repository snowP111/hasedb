// Entwurf B „Unsere Straße“: Wischen von Haus zu Haus, los geht es bei dir. Ein Fenster je Tag, am Ende der Straße ist noch ein Platz frei
import { dach, himmel } from '../welt/haeuser.js?v=35';
import { WAND, DACH } from '../welt/formen.js?v=35';
import { esc, kater, boris, kopf, auswahl, meta, ansage, platzText, freiText, einmal, chKarte, zielText, raster, ZEICHEN, r1 } from './teile.js?v=1';

const nacht = (W, H, n, mond) => `<div class="v-nacht">${einmal(himmel(W, H, n, { unten: 170, frei: 40, mond }))}</div>`;
/** Lichterkette über der Straße: zwölf Lampen, so viele an wie vom gemeinsamen Ziel geschafft */
const kette = (anteil, W, n = 12) => { const y = (t) => 6 + 4 * 15 * t * (1 - t), an = Math.round(Math.min(1, anteil) * n); return `<svg class="b-kette" width="${W}" height="40" viewBox="0 0 ${W} 40" aria-hidden="true"><path d="M0 6Q${W / 2} 36 ${W} 6" fill="none" stroke="#6a57b8" stroke-width="3"/>${Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = t * W; return `${i < an ? `<circle cx="${r1(x)}" cy="${r1(y(t) + 9)}" r="13" fill="#ffd76a" opacity=".16"/>` : ''}<circle cx="${r1(x)}" cy="${r1(y(t) + 9)}" r="6.500" fill="${i < an ? '#ffdf8a' : '#5a4a9c'}"/>`; }).join('')}</svg>`; };

/** Haus ohne Kater. Alle Häuser sind gleich hoch: Nur die Lichter unterscheiden sich */
export function haus(p, art, nr, { b, wand, dh, feld }) {
  const B = b + 20, H = dh + wand, sp = p.n > 30 ? 15 : p.n > 7 ? (feld < 124 && b > 200 ? 10 : 6) : feld < 124 ? 7 : 4;
  return einmal(`<svg width="${B}" height="${H}" viewBox="0 0 ${B} ${H}" aria-hidden="true"><rect x="${r1(10 + b * 0.74)}" y="2" width="20" height="${dh}" rx="5" fill="${DACH[(nr + 1) % 5]}"/><rect x="10" y="${dh - 8}" width="${b}" height="${wand + 8}" fill="${p.du ? '#423a96' : WAND[nr % 5]}"/>${dach(p.du ? 1 : [0, 2, 3, 1][nr % 4], 10, b, dh, p.du ? '#e0685f' : DACH[1 + nr % 4], dh - 6)}${raster(p, art, 10 + 16, dh + 12, b - 32, feld, sp)}</svg>`);
}
const masse = (H, breit, min = 292) => { const frei = Math.max(min, Math.min(breit ? 470 : 480, H - (breit ? 430 : 410))), k = Math.round(Math.min(112, frei * 0.24)), dh = Math.round(Math.min(54, frei * 0.13)), wand = Math.round(frei - k + 8 - dh), schild = 96; return { frei, k, dh, wand, feld: wand - schild - 14, b: breit ? 232 : 250 }; };
const platzFrei = (m, i = 0, knopf = true) => `<li class="b-platz" style="width:${m.b + 20}px">${knopf ? `<button class="b-frei" data-tu="einladen" aria-label="Platz frei, jemanden einladen"><i>${ZEICHEN.plus}</i><b>Platz frei</b></button>` : ''}<svg width="${m.b + 20}" height="${34 + i * 8}" aria-hidden="true"><rect x="10" y="10" width="${m.b}" height="90" rx="8" fill="#2a2768"/><rect x="2" width="${m.b + 16}" height="16" rx="7" fill="#373180"/></svg></li>`;

/** Die ganze Straße in klein: antippen oder ziehen. Der Rahmen zeigt, was gerade zu sehen ist */
function plan(reihe, W) {
  const n = reihe.length, s = Math.min(26, W / n), B = s * n, hb = s * 0.74;
  return `<div class="b-plan" id="b-plan" role="slider" tabindex="0" aria-label="Haus in der Straße" aria-valuemin="1" aria-valuemax="${n}" style="width:${r1(B)}px"><i id="b-rahmen"></i><svg width="${r1(B)}" height="44" viewBox="0 0 ${r1(B)} 44" aria-hidden="true">${reihe.map((p, i) => { const x = i * s + (s - hb) / 2, f = p.da ? p.frei / p.n : 0; return `<path d="M${r1(x)} 36V21L${r1(x + hb / 2)} 14L${r1(x + hb)} 21V36Z" fill="${p.du ? '#ffdf8a' : '#6a5fc0'}"/>${p.da && !p.du ? `<rect x="${r1(x + hb * 0.25)}" y="23" width="${r1(hb * 0.5)}" height="9" rx="1" fill="#fff4dc" opacity="${r1(0.15 + f * 0.85)}"/>` : ''}${p.platz === 1 ? `<circle cx="${r1(x + hb / 2)}" cy="7" r="3.500" fill="#ffdf8a"/>` : ''}`; }).join('')}</svg></div>`;
}

export default {
  name: 'Unsere Straße',
  normal({ Z, b, s, c, W, H, breit }) {
    const m = masse(H, breit), reihe = [...s.mit, ...s.ohne], hoch = m.frei + 230, v = s.vorn[0];
    const li = reihe.map((p) => { const nr = s.alle.indexOf(p), t = p.du ? 'div' : 'button'; return `<li data-haus="${p.id}" style="width:${m.b + 20}px"><${t} class="b-haus${p.du ? ' du' : ''}" ${p.du ? 'data-ich' : `data-tu="duell" data-wert="${p.id}" aria-label="${esc((p.platz && p.platz <= 3 ? platzText(p) + ', ' : '') + ansage(p))}"`}><span class="b-dach" style="width:${r1(m.k * 0.86)}px;height:${m.k - 8}px">${kater(p)}</span>${haus(p, Z.art, nr, m)}<span class="b-schild"><span><b>${esc(p.name)}</b>${p.du || (p.platz && p.platz <= 3) ? `<em>${platzText(p)}</em>` : ''}${meta(p)}</span>${p.da ? `<strong>${p.frei}</strong>` : ''}</span></${t}></li>`; }).join('');
    return `${nacht(W, hoch, Array.from({ length: Math.min(50, s.monat) }, () => Z.art), [W * 0.5, 150, 54])}<div class="b">${kopf(b)}
      <div class="b-ziel">${kette(s.monat / s.ziel, W)}<span class="b-zieltext">${zielText(s, Z.art)}</span></div>
      <ol class="b-strasse" id="b-strasse" aria-label="Straße der Bande">${li}${platzFrei(m)}</ol><div class="b-gehweg">
        <div class="b-sprung">${v ? `<button class="v-pille" data-tu="haus" data-wert="${v.id}" aria-label="Vorn: ${esc(v.name)}, ${freiText(v.frei)}">${ZEICHEN.krone}<b>${esc(s.vorn.length > 1 ? `${s.vorn.length} gleichauf` : v.name)}</b><span>${v.frei}</span></button>` : ''}<button class="v-pille" data-ich data-tu="haus" data-wert="ich"><b>Du</b><span>${platzText(s.ich)}</span></button></div>
        ${reihe.length > 1 ? plan(reihe, Math.min(W - 32, 720)) : ''}${auswahl(Z)}</div>
      <section class="v-boden b-boden">${chKarte(c)}</section></div>`;
  },
  danach({ Z }) {
    const st = document.querySelector('#b-strasse'), pl = document.querySelector('#b-plan'); if (!st) return;
    const haeuser = [...st.querySelectorAll('[data-haus]')], mitte = (el) => el.offsetLeft + el.offsetWidth / 2 - st.clientWidth / 2;
    const jetzt = () => haeuser.reduce((a, el, i) => (Math.abs(mitte(el) - st.scrollLeft) < Math.abs(mitte(haeuser[a]) - st.scrollLeft) ? i : a), 0);
    const zeige = () => { if (!pl) return; const r = document.querySelector('#b-rahmen'), s = pl.clientWidth / haeuser.length, schritt = haeuser.length > 1 ? haeuser[1].offsetLeft - haeuser[0].offsetLeft : 1, sicht = Math.min(haeuser.length, Math.max(1, Math.round(st.clientWidth / schritt))), erst = Math.max(0, Math.min(haeuser.length - sicht, (st.scrollLeft + st.clientWidth / 2 - haeuser[0].offsetLeft) / schritt - sicht / 2));
      r.style.width = `${s * sicht}px`; r.style.transform = `translateX(${erst * s}px)`; const i = jetzt(); pl.setAttribute('aria-valuenow', i + 1); pl.setAttribute('aria-valuetext', haeuser[i].querySelector('.b-schild b').textContent); };
    const geh = (i, weich) => st.scrollTo({ left: mitte(haeuser[Math.max(0, Math.min(haeuser.length - 1, i))]), behavior: weich && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
    geh(haeuser.findIndex((el) => el.dataset.haus === (Z.haus || 'ich'))); zeige(); st.addEventListener('scroll', zeige, { passive: true });
    st.geh = (id) => geh(haeuser.findIndex((el) => el.dataset.haus === id), true);
    if (!pl) return;
    const zu = (e) => geh(Math.floor((e.clientX - pl.getBoundingClientRect().left) / pl.clientWidth * haeuser.length));
    pl.onpointerdown = (e) => { pl.setPointerCapture(e.pointerId); zu(e); pl.onpointermove = zu; }; pl.onpointerup = pl.onpointercancel = () => { pl.onpointermove = null; };
    pl.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[e.key]; if (d) { e.preventDefault(); geh(jetzt() + d, true); } };
  },
  allein({ Z, b, s, W, H, breit, einladen }) {
    const m = masse(H, breit, 250), p = { ...s.ich };
    return `${nacht(W, m.frei + 150, [], [W * 0.5, 130, 50])}<div class="b">${kopf(b)}<ol class="b-strasse still">${platzFrei(m, 1, false)}<li style="width:${m.b + 20}px"><div class="b-haus du"><span class="b-dach" style="width:${r1(m.k * 0.86)}px;height:${m.k - 8}px">${boris('fragt')}</span>${haus(p, Z.art, 0, m)}<span class="b-schild"><span><b>Du</b>${meta(p)}</span><strong>${p.frei}</strong></span></div></li>${platzFrei(m, 0, false)}</ol><section class="v-boden v-schmal">${einladen}</section></div>`;
  },
  ohne({ W, H, breit, beitreten }) {
    const m = masse(H - 20, breit, 236), dunkel = (i) => `<li style="width:${m.b + 20}px"><svg width="${m.b + 20}" height="${m.dh + m.wand - 60 + i * 16}" aria-hidden="true"><rect x="10" y="${m.dh - 8}" width="${m.b}" height="400" fill="#2a2768"/>${dach(i, 10, m.b, m.dh, '#373180', m.dh - 6)}</svg></li>`;
    return `${nacht(W, m.frei + 130, [], [W * 0.5, 100, 50])}<div class="b b-leer"><ol class="b-strasse still">${dunkel(0)}<li style="width:${m.b + 20}px"><div class="b-haus"><span class="b-dach" style="width:${r1(m.k * 0.86)}px;height:${m.k - 8}px">${boris('fragt')}</span><svg width="${m.b + 20}" height="${m.dh + m.wand - 70}" aria-hidden="true"><rect x="10" y="${m.dh - 8}" width="${m.b}" height="400" fill="#423a96"/>${dach(1, 10, m.b, m.dh, '#e0685f', m.dh - 6)}<path d="M${m.b / 2 - 18} 400V${m.dh + 62}a28 28 0 0 1 56 0V400Z" fill="#1c1a52"/><circle cx="${m.b / 2 + 26}" cy="${m.dh + 92}" r="4" fill="#ffdf8a"/></svg></div></li>${dunkel(2)}</ol><section class="v-boden v-schmal">${beitreten}</section></div>`;
  },
};
