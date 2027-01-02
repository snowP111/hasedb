# Anstupsen einrichten: Schritt für Schritt

Dauert etwa 5 Minuten. Die App läuft dabei weiter, auch auf Handys mit der alten Version. Voraussetzung: Die Banden sind eingerichtet (`ANLEITUNG-BANDEN.md`).

**Wichtig:** Kommt irgendwo eine rote Meldung, hör auf und lies „Wenn etwas nicht stimmt“ unten. Die Datei läuft ganz durch oder ändert gar nichts.

So führst du etwas aus: [Supabase](https://supabase.com/dashboard) → „Hase Project“ → **SQL Editor** → **+** → alles einfügen → **Run**. Die Dateien liegen im Pull Request unter „Files changed“, Ordner `supabase/`.

## 1. SQL ausführen

Datei **`umbau-anstupsen.sql`**, ganzer Inhalt.

Erwartet: `Success. No rows returned`. Warnt Supabase vor „destructive operations“, ist das richtig: Ein Auslöser wird ersetzt, keine Daten. Zweimal ausführen schadet nicht.

Steht dort `lock timeout`, hat gerade jemand die App benutzt. Dann einfach noch einmal.

## 2. Prüfen

```sql
select to_regclass('public.anstupser') is not null and not has_table_privilege('authenticated', 'public.anstupser', 'select') as tabelle_da_und_zu,
       (select count(*) = 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'anstupser') as schalter_da,
       coalesce(pg_get_functiondef(to_regprocedure('public.erinnerung_laeufe(timestamptz)')) like '%anstupser_wartend%', false) and to_regprocedure('public.anstupser_portion(integer,timestamptz)') is not null as versand_da,
       (select count(*) = 1 from cron.job where jobname = 'purrpose-anstupser-aufraeumen') as aufraeumen_da;
```

Erwartet: viermal `true`.

## 3. Funktion „erinnerung“ ersetzen

Links **Edge Functions** → **erinnerung** → **Code** → alles markieren und durch den ganzen Inhalt von `supabase/functions/erinnerung/index.ts` ersetzen → **Deploy**. Geheimnis und Schlüssel bleiben.

## 4. Probe

In der App „Ich“ → Mitteilungen → **Probe schicken**. Erwartet: Die Mitteilung kommt an. Damit ist sicher, dass die neue Funktion läuft. Anstupser selbst gehen erst nach Schritt 5.

## 5. Übernehmen

Im Pull Request **Ready for review** und **Merge**. Ein, zwei Minuten später die App schließen und neu öffnen, vielleicht zweimal. In „Ich“ steht unten **Version 41** oder höher, bei den Mitteilungen gibt es den Schalter **Anstupser**. Er ist an, wo schon Mitteilungen an waren, sonst aus.

Zum Ausprobieren braucht es zwei Personen aus derselben Bande, beide mit Version 41: Im Vergleich jemanden antippen → **Anstupsen** → Spruch wählen. Die Mitteilung kommt nach höchstens ein, zwei Minuten, zwischen 22 und 8 Uhr erst am Morgen.

## Wenn etwas nicht stimmt

- **Rote Meldung bei Schritt 1:** Es wurde nichts geändert. Beginnt sie mit „Bitte zuerst …“, führ die genannte Datei aus und mach dort weiter.
- **Bei Schritt 2 steht `false`:** Schritt 1 noch einmal ausführen. Das ist auch nötig, wenn du später eine alte Kopie von `umbau-banden.sql` noch einmal ausgeführt hast.
- **Schritt 3 vergessen:** Der Anstupser steht trotzdem in der App (Pfotenabdruck im Vergleich), nur die Mitteilung fehlt.
- **Rückweg:** Datei **`rueckbau-anstupsen.sql`** ausführen (erwartet: `Success. No rows returned`). Weg sind dann die Anstupser und der Schalter dafür, sonst nichts. Geräte, die nur für Anstupser angemeldet waren, werden abgemeldet. In der App verschwinden Knopf und Schalter von selbst. App und Funktion „erinnerung“ kannst du lassen, wie sie sind. Mit Schritt 1 kommst du wieder zurück.
- **Auch die Banden zurückdrehen:** Zuerst `rueckbau-anstupsen.sql`, dann `rueckbau-banden.sql`.
