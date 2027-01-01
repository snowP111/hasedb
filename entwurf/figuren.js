// Drei eigene Kater. Jede Funktion gibt den Inhalt eines <svg> zurück. Haltungen: fit, muede, schlaf, feiert, fragt
(() => {
  let nr = 0;
  const HALTUNGEN = { fit: 'Fit', muede: 'Müde', schlaf: 'Schlafend', feiert: 'Feiernd', fragt: 'Fragend' };

  /* ---------- A: Kater vom Dach. Ein Guss wie eine Glocke, ein Knickohr, ein dunkler Fleck, der Schwanz sagt, was los ist ---------- */
  const FA = { fell: '#e4def0', schatten: '#c5bce0', fleck: '#998bd0', dunkel: '#1a1845', rosa: '#f0909a' };
  const augeA = (x, y, art, f = FA.dunkel) => art === 'auf' ? `<g class="auge"><ellipse cx="${x}" cy="${y}" rx="7.5" ry="10" fill="${f}"/><circle cx="${x + 2.4}" cy="${y - 4}" r="2.7" fill="#fff"/></g>`
    : art === 'froh' ? `<path d="M${x - 9} ${y + 3}Q${x} ${y - 9} ${x + 9} ${y + 3}" fill="none" stroke="${f}" stroke-width="4.6" stroke-linecap="round"/>`
    : `<path d="M${x - 9} ${y - 1}Q${x} ${y + 8} ${x + 9} ${y - 1}" fill="none" stroke="${f}" stroke-width="4.6" stroke-linecap="round"/>`;
  const schwanzA = (d, F) => `<path class="schwanz" d="${d}" fill="none" stroke="${F.fell}" stroke-width="19" stroke-linecap="round"/><path class="schwanz" d="${d}" pathLength="100" fill="none" stroke="${F.fleck}" stroke-width="19" stroke-dasharray="0 52 7 11 7 11 12.1 99"/>`;
  const gesichtA = (mund, blick = 0) => `<path d="M${93 + blick} 92.5q7-4 14 0q1.5 1.5-.4 3.4l-4.6 4.2q-2 1.7-4 0l-4.6-4.2q-1.9-1.9-.4-3.4Z" fill="${FA.rosa}"/>
    ${mund === 'gaehn' ? `<ellipse cx="100" cy="114" rx="11" ry="12.5" fill="#7c3b62"/><path d="M91 119q9-7 18 0q-2.5 7.5-9 7.500t-9-7.500Z" fill="${FA.rosa}"/>`
      : mund === 'lacht' ? `<path d="M${87 + blick} 103q13 5 26 0q-2 15-13 15t-13-15Z" fill="#7c3b62"/><path d="M${93 + blick} 113.5q7-4.5 14 0q-3 4.5-7 4.5t-7-4.5Z" fill="${FA.rosa}"/>`
      : `<path d="M${89 + blick} 103q5.5 6 11 .5q5.5 5.5 11-.5" fill="none" stroke="${FA.dunkel}" stroke-width="3.2" stroke-linecap="round"/>`}`;
  function katerA(h = 'fit', o = {}) {
    const i = 'a' + ++nr, F = { ...FA, ...o.fell };
    const fell = `<linearGradient id="${i}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${F.fell}"/><stop offset="1" stop-color="${F.schatten}"/></linearGradient>`;
    const ohrL = `<path d="M50 66C43 44 42 20 50 11C58 5 80 24 92 38Z" fill="${F.fleck}"/><path d="M57 46C53 35 52 25 56 21C61 20 71 29 76 36Z" fill="${F.rosa}" opacity=".85"/>`;
    const ohrR = `<path d="M108 38C117 27 130 14 139 16C148 20 153 42 149 66Z" fill="url(#${i}f)"/><path d="M118 27C128 15 141 12 149 20C158 29 159 42 153 48C142 46 127 39 118 27Z" fill="${F.schatten}"/>`;
    if (h === 'schlaf') {
      return `<defs>${fell}<clipPath id="${i}k"><path d="M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z"/></clipPath></defs>
      <path d="M58 214C40 150 86 112 132 114C178 116 200 158 192 196C189 210 180 218 164 218H74Z" fill="url(#${i}f)"/>
      <path d="M20 150C12 132 12 112 20 106C28 103 42 116 50 128Z" fill="${F.fleck}"/><path d="M74 128C82 116 96 106 103 111C109 117 110 138 104 152Z" fill="url(#${i}f)"/><path d="M84 117C93 106 104 103 111 110C118 118 118 128 113 133C103 131 91 127 84 117Z" fill="${F.schatten}"/>
      <path d="M14 176C8 146 30 128 62 128C92 128 112 142 112 172C112 198 92 210 62 210C34 210 18 198 14 176Z" fill="${F.fell}"/>
      <g clip-path="url(#${i}k)"><ellipse cx="34" cy="150" rx="30" ry="34" fill="${F.fleck}"/></g>
      ${augeA(40, 166, 'zu')}${augeA(82, 166, 'zu')}<path d="M55 178q6-3.5 12 0q1 1.5-.4 3l-3.8 3.400q-1.8 1.4-3.6 0l-3.8-3.400q-1.4-1.5-.4-3Z" fill="${F.rosa}"/><path d="M52 188q4.5 5 9 .5q4.5 4.5 9-.5" fill="none" stroke="${F.dunkel}" stroke-width="2.8" stroke-linecap="round"/>
      ${schwanzA('M188 190C192 222 150 226 118 222C96 220 80 224 66 220', F)}`;
    }
    const muede = h === 'muede', feiert = h === 'feiert';
    const leib = muede
      ? 'M46 84C46 50 70 36 100 36C130 36 154 50 154 84C154 106 148 112 156 134C166 160 190 186 186 212C184 226 172 232 154 232H46C28 232 16 226 14 212C10 186 34 160 44 134C52 112 46 106 46 84Z'
      : 'M46 82C46 48 70 34 100 34C130 34 154 48 154 82C154 104 146 110 149 132C153 162 170 188 168 212C167 226 156 232 141 232H59C44 232 33 226 32 212C30 188 47 162 51 132C54 110 46 104 46 82Z';
    const schwanz = { fit: 'M140 220C184 228 196 206 192 166C188 130 190 96 194 72C198 54 216 56 214 74', muede: 'M150 220C186 224 198 234 198 258C198 282 206 292 222 284', feiert: 'M140 218C182 224 176 190 196 178C218 166 190 148 208 134C226 120 206 104 220 90', fragt: 'M140 220C176 228 190 214 190 190C190 164 220 158 220 128C220 98 174 96 170 124' }[h];
    const arm = (d) => `<path d="${d}" fill="none" stroke="${F.fell}" stroke-width="25" stroke-linecap="round"/>`;
    return `<defs>${fell}<clipPath id="${i}k"><path d="${leib}"/></clipPath></defs>
      <g class="wedel">${schwanzA(schwanz, F)}</g>
      ${feiert ? arm('M62 146C36 132 22 110 20 84') + arm('M138 146C160 130 172 108 174 82') : ''}
      <g ${muede ? 'transform="translate(0 6)"' : ''}>${ohrL}${ohrR}</g>
      <path d="${leib}" fill="url(#${i}f)"/>
      <g clip-path="url(#${i}k)"><ellipse cx="68" cy="${muede ? 68 : 64}" rx="35" ry="40" fill="${F.fleck}"/><ellipse cx="100" cy="206" rx="36" ry="56" fill="#fff" opacity=".5"/></g>
      <g ${muede ? 'transform="translate(0 7)"' : ''}>
        ${augeA(77, 80, { fit: 'auf', muede: 'zu', feiert: 'froh', fragt: 'auf' }[h])}${augeA(123, 80, { fit: 'auf', muede: 'zu', feiert: 'froh', fragt: 'auf' }[h])}
        ${gesichtA({ muede: 'gaehn', feiert: 'lacht' }[h] || 'ruhig')}
      </g>
      ${feiert ? '' : h === 'fragt' ? `<ellipse cx="78" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/>${''}<path d="M134 176C150 168 158 150 156 130" fill="none" stroke="${F.schatten}" stroke-width="30" stroke-linecap="round"/><path d="M134 174C150 166 158 148 156 128" fill="none" stroke="#f3eff9" stroke-width="25" stroke-linecap="round"/>`
        : `<ellipse cx="78" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/><ellipse cx="122" cy="225" rx="20" ry="12" fill="#fff" opacity=".95"/>`}`;
  }
  const iconA = () => { const i = 'ia' + ++nr; return `<svg viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1c55"/><stop offset="1" stop-color="#5b3f93"/></linearGradient></defs><rect width="180" height="180" fill="url(#${i})"/><circle cx="92" cy="80" r="68" fill="#ffd76a"/><svg x="0" y="18" width="180" height="170" viewBox="22 2 156 147">${katerA('fit').replace(/<g class="wedel">[\s\S]*?<\/g>/, '')}</svg></svg>`; };

  /* ---------- B: Langschläfer. Breiter Kopf wie ein Kissen, Wangenfell, Bettfrisur. Die Schlafmaske sagt, was los ist ---------- */
  const FB = { fell: '#4d4674', hell: '#6a6196', maul: '#b9afd8', innen: '#f29aa4', auge: '#fffaf0', pupille: '#231f3d', maske: '#ff9fb0', maskeRand: '#fff3e6', band: '#f47f95', maskeHell: '#c9405c' };
  const maskeB = (x, y, dreh, zu) => `<g transform="translate(${x} ${y}) rotate(${dreh})"><path d="M-86 10Q-70 -8 -50 -6V6Q-68 6 -84 20ZM86 10Q70 -8 50 -6V6Q68 6 84 20Z" fill="${FB.band}"/><path d="M-64 2C-66 -24 -42 -31 0 -28C42 -31 66 -24 64 2C62 28 34 34 15 20C7 14 -7 14 -15 20C-34 34 -62 28 -64 2Z" fill="${FB.maskeRand}"/><path d="M-57 1C-58 -18 -40 -24 0 -21.500C40 -24 58 -18 57 1C55 20 34 26 18 13C8 6 -8 6 -18 13C-34 26 -55 20 -57 1Z" fill="${FB.maske}"/><path d="M-46 -3Q-32 9 -18 -3M18 -3Q32 9 46 -3" fill="none" stroke="${FB.maskeHell}" stroke-width="4.6" stroke-linecap="round"/>${zu ? `<path d="M-43 5l-4 5M-32 8v6M-21 5l4 5M43 5l4 5M32 8v6M21 5l-4 5" stroke="${FB.maskeHell}" stroke-width="3.2" stroke-linecap="round"/>` : ''}</g>`;
  const augeB = (x, y, art) => art === 'auf' ? `<g class="auge"><ellipse cx="${x}" cy="${y}" rx="16" ry="17.5" fill="${FB.auge}"/><ellipse cx="${x}" cy="${y + 1}" rx="8.5" ry="10.5" fill="${FB.pupille}"/><circle cx="${x + 3}" cy="${y - 4}" r="3.2" fill="#fff"/></g>`
    : art === 'hoch' ? `<g class="auge"><ellipse cx="${x}" cy="${y}" rx="16" ry="17.5" fill="${FB.auge}"/><ellipse cx="${x + 3}" cy="${y - 4}" rx="8.5" ry="10" fill="${FB.pupille}"/><circle cx="${x + 6}" cy="${y - 8}" r="3.2" fill="#fff"/></g>`
    : art === 'halb' ? `<path d="M${x - 15} ${y}Q${x} ${y + 13} ${x + 15} ${y}" fill="none" stroke="${FB.auge}" stroke-width="6" stroke-linecap="round"/>`
    : `<path d="M${x - 14} ${y + 5}Q${x} ${y - 14} ${x + 14} ${y + 5}" fill="none" stroke="${FB.auge}" stroke-width="6" stroke-linecap="round"/>`;
  function kopfB(h, F = FB) {
    const maul = { fit: '<path d="M108 119q12 12 24 0" fill="none" stroke="#231f3d" stroke-width="4" stroke-linecap="round"/>', fragt: '<path d="M112 121q8 5 16 0" fill="none" stroke="#231f3d" stroke-width="4" stroke-linecap="round"/>', muede: '<path d="M120 113C132 113 137 119 137 127C137 136 130 141 120 141C110 141 103 136 103 127C103 119 108 113 120 113Z" fill="#231f3d"/><path d="M108 133q12-8 24 0q-4 7-12 7t-12-7Z" fill="#f29aa4"/>', schlaf: '<ellipse cx="120" cy="123" rx="6" ry="5" fill="#231f3d"/>', feiert: '<path d="M102 116q18 6 36 0q-2 22-18 22t-18-22Z" fill="#231f3d"/><path d="M109 131q11-7 22 0q-4 7-11 7t-11-7Z" fill="#f29aa4"/>' }[h];
    const haar = h === 'muede' || h === 'schlaf' ? '<path d="M96 36C84 22 86 8 92 4C98 12 104 16 108 22C108 10 114 0 122 -4C124 8 128 14 128 22C136 12 146 10 152 12C150 24 146 34 138 40Z"/>' : '<path d="M98 36C98 22 108 10 124 6C122 14 124 18 128 20C134 16 140 16 146 18C140 24 142 34 136 40Z"/>';
    return `<g fill="${F.fell}"><path d="M44 66C34 40 34 16 44 8C56 4 78 22 92 40Z"/><path d="M196 66C206 40 206 16 196 8C184 4 162 22 148 40Z"/>${haar}
      <path d="M120 30C164 30 204 44 210 76C222 80 230 90 232 98C224 98 220 100 218 102C226 108 230 118 228 126C220 122 214 122 210 124C200 146 164 152 120 152C76 152 40 146 30 124C26 122 20 122 12 126C10 118 14 108 22 102C20 100 16 98 8 98C10 90 18 80 30 76C36 44 76 30 120 30Z"/></g>
      <path d="M52 46C47 33 47 22 51 19C57 18 68 28 74 36Z" fill="${F.innen}"/><path d="M188 46C193 33 193 22 189 19C183 18 172 28 166 36Z" fill="${F.innen}"/>
      <path d="M120 100C138 96 160 104 160 122C160 138 140 144 120 142C100 144 80 138 80 122C80 104 102 96 120 100Z" fill="${F.maul}"/>
      ${h === 'schlaf' ? '' : { fit: augeB(78, 86, 'auf') + augeB(162, 86, 'auf'), fragt: augeB(78, 84, 'hoch') + augeB(162, 84, 'hoch'), muede: augeB(78, 88, 'halb') + augeB(162, 88, 'halb'), feiert: augeB(78, 88, 'froh') + augeB(162, 88, 'froh') }[h]}
      ${maul}<path d="M109 101q11-6 22 0q2.5 2.5-.5 5.500l-7 6q-3.5 2.8-7 0l-7-6q-3-3-.5-5.500Z" fill="${F.innen}"/>
      ${F.ohneMaske ? '' : { fit: maskeB(120, 46, 0), fragt: maskeB(120, 44, -5), muede: maskeB(124, 50, -13), schlaf: maskeB(120, 82, 2, 1), feiert: maskeB(120, 46, 4) }[h]}`;
  }
  /** Ganzer Kater B, 240 breit. Im Bett liegt die Decke davor */
  function katerB(h = 'fit', o = {}) {
    // Im Bett liegt die Decke vor dem Körper, die Pfoten liegen auf der Decke: teil = hinten | vorn
    const vorn = o.teil !== 'hinten', hinten = o.teil !== 'vorn';
    const F = { ...FB, ...o.fell }, pfote = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="25" ry="19" fill="${F.hell}"/><path d="M-8 6v8M7 6v8" stroke="${F.fell}" stroke-width="3.5" stroke-linecap="round"/></g>`;
    const arm = (d) => `<path d="${d}" fill="none" stroke="${F.fell}" stroke-width="32" stroke-linecap="round"/>`;
    const rumpf = `<path d="M64 130C52 168 40 200 42 240H198C200 200 188 168 176 130Z" fill="${F.fell}"/><path d="M120 148C146 148 158 180 158 240H82C82 180 94 148 120 148Z" fill="${F.maul}" opacity=".55"/>`;
    if (!hinten) return h === 'fragt' ? pfote(66, 176, -4) : h === 'muede' ? pfote(64, 178, -4) + pfote(176, 178, 4) : '';
    if (h === 'fit') return `${arm('M70 176C34 160 14 120 14 62')}${arm('M170 176C206 160 226 120 226 62')}<ellipse cx="14" cy="54" rx="19" ry="20" fill="${F.hell}"/><ellipse cx="226" cy="54" rx="19" ry="20" fill="${F.hell}"/>${rumpf}<g transform="translate(0 6)">${kopfB(h, F)}</g>`;
    if (h === 'feiert') return `${arm('M72 176C40 158 22 128 8 92')}${arm('M168 176C200 158 218 128 232 92')}<ellipse cx="5" cy="84" rx="20" ry="20" fill="${F.hell}"/><ellipse cx="235" cy="84" rx="20" ry="20" fill="${F.hell}"/>
      ${arm('M92 236C84 256 70 268 52 272')}${arm('M148 236C156 256 170 268 188 272')}<ellipse cx="46" cy="272" rx="22" ry="17" fill="${F.hell}"/><ellipse cx="194" cy="272" rx="22" ry="17" fill="${F.hell}"/>
      <ellipse cx="120" cy="196" rx="68" ry="60" fill="${F.fell}"/><ellipse cx="120" cy="206" rx="40" ry="42" fill="${F.maul}" opacity=".55"/><g transform="rotate(-4 120 90)">${kopfB(h, F)}</g>`;
    if (h === 'fragt') return `${rumpf}<g transform="rotate(7 120 110) translate(0 4)">${kopfB(h, F)}</g>${arm('M164 214C196 208 212 190 209 168')}<ellipse cx="208" cy="158" rx="20" ry="20" fill="${F.hell}"/>${vorn ? pfote(66, 176, -4) : ''}`;
    return `<g transform="translate(0 ${h === 'muede' ? 26 : 22})">${kopfB(h, F)}</g>${h === 'muede' && vorn ? pfote(64, 178, -4) + pfote(176, 178, 4) : ''}`;
  }
  const iconB = () => `<svg viewBox="0 0 180 180" aria-hidden="true"><rect width="180" height="180" fill="#ffd877"/><path d="M0 0H180V22Q90 46 0 22Z" fill="#ffe9ae"/><svg x="6" y="24" width="168" height="112" viewBox="0 0 240 160">${kopfB('fit')}</svg><path d="M0 128Q90 112 180 128V180H0Z" fill="#fffaf0"/><path d="M0 142Q90 126 180 142V180H0Z" fill="#4c9a63"/><path d="M60 133.500Q90 129.5 120 133.500V180H60Z" fill="#6f93d6"/></svg>`;

  /* ---------- C: Nase am Glas. Sehr breiter Kopf, winzige Ohren, Augen weit außen, Schnauze und Ballen platt an der Scheibe ---------- */
  const FC = { fell: '#f6a04d', tief: '#e27a35', fleck: '#c95a2c', schnauze: '#fff0d9', innen: '#ffb9a3', dunkel: '#2b1626', nase: '#e0606a' };
  const augeC = (x, y, art, bx = 0, by = 0) => art === 'auf' ? `<g class="auge"><ellipse cx="${x}" cy="${y}" rx="22" ry="25" fill="#fffdf3"/><ellipse cx="${x + bx}" cy="${y + by}" rx="14.5" ry="17.5" fill="${FC.dunkel}"/><circle cx="${x + bx + 5}" cy="${y + by - 7}" r="5" fill="#fff"/><circle cx="${x + bx - 5}" cy="${y + by + 7}" r="2.6" fill="#7fe0d4"/></g>`
    : art === 'froh' ? `<path d="M${x - 19} ${y + 7}Q${x} ${y - 20} ${x + 19} ${y + 7}" fill="none" stroke="${FC.dunkel}" stroke-width="8" stroke-linecap="round"/>`
    : `<path d="M${x - 19} ${y - 2}Q${x} ${y + 15} ${x + 19} ${y - 2}" fill="none" stroke="${FC.dunkel}" stroke-width="8" stroke-linecap="round"/>`;
  const balleC = (x, y, r = 0, F = FC) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="33" ry="31" fill="${F.schnauze}"/><ellipse cy="8" rx="14" ry="11" fill="${F.innen}"/><circle cx="-18" cy="-5" r="6" fill="${F.innen}"/><circle cx="-7" cy="-16" r="6.4" fill="${F.innen}"/><circle cx="7" cy="-16" r="6.4" fill="${F.innen}"/><circle cx="18" cy="-5" r="6" fill="${F.innen}"/></g>`;
  function kopfC(h, F = FC) {
    const i = 'c' + ++nr;
    const mund = { fit: '<path d="M140 146q10 9 20 0q10 9 20 0" fill="none" stroke="#2b1626" stroke-width="5" stroke-linecap="round"/>', fragt: '<ellipse cx="160" cy="150" rx="8" ry="6" fill="#2b1626"/>', muede: '<path d="M160 137C178 137 186 145 186 156C186 169 175 177 160 177C145 177 134 169 134 156C134 145 142 137 160 137Z" fill="#7a2438"/><path d="M142 166q18-12 36 0q-5 10-18 10t-18-10Z" fill="#ff9c94"/>', schlaf: '<path d="M144 147q8 7 16 0q8 7 16 0" fill="none" stroke="#2b1626" stroke-width="4.5" stroke-linecap="round"/>', feiert: '<path d="M128 142q32 9 64 0q-3 35-32 35t-32-35Z" fill="#7a2438"/><path d="M141 165q19-11 38 0q-6 12-19 12t-19-12Z" fill="#ff9c94"/>' }[h];
    return `<defs><radialGradient id="${i}" cx=".5" cy=".3" r=".85"><stop offset=".3" stop-color="${F.fell}"/><stop offset="1" stop-color="${F.tief}"/></radialGradient><clipPath id="${i}k"><path d="M160 24C236 24 306 50 306 116C306 176 240 200 160 200C80 200 14 176 14 116C14 50 84 24 160 24Z"/></clipPath></defs>
      <path d="M50 72C38 40 38 4 49 -3C64 -6 98 16 116 38Z" fill="${F.tief}"/><path d="M270 72C282 40 282 4 271 -3C256 -6 222 16 204 38Z" fill="${F.tief}"/><path d="M60 48C53 30 53 14 57 10C66 10 84 24 94 36Z" fill="${F.innen}"/><path d="M260 48C267 30 267 14 263 10C254 10 236 24 226 36Z" fill="${F.innen}"/>
      <path d="M160 24C236 24 306 50 306 116C306 176 240 200 160 200C80 200 14 176 14 116C14 50 84 24 160 24Z" fill="url(#${i})"/>
      <g clip-path="url(#${i}k)"><path d="M104 18C110 58 138 62 160 84C182 62 210 58 216 18Z" fill="${F.fleck}"/></g>
      <ellipse cx="160" cy="142" rx="86" ry="44" fill="#fff" opacity=".22"/><ellipse cx="160" cy="142" rx="76" ry="${h === 'feiert' ? 42 : h === 'muede' ? 43 : 36}" fill="${F.schnauze}"/>
      <g fill="${F.tief}" opacity=".6"><circle cx="104" cy="140" r="3.6"/><circle cx="113" cy="152" r="3.6"/><circle cx="119" cy="138" r="3.6"/><circle cx="216" cy="140" r="3.6"/><circle cx="207" cy="152" r="3.6"/><circle cx="201" cy="138" r="3.6"/></g>
      ${{ fit: augeC(66, 100, 'auf', 4, -5) + augeC(254, 100, 'auf', -4, -5), fragt: augeC(66, 100, 'auf', 6, 3) + augeC(254, 100, 'auf', 4, 3), muede: augeC(66, 104, 'zu') + augeC(254, 104, 'zu'), schlaf: augeC(66, 104, 'zu') + augeC(254, 104, 'zu'), feiert: augeC(66, 100, 'froh') + augeC(254, 100, 'froh') }[h]}
      <path d="M78 132Q40 122 4 126M78 146Q42 146 10 160M242 132Q280 122 316 126M242 146Q278 146 310 160" fill="none" stroke="${F.schnauze}" stroke-width="4" stroke-linecap="round" opacity=".9"/>
      ${mund}<path d="M137 116C144 108 176 108 183 116C188 124 172 136 160 136C148 136 132 124 137 116Z" fill="${F.nase}"/><ellipse cx="152" cy="117" rx="8" ry="3.4" fill="#fff" opacity=".5"/>`;
  }
  const blase = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eafffb" opacity=".9"/><circle cx="${x - r * .3}" cy="${y - r * .35}" r="${r * .28}" fill="#fff"/>`;
  const frageBlasen = (x, y, s = 1) => `<g class="fragezeichen" transform="translate(${x} ${y}) scale(${s})">${[[-16, -22, 6], [-10, -36, 7.5], [5, -43, 8.5], [19, -34, 8.5], [19, -17, 8], [8, -5, 7.5], [3, 10, 7], [3, 30, 8]].map((b) => blase(...b)).join('')}</g>`;
  /** Ganzer Kater C, 320 breit. Der Rest verschwindet hinter dem Kies */
  function katerC(h = 'fit', o = {}) {
    const F = { ...FC, ...o.fell }, rumpf = `<path d="M70 170C40 210 34 250 36 300H284C286 250 280 210 250 170Z" fill="${F.tief}"/>`;
    const ohneFrage = o.ohneFrage;
    if (h === 'fit') return `${rumpf}${kopfC(h, F)}${balleC(54, 232, -10, F)}${balleC(266, 232, 10, F)}`;
    if (h === 'fragt') return `${rumpf}<g transform="rotate(-9 160 120)">${kopfC(h, F)}</g>${balleC(262, 226, 14, F)}${ohneFrage ? '' : frageBlasen(282, 4, .9)}`;
    if (h === 'feiert') return `<path d="M58 210C20 170 8 120 16 60" fill="none" stroke="${F.tief}" stroke-width="44" stroke-linecap="round"/><path d="M262 210C300 170 312 120 304 60" fill="none" stroke="${F.tief}" stroke-width="44" stroke-linecap="round"/>${rumpf}<g transform="translate(0 28)">${kopfC(h, F)}</g>${balleC(16, 50, -12, F)}${balleC(304, 50, 12, F)}`;
    if (h === 'muede') return `<g transform="translate(0 84)">${kopfC(h, F)}</g>${balleC(70, 284, -4, F)}${balleC(250, 284, 4, F)}`;
    return `<path d="M120 296C110 190 190 120 260 138C322 154 336 230 312 296Z" fill="${F.tief}"/><path d="M230 142C262 150 280 172 284 200" fill="none" stroke="${F.fleck}" stroke-width="18" stroke-linecap="round" opacity=".7"/><g transform="translate(-14 112) rotate(-5 160 110) scale(.92)">${kopfC(h, F)}</g><path d="M306 268C320 300 260 306 214 300" fill="none" stroke="${F.fell}" stroke-width="32" stroke-linecap="round"/><path d="M232 301C226 301 220 300.5 214 300" fill="none" stroke="${F.schnauze}" stroke-width="32" stroke-linecap="round"/>`;
  }
  const iconC = () => { const i = 'ic' + ++nr; return `<svg viewBox="0 0 180 180" aria-hidden="true"><defs><linearGradient id="${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe0d0"/><stop offset="1" stop-color="#0f7480"/></linearGradient></defs><rect width="180" height="180" fill="url(#${i})"/><svg x="4" y="40" width="172" height="162" viewBox="0 0 320 300">${katerC('fit')}</svg><g transform="translate(92 30) scale(1.5)">${E.fisch('gras')}</g></svg>`; };

  /* ---------- Fische für C: jede Art sieht aus wie das, worum es geht. Blick nach rechts, etwa 44 breit ---------- */
  const augeF = (x, y) => `<circle cx="${x}" cy="${y}" r="2.7" fill="#fff"/><circle cx="${x + .7}" cy="${y}" r="1.6" fill="#16202c"/>`;
  E.fisch = (a) => ({
    zig: `<path class="flosse" d="M-19 0C-26 -9 -31 -9 -33 -7C-31 -3 -31 3 -33 7C-31 9 -26 9 -19 0Z" fill="#ef7a3c"/><path d="M-20 0C-20 -6.5 -14 -7.5 -8 -7.500H12C20 -7.5 26 -4 26 0C26 4 20 7.5 12 7.500H-8C-14 7.5 -20 6.5 -20 0Z" fill="#fff8ea"/><path d="M-20 0C-20 -6.5 -14 -7.5 -8 -7.500H-6V7.500H-8C-14 7.5 -20 6.5 -20 0Z" fill="#f39a4a"/><path d="M0 -7.500C2 -12 8 -12 11 -7.500Z" fill="#ffd9b8"/>${augeF(17, -1.5)}`,
    bier: `<path class="flosse" d="M-12 0C-20 -12 -27 -12 -29 -9C-25 -4 -25 4 -29 9C-27 12 -20 12 -12 0Z" fill="#e0912b"/><ellipse rx="17" ry="14.5" cy="1" fill="#f8c044"/><path d="M-14 -7C-16 -14 -9 -17 -5 -14C-3 -19 5 -19 7 -14C12 -16 17 -11 13 -6C6 -9 -7 -9 -14 -7Z" fill="#fffaf0"/><path d="M-5 4C-2 9 3 9 6 4Z" fill="#e0912b"/>${augeF(9, 0)}`,
    gras: `<g class="flosse" fill="#3f9c52"><path d="M-10 0C-18 -4 -26 -14 -26 -17C-20 -17 -12 -9 -10 0Z"/><path d="M-10 0C-20 -4 -30 -2 -33 0C-30 2 -20 4 -10 0Z"/><path d="M-10 0C-18 4 -26 14 -26 17C-20 17 -12 9 -10 0Z"/></g><path d="M-6 -6C-8 -14 -5 -19 -3 -20C0 -16 1 -12 0 -7ZM2 -7C4 -14 8 -17 11 -17C11 -12 10 -9 7 -6Z" fill="#3f9c52"/><path d="M-13 0C-8 -11 10 -12 22 0C10 12 -8 11 -13 0Z" fill="#8fdc7a"/><path d="M-6 1C0 4 6 4 10 1" fill="none" stroke="#3f9c52" stroke-width="2.4" stroke-linecap="round"/>${augeF(13, -2)}`,
  }[a]);

  /* ---------- Zeichen für die drei Arten, 48 × 48. p = [Hauptfarbe, zweite Farbe, helle Farbe] ---------- */
  const blatt = (r, l) => `<path transform="translate(24 33) rotate(${r}) scale(${l})" d="M0 1C-6 -7 -5 -20 0 -29C5 -20 6 -7 0 1Z"/>`;
  E.zeichen = (a, p = ['#1a1845', '#1a1845', '#fff']) => ({
    zig: `<path d="M35 22C31 18 39 15 35 10C33 7.5 34 5 36 4" fill="none" stroke="${p[1]}" stroke-width="3.6" stroke-linecap="round" opacity=".75"/><rect x="4" y="27" width="40" height="11" rx="5.5" fill="${p[2]}"/><path d="M9.5 27H18V38H9.500A5.5 5.5 0 0 1 9.5 27Z" fill="${p[0]}"/><path d="M38 27h.5a5.5 5.5 0 0 1 0 11H38Z" fill="${p[1]}"/>`,
    bier: `<path d="M33 21h4.500a5.5 5.5 0 0 1 5.5 5.500v4a5.5 5.5 0 0 1-5.5 5.500H33" fill="none" stroke="${p[1]}" stroke-width="4.6"/><path d="M9 14H35V38A5 5 0 0 1 30 43H14A5 5 0 0 1 9 38Z" fill="${p[0]}"/><path d="M8 20C3 15 7 8 13 9C15 3.5 24 3 27 8C33 5.5 40 11 36 18C34.5 21 31 20 30 19V24A3 3 0 0 1 24 24V20C19 22 12 22.5 8 20Z" fill="${p[2]}"/>`,
    gras: `<g fill="${p[0]}">${blatt(0, 1)}${blatt(-42, .88)}${blatt(42, .88)}${blatt(-84, .62)}${blatt(84, .62)}</g><path d="M24 30V44" stroke="${p[1]}" stroke-width="3.8" stroke-linecap="round"/>`,
  }[a]);

  Object.assign(E, { HALTUNGEN, katerA, katerB, katerC, kopfB, kopfC, iconA, iconB, iconC, blase, frageBlasen });
})();
