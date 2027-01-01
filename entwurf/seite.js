// Übersicht: drei bedienbare iPhones, drei Mac-Bilder, Kater und Icons. Mit #a, #b oder #c füllt eine Richtung das ganze Fenster
(() => {
  const T = {
    a: ['A', 'Über den Dächern', 'Jeder Tag ist ein Haus, jeder freie Tag ein Licht. Nach links wischen heißt zurückgehen. In der Ferne leuchten alle freien Tage zusammen.', 'Sorten und Karte: auf dem Dachboden, unter „Ich“.'],
    b: ['B', 'Noch fünf Minuten', 'Der Morgen danach, im Bett. Jeder freie Tag näht einen bunten Flicken an die Decke, die anderen bleiben schlicht.', 'Sorten und Karte: auf dem Nachttisch, auch unter „Ich“.'],
    c: ['C', 'Nase am Glas', 'Jeder freie Tag setzt einen Fisch ins Aquarium, und der Kater schaut zu. Nach 7 Tagen am Stück kommt ein großer.', 'Sorten und Karte: im Unterschrank, unter „Ich“.'] };
  const $ = (w) => document.querySelector(w), apps = [], macs = [];
  for (const [id, [buchstabe, name, text, wo]] of Object.entries(T)) {
    const r = document.createElement('article'); r.className = 'richtung';
    r.innerHTML = `<div class="text"><h2>${buchstabe}, ${name}</h2><p>${text}</p><p>${wo}</p></div><div class="rahmen"><div></div></div><div class="haltungen" role="group" aria-label="Haltung des Katers">${Object.entries(E.HALTUNGEN).map(([k, n]) => `<button data-h="${k}" aria-pressed="false">${n}</button>`).join('')}</div><button class="oeffnen">Groß öffnen</button>`;
    $('#richtungen').append(r);
    const wirt = r.querySelector('.rahmen > div'); wirt.style.cssText = 'width:390px;height:844px'; const app = new E.App(wirt, id); apps.push(app);
    const merke = () => r.querySelectorAll('[data-h]').forEach((b) => b.setAttribute('aria-pressed', app.haltung === b.dataset.h && !app.neu));
    r.querySelector('.haltungen').addEventListener('click', (e) => { const h = e.target.dataset.h; if (!h) return; clearTimeout(app.feierZeit); app.neu = null; app.haltung = app.haltung === h ? null : h; app.ansicht = 'start'; app.blatt = null; app.zeichne(); merke(); });
    wirt.addEventListener('click', () => setTimeout(merke)); r.querySelector('.oeffnen').addEventListener('click', () => { location.hash = id; });
    const m = document.createElement('a'); m.href = '#' + id; m.setAttribute('aria-label', `${name} am Mac, groß öffnen`); m.innerHTML = '<div inert></div>'; $('#macs').append(m); macs.push(new E.App(m.firstChild, id));
  }
  const passe = () => {
    document.querySelectorAll('.rahmen').forEach((r) => { const s = Math.min(1, (r.parentElement.clientWidth - 18) / 390); r.style.width = 390 * s + 'px'; r.style.height = 844 * s + 'px'; r.firstChild.style.transform = `scale(${s})`; });
    document.querySelectorAll('.macs a').forEach((a) => { a.firstChild.style.transform = `scale(${a.clientWidth / 1280})`; });
  };
  addEventListener('resize', passe); passe();

  const K = { a: ['#2a2768', '#fff4dc', E.katerA, '-6 -6 240 306', E.iconA], b: ['#ffdd8c', '#2e2947', E.katerB, '-24 -6 288 300', E.iconB], c: ['#2fb0ae', '#06262e', E.katerC, '-24 -44 372 346', E.iconC] };
  $('#kater').innerHTML = Object.values(K).map(([bg, f, zeichne, vb, icon]) => `<div class="figuren" style="background:${bg};color:${f}">${Object.entries(E.HALTUNGEN).map(([h, n]) => `<figure><svg viewBox="${vb}" aria-hidden="true">${zeichne(h)}</svg><figcaption>${n}</figcaption></figure>`).join('')}<div class="icons" role="img" aria-label="App-Icon groß und klein"><span class="gr">${icon()}</span><span class="kl">${icon()}</span></div></div>`).join('');

  let arten = ['zig', 'bier', 'gras'];
  $('.schalter').addEventListener('click', (e) => { const a = e.target.dataset.arten; if (!a) return; arten = a.split(','); document.querySelectorAll('.schalter button').forEach((b) => b.setAttribute('aria-pressed', b === e.target)); [...apps, ...macs].forEach((x) => x.stelleArten(arten)); });

  const voll = () => {
    const id = location.hash.slice(1), v = $('#voll'), auf = !!T[id]; v.innerHTML = ''; v.hidden = !auf; $('#seite').hidden = auf; document.body.style.overflow = auf ? 'hidden' : '';
    if (!auf) { passe(); return; }
    const d = document.createElement('div'), z = document.createElement('button'); z.className = 'zurueck'; z.textContent = 'Alle drei'; z.onclick = () => { location.hash = ''; };
    v.append(d, z); new E.App(d, id, { arten });
  };
  addEventListener('hashchange', voll); voll();
})();
