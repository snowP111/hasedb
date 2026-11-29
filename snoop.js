/* Hasezähler (früher HaseDB) – Snoop, das Maskottchen (Leitmotiv). Ohne Bibliothek: CSS-Keyframes + Klassen am SVG.
 * Snoop sitzt auf der Übersicht auf der heutigen Säule des 14-Tage-Verlaufs und zeigt mit seiner Haltung,
 * wie der Tag steht (frei = aufrecht, offen = fragend, geraucht = Ohren angelegt). Außerdem: Ladebildschirm,
 * Meilensteine (Konfetti), Hasenrennen im Vergleich, Anmeldung (hält sich beim Passwort die Augen zu),
 * leere Suche (schnuppert) und keine Verbindung (schläft). */
(function () {
  'use strict';
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vorlage = document.querySelector('#lade .snoop');

  /** Klasse für ms Millisekunden setzen (Animation neu starten, falls sie schon lief). */
  function einmal(svg, klasse, ms) {
    if (!svg || ruhig()) return;
    svg.classList.remove(klasse);
    void svg.getBoundingClientRect();
    svg.classList.add(klasse);
    clearTimeout(svg['_t' + klasse]);
    svg['_t' + klasse] = setTimeout(() => svg.classList.remove(klasse), ms);
  }

  /**
   * Neuer Snoop (Kopie aus dem Ladebildschirm) mit eigenem Leben: blinzeln, Nase, Ohr, ab und zu hüpfen.
   * optionen.ruhig = nur blinzeln (z. B. viele Snoops im Hasenrennen). Das Leben endet, wenn der Snoop
   * länger als eine Minute nicht mehr auf der Seite hängt.
   */
  function erzeuge(optionen) {
    const o = optionen || {};
    const svg = vorlage.cloneNode(true);
    svg.removeAttribute('class'); svg.setAttribute('class', 'snoop');
    svg.querySelectorAll('.sn-zubehoer').forEach((g) => g.remove());   // Zubehör setzt jeder Platz selbst
    let weg = 0;
    const lebt = () => { if (svg.isConnected) { weg = 0; return true; } weg++; return weg < 12; };
    const blinzeln = () => {
      if (!lebt()) return;
      if (!svg.classList.contains('h-schlaf')) einmal(svg, 'blinzeln', 140);
      setTimeout(blinzeln, 2500 + Math.random() * 3500);
    };
    const regen = () => {
      if (!lebt()) return;
      const k = svg.classList;
      if (svg.isConnected && !document.hidden && !k.contains('h-schlaf') && !k.contains('h-augen-zu') && !k.contains('r-schnuppern')) {
        const w = Math.random();
        if (k.contains('h-frei') && w < 0.2) hopp(svg);
        else if (w < 0.65) einmal(svg, 'r-nase', 700);
        else einmal(svg, 'r-ohr', 650);
      }
      // abends (ab 20 Uhr) bei offenem Tag unruhiger
      const unruhig = k.contains('h-offen') && new Date().getHours() >= 20;
      setTimeout(regen, unruhig ? 2200 + Math.random() * 1800 : 5000 + Math.random() * 6000);
    };
    setTimeout(blinzeln, 800 + Math.random() * 1500);
    if (!o.ruhig) setTimeout(regen, 4000);
    return svg;
  }

  // ------------------------------------------------------------ Zubehör (jede Person wählt im Profil eins)
  // Nur Schwarz, Grau und Warmgrau – die rote Nase bleibt das einzige rote Element.
  const ZUBEHOER = {
    zylinder: { name: 'Zylinder', ebene: 'kopf', svg: '<rect class="z-dunkel" x="136" y="53" width="46" height="7"/><rect class="z-dunkel" x="143" y="14" width="32" height="40"/><rect class="z-hell" x="143" y="44" width="32" height="5"/>' },
    muetze: { name: 'Mütze', ebene: 'kopf', svg: '<rect class="z-mittel" x="100" y="40" width="74" height="18"/><rect class="z-hell" x="98" y="54" width="80" height="9"/><rect class="z-hell" x="158" y="30" width="11" height="11"/>' },
    krone: { name: 'Krone', ebene: 'kopf', svg: '<polygon class="z-hell" points="140,60 140,36 149,47 158,28 167,47 176,36 176,60"/>' },
    brille: { name: 'Sonnenbrille', ebene: 'kopf', svg: '<rect class="z-schwarz" x="133" y="71" width="27" height="15"/><rect class="z-schwarz" x="104" y="74" width="30" height="4"/>' },
    schal: { name: 'Schal', ebene: 'koerper', svg: '<rect class="z-mittel" x="90" y="110" width="40" height="13"/><rect class="z-mittel" x="96" y="120" width="13" height="38"/><rect class="z-dunkel" x="96" y="134" width="13" height="3"/><rect class="z-dunkel" x="96" y="144" width="13" height="3"/>' },
    fliege: { name: 'Fliege', ebene: 'koerper', svg: '<polygon class="z-schwarz" points="100,114 112,121 100,128"/><polygon class="z-schwarz" points="124,114 112,121 124,128"/><rect class="z-schwarz" x="109" y="118" width="6" height="6"/>' },
  };
  /** Zubehör setzen (null/'' = ohne). Kopf-Teile bewegen sich mit dem Kopf, Schal und Fliege mit dem Körper. */
  function zubehoer(svg, key) {
    if (!svg) return;
    svg.querySelectorAll('.sn-zubehoer').forEach((g) => g.remove());
    const z = ZUBEHOER[key];
    if (!z) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'sn-zubehoer');
    g.innerHTML = z.svg;
    if (z.ebene === 'kopf') svg.querySelector('.sn-kopf').appendChild(g);
    else svg.querySelector('.sn-ganz').insertBefore(g, svg.querySelector('.sn-kopf'));
  }
  const EIGEN_KEY = 'hasezaehler.snoop';
  const eigenesZubehoer = () => { try { return localStorage.getItem(EIGEN_KEY) || ''; } catch (e) { return ''; } };
  const merkeZubehoer = (k) => { try { localStorage.setItem(EIGEN_KEY, k || ''); } catch (e) { /* egal */ } };

  const HALTUNGEN = ['h-frei', 'h-offen', 'h-geraucht', 'h-schlaf', 'h-augen-zu'];
  /** Haltung setzen: frei · offen · geraucht · schlaf · augen-zu (null = keine) */
  function haltung(svg, h) {
    svg.classList.remove(...HALTUNGEN);
    if (h) svg.classList.add('h-' + h);
  }
  const hopp = (svg) => einmal(svg, 'r-hopp', 560);
  const schnuppern = (svg, an) => svg.classList.toggle('r-schnuppern', !!an);

  /** Rote Quadrate fallen über einem Bereich herab (Konfetti im Dark-Swiss-Stil). */
  function konfetti(bereich) {
    if (ruhig() || !bereich) return;
    const r = bereich.getBoundingClientRect();
    const ebene = document.createElement('div');
    ebene.className = 'konfetti';
    Object.assign(ebene.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(ebene);
    for (let i = 0; i < 18; i++) {
      const q = document.createElement('i');
      const g = 6 + Math.round(Math.random() * 8);
      Object.assign(q.style, { width: g + 'px', height: g + 'px', left: Math.random() * 100 + '%' });
      if (i % 5 === 0) q.style.background = 'var(--text)';           // ein paar weiße dazwischen
      ebene.appendChild(q);
      q.animate([
        { transform: `translateY(-30px) rotate(0deg)`, opacity: 1 },
        { transform: `translateY(${r.height * (0.6 + Math.random() * 0.5)}px) rotate(${Math.random() > 0.5 ? 90 : -90}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 700, delay: Math.random() * 350, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
    }
    setTimeout(() => ebene.remove(), 2400);
  }

  /** Meilenstein: drei Hüpfer und Konfetti. */
  function feiern(svg, bereich) {
    hopp(svg);
    setTimeout(() => hopp(svg), 600);
    setTimeout(() => hopp(svg), 1200);
    konfetti(bereich);
  }

  // ------------------------------------------------------------ Ladebildschirm
  // Steht schon im HTML (zeigt sich sofort, auch vor dem Laden der Daten). Die Linie ist der Fortschritt.
  const lade = document.getElementById('lade');
  const MIN_MS = 900;
  let zu = false;
  function ladeEnde() {
    if (zu || !lade) return; zu = true;
    const warten = Math.max(0, MIN_MS - performance.now());
    setTimeout(() => {
      if (ruhig()) { lade.remove(); return; }
      lade.classList.add('fertig');                 // Linie läuft voll, Snoop hüpft
      hopp(vorlage);
      setTimeout(() => lade.classList.add('weg'), 420);   // Vorhang nach oben
      setTimeout(() => lade.remove(), 950);
    }, warten);
  }

  // Ladebildschirm zeigt gleich den eigenen Snoop (aus dem letzten Besuch auf diesem Gerät)
  zubehoer(vorlage, eigenesZubehoer());

  window.Snoop = { erzeuge, haltung, hopp, schnuppern, feiern, konfetti, zubehoer, ZUBEHOER, eigenesZubehoer, merkeZubehoer, ohr: (svg) => einmal(svg, 'r-ohr', 650), ladeEnde };
})();
