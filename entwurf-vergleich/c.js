// Entwurf C „Ein Haus“: Jeder hat ein festes Stockwerk, niemand rutscht nach unten. Auf dem Dach sitzt, wer vorn liegt. Der Wasserturm füllt sich mit dem gemeinsamen Ziel
import { himmel } from '../welt/haeuser.js?v=35';
import { esc, kater, boris, wimpel, kopf, auswahl, meta, ansage, platzText, freiText, einmal, zeichenSvg, chSatz, chLauf, raster, zielText, ARTEN, ZEICHEN, r1 } from './teile.js?v=1';

const nacht = (W, H, n) => `<div class="v-nacht">${einmal(himmel(W, H, n, { unten: 120, frei: 30 }))}</div>`;
/** Wasserturm auf dem Dach: Licht steigt mit dem gemeinsamen Ziel */
const turm = (anteil) => { const h = r1(62 * Math.max(0.04, Math.min(1, anteil))); return `<svg class="c-tank" width="84" height="122" viewBox="0 0 84 122" aria-hidden="true"><path d="M18 88L10 122M66 88L74 122M42 88V122M14 106H70" stroke="#6a57b8" stroke-width="6" stroke-linecap="round"/><path d="M6 26L38 4q4-3 8 0L78 26Z" fill="#8a5cc4"/><rect x="8" y="24" width="68" height="68" rx="9" fill="#1c1a52"/><clipPath id="§t"><rect x="11" y="27" width="62" height="62" rx="7"/></clipPath><g clip-path="url(#§t)"><rect x="11" y="${r1(89 - h)}" width="62" height="${h}" fill="#ffdf8a"/><rect x="11" y="${r1(89 - h)}" width="62" height="5" fill="#fff4dc"/></g></svg>`; };
const fensterreihe = (p, art) => { const [sp, h] = p.n > 30 ? [30, 36] : p.n > 7 ? [15, 44] : [7, 40]; return `<svg class="c-naechte" viewBox="0 0 270 ${h}" aria-hidden="true">${raster(p, art, 0, 0, 270, h, sp)}</svg>`; };

function stock(p, Z) {
  const t = p.du ? 'div' : 'button', innen = `<span class="c-bogen${p.da ? '' : ' dunkel'}">${kater(p)}</span><span class="c-wohnung"><span class="c-name"><b>${esc(p.name)}</b>${p.da ? `<strong>${p.frei}</strong>` : ''}</span>${p.da ? fensterreihe(p, Z.art) : ''}<span class="c-fuss">${p.du && p.platz ? `<em>${platzText(p)}</em>` : ''}${meta(p)}</span></span>`;
  return `<li data-stock="${p.stock}"><${t} class="c-stock${p.du ? ' du' : ''}" ${p.du ? 'data-ich' : `data-tu="duell" data-wert="${p.id}" aria-label="${p.stock}. Stock, ${esc(ansage(p))}"`}>${innen}</${t}></li>`;
}
const tor = (b) => `<button class="c-tor" data-tu="bande">${wimpel(b.zeichen, 40)}<svg width="58" height="74" viewBox="0 0 58 74" aria-hidden="true"><path d="M2 74V29a27 27 0 0 1 54 0V74Z" fill="#1c1a52"/><path d="M8 74V30a21 21 0 0 1 42 0V74Z" fill="#ffdf8a"/><path d="M29 9V74M8 40H50" stroke="#1c1a52" stroke-width="3"/></svg><b>Klingelbrett</b></button>`;

export default {
  name: 'Ein Haus',
  normal({ Z, b, s, c, W, H, breit }) {
    const oben = s.vorn.slice(0, 3), zwei = breit && s.alle.length > 5, von = [...s.alle].sort((x, y) => y.stock - x.stock), aufzug = !breit && von.length > 6;
    const namen = s.vorn.length > 2 ? `${s.vorn.length} gleichauf` : s.vorn.map((p) => p.name).join(' und '), eins = s.vorn.length === 1 && !s.vorn[0].du;
    const schild = s.vorn.length ? `${ZEICHEN.krone}<b>${esc(namen)}</b><span>${s.vorn[0].frei}</span>` : '';
    return `${nacht(W, 420, Array.from({ length: Math.min(40, s.monat) }, () => Z.art))}<div class="c${zwei ? ' zwei' : ''}">${kopf(b)}
      <div class="c-dach">${einmal(turm(s.monat / s.ziel))}<div class="c-vorn"><div class="c-katzen">${oben.map((p) => kater(p, 'fit')).join('')}</div></div><svg class="c-kamin" width="44" height="70" viewBox="0 0 44 70" aria-hidden="true"><rect x="5" y="8" width="34" height="62" rx="5" fill="#b8518a"/><rect width="44" height="15" rx="6" fill="#d76ba4"/></svg></div>
      <div class="c-haus"><div class="c-kante">${s.vorn.length ? (eins ? `<button class="v-pille" data-tu="duell" data-wert="${s.vorn[0].id}" aria-label="Vorn: ${esc(ansage(s.vorn[0]))}">${schild}</button>` : `<div class="v-pille" role="note" aria-label="Vorn: ${esc(s.vorn.map((p) => p.name).join(', '))}, ${freiText(s.vorn[0].frei)}">${schild}</div>`) : ''}</div>
        <div class="c-auswahl">${auswahl(Z)}</div>
        <div class="c-gemeinsam"><button data-tu="challenge">${zeichenSvg(c.art, false, 32)}<span><b>${ARTEN[c.art].name}-Challenge</b><small>${chSatz(c)}</small>${chLauf(c)}</span></button><div><span>${zielText(s, Z.art)}<span class="v-fuell"><i style="width:${r1(Math.min(1, s.monat / s.ziel) * 100)}%"></i></span></span></div></div>
        <div class="c-innen"><ol class="c-stockwerke" reversed aria-label="Stockwerke" style="--z:${Math.ceil(von.length / 2)}">${von.map((p) => stock(p, Z)).join('')}</ol>
        ${aufzug ? `<div class="c-schacht"><div class="c-aufzug" id="c-aufzug" role="slider" aria-orientation="vertical" tabindex="0" aria-label="Aufzug" aria-valuemin="1" aria-valuemax="${von.length}"><svg aria-hidden="true" viewBox="0 0 44 ${von.length * 10}" preserveAspectRatio="none">${von.map((p, i) => `<rect x="${p.du ? 8 : 17}" y="${i * 10 + 2.500}" width="${p.du ? 28 : 10}" height="5" fill="${p.du ? '#ffdf8a' : p.platz === 1 ? '#fff4dc' : '#7a6ed0'}"/>`).join('')}</svg><i id="c-kabine"></i></div></div>` : ''}</div>
        ${tor(b)}</div></div>`;
  },
  danach({ rolle }) {
    const az = document.querySelector('#c-aufzug'); if (!az) return;
    const st = [...document.querySelectorAll('[data-stock]')], k = document.querySelector('#c-kabine'), oben = () => rolle.getBoundingClientRect().top + 76;
    const zeige = () => { const a = st[0].getBoundingClientRect().top, h = st[st.length - 1].getBoundingClientRect().bottom - a, sicht = (rolle.clientHeight - 170) / h, t = Math.max(0, Math.min(1 - sicht, (oben() - a) / h)); k.style.height = `${sicht * 100}%`; k.style.top = `${t * 100}%`; const i = Math.min(st.length - 1, Math.round((t + sicht / 2) * st.length)); az.setAttribute('aria-valuenow', st[i].dataset.stock); az.setAttribute('aria-valuetext', `${st[i].dataset.stock}. Stock, ${st[i].querySelector('b').textContent}`); };
    const geh = (i) => { const el = st[Math.max(0, Math.min(st.length - 1, i))]; rolle.scrollTop += el.getBoundingClientRect().top - oben() - (rolle.clientHeight - 170) / 2 + el.offsetHeight / 2; };
    const zu = (e) => { const r = az.getBoundingClientRect(); geh(Math.floor((e.clientY - r.top) / r.height * st.length)); };
    zeige(); rolle.onscroll = zeige; az.onpointerdown = (e) => { az.setPointerCapture(e.pointerId); zu(e); az.onpointermove = zu; }; az.onpointerup = az.onpointercancel = () => { az.onpointermove = null; };
    az.onkeydown = (e) => { const d = { ArrowUp: -1, ArrowDown: 1, Home: -99, End: 99 }[e.key], i = st.findIndex((x) => x.dataset.stock === az.getAttribute('aria-valuenow')); if (d) { e.preventDefault(); geh(i + d); } };
  },
  allein({ Z, b, s, W, einladen }) {
    const leer = (i) => `<li><div class="c-stock leer"><span class="c-bogen dunkel"></span><span class="c-wohnung"><b>${i}. Stock frei</b></span></div></li>`;
    return `${nacht(W, 420, [])}<div class="c allein">${kopf(b)}<div class="c-dach"><div class="c-vorn"><div class="c-katzen">${boris('fragt')}</div></div></div><div class="c-haus"><div class="c-kante"></div><ol class="c-stockwerke">${leer(2)}${stock({ ...s.ich, platz: 0 }, Z)}</ol></div><section class="v-boden v-schmal">${einladen}</section></div>`;
  },
  ohne({ W, beitreten }) {
    return `${nacht(W, 420, [])}<div class="c allein"><div class="c-dach hoch"><div class="c-vorn"><div class="c-katzen">${boris('fragt')}</div></div></div><div class="c-haus"><div class="c-kante"></div><div class="c-eingang"><svg width="96" height="122" viewBox="0 0 58 74" aria-hidden="true"><path d="M2 74V29a27 27 0 0 1 54 0V74Z" fill="#1c1a52"/><path d="M8 74V30a21 21 0 0 1 42 0V74Z" fill="#2a2768"/><circle cx="43" cy="48" r="2.500" fill="#ffdf8a"/></svg></div></div><section class="v-boden v-schmal">${beitreten}</section></div>`;
  },
};
