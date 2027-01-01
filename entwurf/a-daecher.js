// Richtung A: Über den Dächern. Jeder Tag ist ein Haus, jeder freie Tag ein Licht. In der Ferne geht nach und nach die Stadt an
(() => {
  const LICHT = { zig: ['#ffc1a0', '#ff8f6b'], bier: ['#ffe9a0', '#ffc541'], gras: ['#d3f5c0', '#86d98f'] };
  const farben = { zig: ['#ff9a76', '#ffc9ae', '#fff4dc'], bier: ['#ffc541', '#ffc541', '#fff4dc'], gras: ['#86d98f', '#86d98f', '#fff'] };
  const DUNKEL = { zig: ['#b2412a', '#7a2a1c', '#fff'], bier: ['#a35a0c', '#a35a0c', '#fffaf0'], gras: ['#22663a', '#22663a', '#fff'] };
  const WAND = ['#37307c', '#2f3a8a', '#4a3486', '#3b3f95', '#2b2f78'], DACH = ['#e0685f', '#b8518a', '#8a5cc4', '#d98256', '#5f6fd0'];
  let nr = 0;
  const FREMD = { mira: { fell: '#ffcf9a', schatten: '#f0a968', fleck: '#e08a4c' }, jonas: { fell: '#8e9be0', schatten: '#6a77c4', fleck: '#4f5aa8' }, tarik: { fell: '#f6b3bd', schatten: '#dd8a9b', fleck: '#c96a82' } };

  /** Dach über einer Wand von x bis x + b, Unterkante y. Gibt auch die Höhe des Firsts zurück */
  function dach(art, x, b, y, f, h = 56) {
    const u = 9;
    if (art === 0) return `<path d="M${x - u} ${y}Q${x - u - 2} ${y - 6} ${x - u + 4} ${y - 11}L${x + b / 2 - 7} ${y - h}Q${x + b / 2} ${y - h - 7} ${x + b / 2 + 7} ${y - h}L${x + b + u - 4} ${y - 11}Q${x + b + u + 2} ${y - 6} ${x + b + u} ${y}Z" fill="${f}"/>`;
    if (art === 1) return `<path d="M${x - u} ${y}C${x - 2} ${y - h * .9} ${x + b * .2} ${y - h} ${x + b * .3} ${y - h}H${x + b * .7}C${x + b * .8} ${y - h} ${x + b + 2} ${y - h * .9} ${x + b + u} ${y}Z" fill="${f}"/>`;
    if (art === 2) return `<path d="M${x - u} ${y}V${y - 8}Q${x - u} ${y - 14} ${x} ${y - 14}C${x + b * .1} ${y - h * 1.15} ${x + b * .9} ${y - h * 1.15} ${x + b} ${y - 14}Q${x + b + u} ${y - 14} ${x + b + u} ${y - 8}V${y}Z" fill="${f}"/>`;
    return `<path d="M${x - 4} ${y}V${y - h * .36}H${x + b * .2}V${y - h * .7}H${x + b * .38}V${y - h}H${x + b * .62}V${y - h * .7}H${x + b * .8}V${y - h * .36}H${x + b + 4}V${y}Z" fill="${f}" stroke="${f}" stroke-width="8" stroke-linejoin="round"/>`;
  }
  /** Ein Fenster b × h. w: 0 = Licht an, > 0 = Vorhang zu und es glimmt, null = Läden zu */
  function fenster(a, w, b, h, o = {}) {
    const i = 'fa' + ++nr, r = Math.min(b, h) * .32, rahmen = o.rahmen || '#1c1a52', bogen = `M0 ${h - 4}V${r * 1.3}Q0 0 ${b / 2} 0Q${b} 0 ${b} ${r * 1.3}V${h - 4}Q${b} ${h} ${b - 4} ${h}H4Q0 ${h} 0 ${h - 4}Z`, [hell, tief] = LICHT[a];
    const z = o.zeichen ? (f, gr = .62) => { const g = b * gr > h * .6 ? h * .6 : b * gr; return `<svg x="${(b - g) / 2}" y="${h * .97 - g}" width="${g}" height="${g}" viewBox="0 0 48 48">${E.zeichen(a, f)}</svg>`; } : () => '';
    const grund = `<defs><clipPath id="${i}"><path d="${bogen}"/></clipPath><linearGradient id="${i}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hell}"/><stop offset="1" stop-color="${tief}"/></linearGradient></defs>`;
    const sprosse = `<path d="M${b / 2} 0V${h}M0 ${h * .4}H${b}" stroke="#fff" stroke-opacity=".5" stroke-width="${Math.max(1.6, b * .035)}"/>`;
    const innen = w === 0 ? `<rect width="${b}" height="${h}" fill="url(#${i}l)"/>${sprosse}${z(DUNKEL[a])}`
      : w > 0 ? `<rect width="${b}" height="${h}" fill="#8d4f86"/><path d="M0 0H${b * .5}C${b * .46} ${h * .5} ${b * .3} ${h * .7} ${b * .16} ${h}H0ZM${b} 0H${b * .5}C${b * .54} ${h * .5} ${b * .7} ${h * .7} ${b * .84} ${h}H${b}Z" fill="#6a3f86"/>${z(['#ffb48f', '#ffd9b8', '#fff1d6'])}`
      : `<rect width="${b}" height="${h}" fill="#5a52b4"/><path d="M${b / 2} 0V${h}" stroke="${rahmen}" stroke-width="${Math.max(1.4, b * .03)}"/>${o.zeichen ? `<path d="${[.24, .37, .5, .63, .76, .89].map((k) => `M${b * .1} ${h * k}H${b * .42}M${b * .58} ${h * k}H${b * .9}`).join('')}" stroke="#7a72d6" stroke-width="5" stroke-linecap="round"/>` : ''}`;
    return `${grund}<path d="${bogen}" fill="none" stroke="${rahmen}" stroke-width="${Math.max(3, b * .1)}" stroke-linejoin="round"/><g clip-path="url(#${i})">${innen}</g>`;
  }
  const schein = (x, y, r, a) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${LICHT[a][1]}" opacity=".16"/><circle cx="${x}" cy="${y}" r="${r * .72}" fill="${LICHT[a][1]}" opacity=".14"/>`;

  /** Himmel, Mond und ferne Stadt. Für jeden freien Tag seit dem Start brennt dort ein Licht */
  function himmel(app, o = {}) {
    const W = app.wirt.clientWidth, H = app.wirt.clientHeight, w = E.wurf(4), u = H - (o.unten ?? 300), i = 'h' + ++nr;
    const sterne = Array.from({ length: Math.round(W / 26) }, () => `<circle cx="${(w() * W).toFixed(0)}" cy="${(w() * u * .62).toFixed(0)}" r="${(1 + w() * 1.6).toFixed(1)}" fill="#fff" opacity="${(.35 + w() * .5).toFixed(2)}"/>`).join('');
    const plaetze = [], turm = (x, b, h, f) => { for (let y = u - h + 22; y < u - (o.frei ?? 90); y += 19) for (let k = x + 9; k < x + b - 10; k += 15) plaetze.push([k, y]); return `<path d="M${x} ${H}V${u - h + 10}${w() < .5 ? `L${x + b / 2} ${u - h - 16}L${x + b} ${u - h + 10}` : `Q${x} ${u - h} ${x + 10} ${u - h}H${x + b - 10}Q${x + b} ${u - h} ${x + b} ${u - h + 10}`}V${H}Z" fill="${f}" stroke="${f}" stroke-width="6" stroke-linejoin="round"/>`; };
    let hinten = '', vorn = '';
    for (let x = -20; x < W + 20; x += 52) { const m = Math.abs(x + 26 - W / 2) / Math.min(W / 2, 420); hinten += turm(x, 46, 130 + Math.min(1, m) * 120 + w() * 50, '#3d3685'); }
    for (let x = -34; x < W + 20; x += 66) vorn += turm(x, 62, 90 + w() * 84, '#322d74');
    const lichter = []; for (const a of app.arten) for (const d in app.meine[a]) if (app.meine[a][d] === 0) lichter.push(a);
    const z = E.wurf(9); const misch = plaetze.map((p) => [z(), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    const an = lichter.slice(0, misch.length).map((a, n) => `<rect x="${misch[n][0]}" y="${misch[n][1]}" width="7" height="10" rx="2.5" fill="${LICHT[a][1]}"/>`).join('');
    return `<svg class="grund" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16164a"/><stop offset=".45" stop-color="#3a2f80"/><stop offset=".72" stop-color="#8a4f98"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${i})"/>${sterne}
      ${o.mond ? `<circle cx="${o.mond[0]}" cy="${o.mond[1]}" r="${o.mond[2] * 1.24}" fill="#ffd76a" opacity=".13"/><circle cx="${o.mond[0]}" cy="${o.mond[1]}" r="${o.mond[2]}" fill="#ffdf8a"/><g fill="#f7c968"><circle cx="${o.mond[0] - o.mond[2] * .55}" cy="${o.mond[1] - o.mond[2] * .3}" r="${o.mond[2] * .15}"/><circle cx="${o.mond[0] + o.mond[2] * .62}" cy="${o.mond[1] + o.mond[2] * .2}" r="${o.mond[2] * .11}"/><circle cx="${o.mond[0] + o.mond[2] * .4}" cy="${o.mond[1] - o.mond[2] * .62}" r="${o.mond[2] * .08}"/></g>` : ''}${hinten}${vorn}${an}</svg>`;
  }

  function altesHaus(app, d, n) {
    const B = 138, b = 118, wh = 282 + (n * 37) % 64, dh = 52, h = wh + dh + 16, art = n % 4, x = (B - b) / 2, k = app.arten.length, fb = k === 1 ? 58 : 29, fh = k === 1 ? 72 : 42, lu = k === 1 ? 0 : 7, x0 = B / 2 - (k * fb + (k - 1) * lu) / 2, fy = h - 226;
    const f = app.arten.map((a, j) => { const w = app.wert(a, d), fx = x0 + j * (fb + lu); return `${w === 0 ? schein(fx + fb / 2, fy + fh / 2, fb * .95, a) : ''}<g transform="translate(${fx} ${fy})">${fenster(a, w, fb, fh)}</g>`; }).join('');
    return app.tagKnopf(d, `<svg width="${B}" height="${h}" viewBox="0 0 ${B} ${h}" aria-hidden="true"><rect x="${x + b * .68}" y="6" width="17" height="46" rx="4" fill="${DACH[(n + 1) % 5]}"/><rect x="${x}" y="${dh}" width="${b}" height="${wh + 20}" fill="${WAND[n % 5]}"/>${dach(art, x, b, dh + 14, DACH[n % 5], dh)}${f}</svg><span class="schild">${E.wtag(d)} ${E.zahlTag(d)}</span>`, 'haus', `width:${B}px;height:${h}px`);
  }
  function heuteHaus(app) {
    const breit = app.breit, k = app.arten.length, b = Math.min(breit ? 380 : 306, app.wirt.clientWidth - 112), B = b + 20, wh = 330, dh = 96, h = wh + dh, x = 10;
    const lu = 12, fb = k === 1 ? b * .68 : (b - 36 - lu * (k - 1)) / k, fh = k === 1 ? 126 : 112;
    const knoepfe = app.arten.map((a) => { const w = app.wert(a), [g, kl] = app.worte(a); return `<button class="fenster ${w == null ? 'offen' : w ? '' : 'an'} ${app.neu === a ? 'neu' : ''}" style="width:${fb}px" data-k="h-${a}" data-tu="auf|${a}" aria-label="${app.sage(a)}"><svg width="${fb}" height="${fh}" viewBox="0 0 ${fb} ${fh}" aria-hidden="true">${w === 0 ? schein(fb / 2, fh / 2, fb * .86, a) : ''}${fenster(a, w, fb, fh, { zeichen: 1 })}</svg><span class="brett"></span><b>${g}</b><small>${kl}</small></button>`; }).join('');
    const H = app.kater(), kg = Math.min(196, app.wirt.clientHeight - h - 58);
    return `<div class="haus gross" style="width:${B}px;height:${h}px"><svg width="${B}" height="${h}" viewBox="0 0 ${B} ${h}" aria-hidden="true"><rect x="${x + b * .8}" y="6" width="30" height="74" rx="6" fill="#b8518a"/><rect x="${x + b * .8 - 5}" y="0" width="40" height="14" rx="6" fill="#d76ba4"/>
      <rect x="${x}" y="${dh - 12}" width="${b}" height="${wh + 20}" fill="#423a96"/><path d="M0 ${dh}Q-2 ${dh - 8} 5 ${dh - 14}L${b * .17} 26Q${b * .19} 18 ${b * .24} 18H${b * .8}Q${b * .84} 18 ${b * .87} 26L${B - 5} ${dh - 14}Q${B + 2} ${dh - 8} ${B} ${dh}Z" fill="#e0685f"/><path d="M${b * .24} 18H${b * .8}Q${b * .84} 18 ${b * .87} 26L${b * .875} 30H${b * .165}L${b * .17} 26Q${b * .19} 18 ${b * .24} 18Z" fill="#f48a78"/></svg>
      <button class="kater" data-k="kater" data-tu="kater" aria-label="Der Kater: ${E.HALTUNGEN[H]}" style="width:${kg * .86}px;height:${kg}px;left:${B / 2 - kg * .5}px;bottom:${h - 27}px"><svg viewBox="0 0 200 232" width="${kg * .862}" height="${kg}" overflow="visible">${E.katerA(H)}</svg></button>
      <div class="reihe" style="gap:${lu}px">${knoepfe}</div></div>`;
  }

  const symbol = (k) => `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="currentColor">${{
    start: '<path d="M3.5 15.500L14.3 5.700a2.5 2.5 0 0 1 3.4 0L28.5 15.500A1.7 1.7 0 0 1 27 18V26a2.5 2.5 0 0 1-2.5 2.500H19V22a3 3 0 0 0-6 0v6.500H7.500A2.5 2.5 0 0 1 5 26V18a1.7 1.7 0 0 1-1.5-2.500Z"/>',
    kalender: '<path d="M4 14L9.5 8.500L15 14V28H4Z"/><path d="M17 9L22.5 3.500L28 9V28H17Z"/><path d="M8 18h3v5H8ZM21 13h3v5h-3ZM21 21h3v4h-3Z" fill="var(--loch)"/>',
    vergleich: '<path d="M3 20h7v9H3ZM12.5 11h7v18h-7ZM22 15h7v14h-7Z"/><path d="M12.5 9V3l2.5 2h2l2.5-2v6Z"/>',
    mehr: '<path d="M5 15C4 9 4.5 4 6 3c2-.8 5 2 7 4h6c2-2 5-4.8 7-4c1.5 1 2 6 1 12c1 9-4 14-11 14S4 24 5 15Z"/><circle cx="11.5" cy="17" r="2" fill="var(--loch)"/><circle cx="20.5" cy="17" r="2" fill="var(--loch)"/>' }[k]}</svg>`;

  E.richtungen.a = {
    name: 'Über den Dächern', farben, farbenWahl: DUNKEL, symbol,
    start(app) {
      const W = app.wirt.clientWidth, H = app.wirt.clientHeight, n = app.breit ? 24 : 21, tage = Array.from({ length: n }, (_, i) => E.tag(E.HEUTE, i - n));
      const rest = (W - (Math.min(app.breit ? 380 : 306, W - 112) + 20)) / 2, morgen = Math.ceil(rest / 138);
      return `${himmel(app, { mond: [W / 2 - 4, H - 510, app.breit ? 128 : 112], unten: 330, frei: 60 })}<div class="strasse" data-rolle="strasse" data-ende="1" tabindex="-1"><div class="zeile">${tage.map((d, i) => altesHaus(app, d, i + 3)).join('')}${heuteHaus(app)}<div class="morgen" style="width:${rest}px" aria-hidden="true"><div>${Array.from({ length: morgen }, (_, i) => `<svg width="138" height="${300 + i * 30 % 50}" viewBox="0 0 138 ${300 + i * 30 % 50}"><rect x="10" y="52" width="118" height="400" fill="#2a2768"/>${dach((i + 1) % 4, 10, 118, 66, '#373180', 52)}</svg>`).join('')}</div></div></div></div>`;
    },
    kalender(app) {
      const W = app.wirt.clientWidth, H = app.wirt.clientHeight, t = E.kalender(app.monat), g = app.gezeigt(), zeilen = Math.ceil(t.length / 7), zh = Math.min(108, (H - 98 - 76 - 116) / zeilen), zb = Math.min(app.breit ? 84 : 60, (W - 20) / 7), hh = zh - 22;
      const haus = (d, n) => { const b = zb - 7, zu = d > E.HEUTE, wy = hh * .36, k = g.length, fb = k === 1 ? 26 : (b - 12 - (k - 1) * 3) / k, fh = k === 1 ? 32 : Math.min(26, hh * .4), x0 = (zb - k * fb - (k - 1) * 3) / 2, fy = wy + (hh - wy - fh) / 2 + 1;
        return app.tagKnopf(d, `<svg width="${zb}" height="${hh}" viewBox="0 0 ${zb} ${hh}" aria-hidden="true"><rect x="3.5" y="${wy - 4}" width="${b}" height="${hh - wy + 4}" fill="${zu ? '#2c286c' : WAND[n * 3 % 5]}"/>${dach(n * 5 % 4, 5, b - 3, wy + 2, zu ? '#38327e' : DACH[n * 3 % 5], hh * .3).replace(/stroke-width="8"/, 'stroke-width="3"')}${zu ? '' : g.map((a, j) => { const w = app.wert(a, d); return `<g transform="translate(${x0 + j * (fb + 3)} ${fy})">${fenster(a, w, fb, fh)}${k === 1 && w > 0 ? `<text x="${fb / 2}" y="${fh - 8}" text-anchor="middle" class="fz">${w}</text>` : ''}</g>`; }).join('')}</svg><span>${E.zahlTag(d)}</span>`, '', `width:${zb}px;height:${zh}px`); };
      let s = ''; for (let z = 0; z < zeilen; z++) s += `<div class="gasse g${z % 3}">${Array.from({ length: 7 }, (_, i) => { const d = t[z * 7 + i]; return d ? haus(d, z * 7 + i) : `<i style="width:${zb}px"></i>`; }).join('')}</div>`;
      return `${himmel(app, { unten: H - 250, mond: [W * .84, 64, 34], frei: 20 })}<div class="inhalt"><div class="gassen">${s}</div><div class="unten">${app.filterHtml()}${app.monatHtml()}</div></div>`;
    },
    vergleich(app) {
      const H = app.wirt.clientHeight, W = app.wirt.clientWidth, st = app.stand(), b = Math.min(app.breit ? 130 : 78, (W - 92) / 4), sp = app.breit ? 5 : 3, kh = b * 1.06, max = H - 98 - 118 - 62 - kh - 82;
      const stufe = Math.min(36, (max - 50) / Math.ceil(app.spanne / sp));
      const turm = (p, n) => { const h = 46 + Math.ceil(p.n / sp) * stufe, f = Array.from({ length: p.n }, (_, i) => i), rx = (b - sp * 21 + 7) / 2;
        return `<li><svg class="sitz" viewBox="0 0 200 232" width="${b * .92}" height="${kh}" overflow="visible" aria-hidden="true">${E.katerA(p.id === 'du' ? app.kater() : p.n * 2 > p.max ? 'fit' : 'schlaf', { fell: FREMD[p.id] })}</svg><svg width="${b + 12}" height="${h + 16}" viewBox="-6 -16 ${b + 12} ${h + 16}" aria-hidden="true"><rect width="${b}" height="${h}" fill="${WAND[n]}"/><rect x="-6" y="-12" width="${b + 12}" height="18" rx="7" fill="${DACH[n]}"/>${f.map((q) => `<rect x="${rx + q % sp * 21}" y="${h - 30 - Math.floor(q / sp) * stufe}" width="14" height="${Math.min(20, stufe - 8)}" rx="4" fill="${LICHT[p.art][1]}"/>`).join('')}</svg><b>${p.n}</b><span>${p.name}</span></li>`; };
      return `${himmel(app, { unten: 260, mond: [W * .5, 110, 46], frei: 40 })}<div class="inhalt"><ul class="tuerme" aria-label="Freie Tage in ${app.spanne} Tagen">${st.map(turm).join('')}</ul><div class="unten">${app.filterHtml(1)}${app.spanneHtml()}</div></div>`;
    },
    mehr(app) {
      const W = app.wirt.clientWidth, H = app.wirt.clientHeight, B = Math.min(W, 560), glas = (x, y, f) => `<g transform="translate(${x} ${y})"><rect x="0" y="8" width="30" height="40" rx="9" fill="#fff" opacity=".22"/><path d="M3 26H27V39A6 6 0 0 1 21 45H9A6 6 0 0 1 3 39Z" fill="${f}"/><rect x="3" y="0" width="24" height="11" rx="4" fill="#f48a78"/></g>`;
      return `<svg class="grund" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="#2a2468"/><path d="M${W / 2} -70L${W + 90} ${H * .56}V${H}H-90V${H * .56}Z" fill="#473b94"/><path d="M${W / 2} -70L${W + 90} ${H * .56}M${W / 2} -70L-90 ${H * .56}" stroke="#6a57b8" stroke-width="22"/><path d="M${W / 2 - 150} 128H${W / 2 + 150}" stroke="#6a57b8" stroke-width="18" stroke-linecap="round"/><circle cx="${W / 2}" cy="226" r="72" fill="#6a57b8"/><circle cx="${W / 2}" cy="226" r="60" fill="#1b1a55"/><circle cx="${W / 2 + 14}" cy="216" r="34" fill="#ffdf8a"/><path d="M${W / 2} 166V286M${W / 2 - 60} 226H${W / 2 + 60}" stroke="#6a57b8" stroke-width="8"/><path d="M0 ${H - 300}H${W}V${H}H0Z" fill="#372d7c"/></svg>
      <div class="inhalt mitte"><div class="dachboden" style="width:${B}px">
        <button class="ding" data-k="fach-sorten" data-tu="fach|sorten"><svg viewBox="0 0 130 120" width="116" height="107" aria-hidden="true">${glas(8, 46, '#86d98f')}${glas(49, 46, '#ffc541')}${glas(90, 46, '#86d98f')}<rect y="94" width="130" height="14" rx="7" fill="#8a74dc"/></svg><span>Sorten</span></button>
        <svg class="sitz" viewBox="0 0 220 232" width="124" height="131" overflow="visible" aria-hidden="true">${E.katerA('fit')}</svg>
        <button class="ding" data-k="fach-karte" data-tu="fach|karte"><svg viewBox="0 0 130 120" width="116" height="107" aria-hidden="true"><path d="M64 70L40 116M64 70L90 116M64 70V116" stroke="#8a74dc" stroke-width="8" stroke-linecap="round"/><g transform="rotate(-28 64 62)"><rect x="18" y="46" width="62" height="30" rx="10" fill="#f48a78"/><rect x="74" y="40" width="40" height="42" rx="11" fill="#ffc541"/><rect x="6" y="52" width="18" height="18" rx="6" fill="#ffdf8a"/></g></svg><span>Karte</span></button></div>${app.artenHtml()}</div>`;
    },
    sorte: (i) => `<svg viewBox="0 0 30 48" width="30" height="48" aria-hidden="true"><rect y="8" width="30" height="40" rx="9" fill="#fff" opacity=".22"/><path d="M3 ${20 + i * 3}H27V39A6 6 0 0 1 21 45H9A6 6 0 0 1 3 39Z" fill="${i % 2 ? '#ffc541' : '#86d98f'}"/><rect x="3" width="24" height="11" rx="4" fill="#f48a78"/></svg>`,
    gross(app, a, d) { const w = app.wert(a, d); return `<svg viewBox="-16 -16 172 192" width="172" height="192" aria-hidden="true">${w === 0 ? schein(70, 80, 100, a) : ''}${fenster(a, w, 140, 160, { zeichen: 1 })}</svg><b>${w == null ? '?' : w}</b>`; },
  };
})();
