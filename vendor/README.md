# vendor/ – fertige Bibliotheken (lokal, damit die App offline läuft)

| Ordner | Bibliothek | Version | Lizenz | Inhalt |
|---|---|---|---|---|
| `webawesome/` | Web Awesome | 3.15.0 | MIT | nur Theme, Loader und die genutzten Komponenten: dialog, drawer, switch, radio-group, radio, tooltip (+ button, icon) samt Abhängigkeiten |
| `chartjs/` | Chart.js | 4.6.1 | MIT | `chart.umd.min.js` |
| `maplibre/` | MapLibre GL JS | 5.24.1 | BSD-3-Clause | `maplibre-gl.js`, `maplibre-gl.css` |
| `supabase/` | supabase-js | 2.45.4 | MIT | `supabase.js` (UMD) |

Alles Gezeichnete (Snoop, Bau, Symbole) stammt aus `welt/formen.js` und braucht keine Bibliothek.

Schriften liegen in `schriften/` (Bricolage Grotesque, Figtree; SIL OFL 1.1, Lizenztexte daneben).

Quelle: die npm-Pakete `@awesome.me/webawesome`, `chart.js`, `maplibre-gl`, `@supabase/supabase-js`, `@fontsource-variable/*` (offizielle Registry).
Neue Web-Awesome-Komponente nötig? Den Ordner aus `dist-cdn/components/<name>/` samt der importierten `chunks/` ergänzen.
