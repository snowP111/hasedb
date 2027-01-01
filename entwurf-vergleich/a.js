// Entwurf A „Siegertreppe“: oben die ersten drei als Türme, darunter Zeilen. Der Mond füllt sich mit dem gemeinsamen Ziel
import { himmel, turm } from '../welt/haeuser.js?v=35';
import { esc, kater, boris, kopf, auswahl, meta, ansage, zeile, gekuerzt, einmal, chKarte, zielText, platzText, r1 } from './teile.js?v=1';

/** Mond, der von rechts nach links voll wird. anteil 0 bis 1 */
export function mond(anteil, g, rand = true) {
  const a = Math.max(0.02, Math.min(1, anteil)), rx = r1(50 * Math.abs(1 - 2 * a));
  return `<svg width="${g}" height="${g}" viewBox="-64 -64 128 128" aria-hidden="true">${rand ? `<circle r="62" fill="#ffd76a" opacity="${r1(0.06 + a * 0.1)}"/>` : ''}<circle r="50" fill="#5a4a9c"/>${a >= 1 ? '<circle r="50" fill="#ffdf8a"/>' : `<path d="M0 -50A50 50 0 0 1 0 50A${rx} 50 0 0 ${a > 0.5 ? 1 : 0} 0 -50Z" fill="#ffdf8a"/>`}<g fill="#000" opacity=".07"><circle cx="20" cy="-20" r="8"/><circle cx="26" cy="14" r="6"/><circle cx="-18" cy="10" r="9"/></g></svg>`;
}
const freierTurm = (b, h, nr, warm) => `<svg width="${b + 12}" height="${h}" viewBox="-6 0 ${b + 12} ${h}" aria-hidden="true"><rect y="8" width="${b}" height="${h}" fill="${warm ? '#423a96' : '#221f5c'}"/><rect x="-6" width="${b + 12}" height="18" rx="7" fill="${warm ? '#e0685f' : '#4a4199'}"/></svg>`;
const nacht = (W, H, n) => `<div class="v-nacht">${einmal(himmel(W, H, n, { unten: 190, frei: 40 }))}</div>`;

/** Die ersten drei: zweiter, erster, dritter. Zu viert stehen alle vier oben, sonst bliebe unten eine einzelne Person übrig.
 * Bei Gleichstand sind die Türme gleich hoch und tragen dieselbe Zahl */
function treppe(s, Z, b, max) {
  const sp = Z.tage > 30 ? Math.floor((b - 12) / 11) : Z.tage > 7 ? (b > 84 ? 4 : 3) : 2, stufe = Math.min(34, (max - 46) / Math.ceil(Z.tage / sp)), [x, y, z, q] = s.mit;
  return [y, x, z, s.mit.length === 4 && q].filter(Boolean).map((p) => { const t = p.du ? 'div' : 'button'; return `<li style="width:${b + 14}px"><${t} ${p.du ? 'data-ich' : `data-tu="duell" data-wert="${p.id}" aria-label="${esc((p.platz <= 3 ? platzText(p) + ', ' : '') + ansage(p))}"`} class="a-turm"><span class="a-bau">${kater(p)}${einmal(turm(Z.art, p.frei, s.alle.indexOf(p), { b, sp, stufe }))}</span><span class="a-schild${p.du ? ' du' : ''}"><strong>${p.frei}</strong><b>${esc(p.name)}</b>${p.du || p.platz <= 3 ? `<small>${platzText(p)}</small>` : ''}${meta(p)}</span></${t}></li>`; }).join('');
}

export default {
  name: 'Siegertreppe',
  normal({ Z, b, s, c, W, H, breit }) {
    const oben = s.mit.length === 4 ? 4 : 3, rest = s.mit.slice(oben), allein = breit && !rest.length && !s.ohne.length, br = breit && !allein ? W * 0.5 : W, drin = s.mit.slice(0, oben).some((p) => p.du), tb = Math.round(Math.min(breit ? 128 : 96, (br - 78) / oben)), hoch = allein ? H - 196 : breit ? H : Math.max(400, H - (drin ? 118 : 150)), max = hoch - 66 - 68 - 112 - tb * 1.02;
    const zeilen = gekuerzt(rest, 5, Z.alle), lichter = Array.from({ length: Math.min(70, s.monat) }, () => Z.art);
    return `${nacht(W, hoch + 40, lichter)}<div class="a${allein ? ' eine' : ''}"><section class="a-szene" style="min-height:${r1(hoch)}px">${kopf(b)}
        <div class="a-mond" style="top:${breit ? 84 : 70}px">${mond(s.monat / s.ziel, breit ? 150 : 104)}</div>
        <ol class="a-treppe${s.mit.slice(0, oben).some((p) => p.name.length > 11) ? ' lang' : ''}" aria-label="Vorn">${treppe(s, Z, tb, max)}</ol>${auswahl(Z)}</section>
      <section class="v-boden"><div class="v-paar">${chKarte(c)}<div class="v-karte ziel-karte">${mond(s.monat / s.ziel, 40, false)}<span>${zielText(s, Z.art)}</span></div></div>
        ${rest.length ? `<ul class="v-liste">${zeilen.map((p) => (p ? zeile(p, Z.art) : '<li class="v-luecke" aria-hidden="true"><i></i><i></i><i></i></li>')).join('')}</ul>` : ''}
        ${zeilen.length < rest.length ? `<button class="knopf v-breit" data-tu="alle">Alle ${s.mit.length} zeigen</button>` : ''}
        ${s.ohne.length ? `<ul class="v-liste">${s.ohne.map((p) => zeile(p, Z.art)).join('')}</ul>` : ''}</section></div>`;
  },
  allein({ Z, b, s, W, H, breit, einladen }) {
    const hoch = breit ? H * 0.66 : Math.max(330, H - 330), tb = breit ? 120 : Math.min(88, Math.floor((W - 72) / 3)), p = s.ich;
    return `${nacht(W, hoch, [])}<div class="v-mitte"><section class="a-szene" style="min-height:${r1(hoch)}px">${kopf(b)}<div class="a-treppe"><div>${freierTurm(tb, 74, 0)}</div><div class="a-turm">${boris('fragt')}${einmal(turm(Z.art, p.frei, 0, { b: tb, sp: Z.tage > 30 ? 7 : 4, stufe: Z.tage > 30 ? 9 : 15 }))}</div><div>${freierTurm(tb, 48, 1)}</div></div></section><section class="v-boden">${einladen}</section></div>`;
  },
  ohne({ W, H, breit, beitreten }) {
    const hoch = breit ? H * 0.58 : Math.max(250, H - 390), tb = breit ? 120 : Math.min(88, Math.floor((W - 72) / 3));
    return `${nacht(W, hoch, [])}<div class="v-mitte"><section class="a-szene" style="min-height:${r1(hoch)}px"><div class="a-treppe"><div>${freierTurm(tb, 96, 0)}</div><div class="a-turm">${boris('fragt')}${freierTurm(tb, 120, 1, true)}</div><div>${freierTurm(tb, 62, 1)}</div></div></section><section class="v-boden">${beitreten}</section></div>`;
  },
};
