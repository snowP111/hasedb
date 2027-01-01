// Purrpose – erzeugt Icons und Ladebild aus der Zeichnung in welt/figur.js. Nur nötig, wenn sich der Kater ändert, danach ?v= der Icons in index.html, manifest.webmanifest und sw.js erhöhen.
// Aufruf (Browser wie in tests/browser.mjs):  PW=<Ordner mit node_modules> PLAYWRIGHT_BROWSERS_PATH=<Ordner> node werkzeug/bilder.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { kater, icon } from '../welt/figur.js';
const HIER = fileURLToPath(new URL('..', import.meta.url)), { chromium } = await import(pathToFileURL(path.join(process.env.PW || '.', 'node_modules/playwright-core/index.mjs')).href);
fs.writeFileSync(HIER + 'icons/icon.svg', icon().replace('<rect width="180" height="180"', '<rect width="180" height="180" rx="40"') + '\n');
const b = await chromium.launch({ args: ['--single-process', '--no-sandbox'] }), p = await b.newPage();
for (const [datei, g] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  await p.setViewportSize({ width: g, height: g }); await p.setContent(`<style>body{margin:0}svg{display:block}</style>${icon().replace('<svg ', `<svg width="${g}" height="${g}" `)}`);
  await p.screenshot({ path: `${HIER}icons/${datei}.png` });
}
await b.close();
// Ladebild: Mond, Dach, Kater, Name. Steht fest in index.html, damit es ohne ein einziges Skript da ist
const lade = `<svg viewBox="0 0 300 330" aria-hidden="true"><circle cx="150" cy="130" r="124" fill="#ffd76a" opacity=".13"/><circle cx="150" cy="130" r="100" fill="#ffdf8a"/><g fill="#f7c968"><circle cx="95" cy="100" r="15"/><circle cx="212" cy="150" r="11"/><circle cx="190" cy="68" r="8"/></g><svg x="62" y="58" width="172" height="200" viewBox="0 0 200 232" overflow="visible"><g id="lade-kater" class="kater-bild">${kater('wartet').replaceAll('§', 'lk').replace(/\n\s*/g, '')}</g></svg><path d="M12 318Q6 300 24 288L66 262Q76 254 92 254H208Q224 254 234 262L276 288Q294 300 288 318Z" fill="#e0685f"/><path d="M66 262Q76 254 92 254H208Q224 254 234 262L240 266H60Z" fill="#f48a78"/></svg><b>Purrpose</b>`;
const seite = fs.readFileSync(HIER + 'index.html', 'utf8'); fs.writeFileSync(HIER + 'index.html', seite.replace(/(aria-label="Purrpose lädt">)[\s\S]*?(<\/div>\n\n<!-- =+ Anmeldung)/, (_, a, z) => a + lade + z));
