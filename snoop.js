/* Hasezähler (früher HaseDB) – Snoop, das Maskottchen (Leitmotiv). Ohne Bibliothek: CSS-Keyframes + Klassen am SVG.
 * Snoop sitzt auf der Übersicht auf der heutigen Säule des 14-Tage-Verlaufs und zeigt mit seiner Haltung,
 * wie der Tag steht (frei = aufrecht, offen = fragend, geraucht = Ohren angelegt). Dazu Ladebildschirm. */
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

  /** Neuer Snoop (Kopie aus dem Ladebildschirm) mit eigenem Leben: blinzeln, Nase, Ohr, ab und zu hüpfen. */
  function erzeuge() {
    const svg = vorlage.cloneNode(true);
    const blinzeln = () => { einmal(svg, 'blinzeln', 140); setTimeout(blinzeln, 2500 + Math.random() * 3500); };
    const regen = () => {
      if (svg.isConnected && !document.hidden) {
        const w = Math.random();
        if (svg.classList.contains('h-frei') && w < 0.2) hopp(svg);
        else if (w < 0.65) einmal(svg, 'r-nase', 700);
        else einmal(svg, 'r-ohr', 650);
      }
      setTimeout(regen, 5000 + Math.random() * 6000);
    };
    setTimeout(blinzeln, 1500); setTimeout(regen, 4000);
    return svg;
  }

  function haltung(svg, h) {
    svg.classList.remove('h-frei', 'h-offen', 'h-geraucht');
    svg.classList.add('h-' + h);
  }
  const hopp = (svg) => einmal(svg, 'r-hopp', 560);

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

  window.Snoop = { erzeuge, haltung, hopp, ohr: (svg) => einmal(svg, 'r-ohr', 650), ladeEnde };
})();
