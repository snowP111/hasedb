# vendor/ – fertige Bibliotheken (lokal, damit die App offline läuft)

| Ordner | Bibliothek | Version | Lizenz | Inhalt |
|---|---|---|---|---|
| `webawesome/` | Web Awesome | 3.15.0 | MIT | nur Theme, Loader und die genutzten Komponenten: dialog, drawer, switch, radio-group, radio, tooltip (+ button, icon) samt Abhängigkeiten |
| `lucide/` | Lucide | 1.78.0 | ISC | `lucide-auswahl.js`: nur die genutzten Icons (house, leaf, cigarette, map, x, arrow-left, locate, locate-fixed, sliders-horizontal, chevron-left, chevron-right, chevron-down) |
| `chartjs/` | Chart.js | 4.6.1 | MIT | `chart.umd.min.js` |
| `maplibre/` | MapLibre GL JS | 4.7.1 | BSD-3-Clause | `maplibre-gl.js`, `maplibre-gl.css` |
| `supabase/` | supabase-js | 2.45.4 | MIT | `supabase.js` (UMD) |
| `three/` | three.js | 0.180.0 | MIT | `three.module.min.js` (lädt `three.core.min.js`), für die Welt in `welt/` |

Texturen der Welt sind keine Dateien: Erde, Fell und Himmel rechnet `welt/` im Code (`rauschen.js`). `welt/vorrat.webp` ist ein Standbild aus derselben Welt (`entwurf.html?a=vorrat`).

Schriften liegen in `schriften/` (Bricolage Grotesque, Figtree; SIL OFL 1.1, Lizenztexte daneben).

Quelle: die npm-Pakete `@awesome.me/webawesome`, `lucide`, `chart.js`, `maplibre-gl`, `@supabase/supabase-js`, `@fontsource-variable/*` (offizielle Registry).
Neue Web-Awesome-Komponente nötig? Den Ordner aus `dist-cdn/components/<name>/` samt der importierten `chunks/` ergänzen.
