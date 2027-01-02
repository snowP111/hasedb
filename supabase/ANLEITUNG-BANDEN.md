# Banden einrichten: Schritt für Schritt

Dauert etwa 15 Minuten, du brauchst kein SQL zu können. Mach die Schritte der Reihe nach. Die App läuft dabei die ganze Zeit weiter, auch auf Handys mit der alten Version.

**Wichtig:** Kommt irgendwo eine rote Meldung, hör auf und lies „Wenn etwas nicht stimmt“ ganz unten. Jede Datei läuft ganz durch oder ändert gar nichts.

So führst du eine Datei aus: [Supabase](https://supabase.com/dashboard) öffnen → „Hase Project“ → links **SQL Editor** → **+** (neue Abfrage) → den **ganzen** Inhalt der Datei einfügen → **Run**. Die Dateien liegen im Pull Request unter „Files changed“ oder im Repo im Branch `feature/banden`, Ordner `supabase/`. Warnt Supabase vor „destructive operations“, ist das bei Schritt 3 richtig: Dort werden alte Zugriffsregeln ersetzt, keine Daten.

## 1. Ist der Umbau von v36 schon gelaufen?

Einfügen und ausführen:

```sql
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'zuletzt_zeit') as boris_da;
```

- `true`: weiter mit Schritt 2.
- `false`: zuerst die Datei `umbau-boris.sql` ausführen (erwartet: `Success. No rows returned`).

## 2. Sichern

Datei **`sicherung-banden.sql`** ausführen. Sie legt Kopien aller Tabellen an, an die weder die App noch andere Konten herankommen.

Erwartet: eine Tabelle mit 11 Zeilen. In jeder Zeile sind `gesichert` und `jetzt` gleich, und unter `fehlt` steht überall **0**.

## 3. Umbauen

Datei **`umbau-banden.sql`** ausführen.

Erwartet: `Success. No rows returned`. Alle heutigen Konten sind danach zusammen in „Unsere Bande“, die Leitung hat das älteste Konto.

Steht dort `lock timeout`, hat gerade jemand die App benutzt. Dann einfach noch einmal ausführen.

## 4. Prüfen

Einfügen und ausführen:

```sql
select (select count(*) = 5 from information_schema.tables where table_schema = 'public' and table_name in ('banden', 'bande_mitglieder', 'bande_codes', 'bande_ziele', 'beitritt_versuche')) as tabellen_da,
       (select count(*) = 9 from pg_policies where schemaname = 'public' and permissive = 'RESTRICTIVE' and policyname like '%: nur %') as sperren_da,
       coalesce(pg_get_functiondef(to_regprocedure('public.challenge_starten(date,integer,text)')) like '%bande_sperren%', false) as challenge_je_bande,
       to_regprocedure('public.stand_laden(jsonb,date,text[])') is not null as laden_da,
       (select count(*) = 1 from cron.job where jobname = 'hasebau-erinnerung' and schedule = '* * * * *' and command like '%erinnerung_laeufe%') as zeitplan_da;
```

Erwartet: fünfmal `true`.

Dann:

```sql
select * from sicherung_banden.vergleich();
```

Erwartet: unter `fehlt` wieder überall **0**. Nur wenn in der Zwischenzeit jemand etwas geändert hat, darf dort eine kleine Zahl stehen, bei `geraete` auch nach einer Mitteilung.

## 5. Funktion „erinnerung“ ersetzen

Links **Edge Functions** → **erinnerung** → **Code** → alles markieren und durch den ganzen Inhalt von `supabase/functions/erinnerung/index.ts` ersetzen → **Deploy**. Das Geheimnis und die Schlüssel bleiben, du gibst nichts neu ein.

Prüfen: in der App „Ich“ → Mitteilungen → **Probe schicken**. Erwartet: Die Mitteilung kommt an.

## 6. Übernehmen

Im Pull Request auf **Ready for review** und dann **Merge**. Ein, zwei Minuten später die App schließen und neu öffnen, vielleicht zweimal.

Erwartet: In „Ich“ steht ganz unten **Version 38** oder höher. „Unsere Bande“ steht ab Version 39 oben im Vergleich, Antippen zeigt Mitglieder und Code. Name und Zeichen änderst du dort mit „Ändern“.

## 7. Später: Preise sperren

Erst wenn bei **allen** „Version 38“ oder höher in „Ich“ steht: Datei **`sperre-preise.sql`** ausführen (erwartet: `Success. No rows returned`).

Bis dahin zeigt v38 fremde Preise schon nicht mehr an, aber wer sich auskennt, könnte sie innerhalb der Bande noch abfragen. Ein Handy mit v37 zeigte nach der Sperre nur noch Gras, bis es neu lädt.

Prüfen: `select not has_column_privilege('authenticated', 'public.gewohnheiten', 'preis', 'select') as preise_gesperrt;` → `true`

## 8. Nach zwei Wochen: aufräumen

Stimmt alles, lösch die Kopien. Die Daten der App bleiben:

```sql
drop schema sicherung_banden cascade;
```

## Neue Konten

Legst du wie bisher in Supabase an. Sie beginnen **ohne** Bande und sehen niemanden. Schick ihnen in der App über „Link teilen“ den Link deiner Bande.

## Wenn etwas nicht stimmt

- **Rote Meldung bei Schritt 2 oder 3:** Es wurde nichts geändert. Schick mir die Meldung. Beginnt sie mit „Bitte zuerst …“, führ die genannte Datei aus und mach dort weiter.
- **Jemand sieht nach Schritt 3 etwas nicht, das da sein müsste:** App schließen und neu öffnen. Hilft das nicht, mach den Rückweg.
- **Rückweg:** Datei **`rueckbau-banden.sql`** ausführen (erwartet: `Success. No rows returned`). Danach sehen wieder alle Konten alles, auch die Preise. Einträge, Ziele, Reviews, Orte und Challenges bleiben. Weg sind nur Name, Code und gemeinsame Ziele der Bande. App und Funktion „erinnerung“ kannst du lassen, wie sie sind, beide laufen auch mit dem alten Stand.
- **Der Rückweg bricht ab** mit „Es gibt mehrere Banden oder Konten ohne Bande“: Das ist Absicht, sonst sähe danach jemand mehr als erlaubt. Dann melde dich, statt etwas zu löschen.
- **Hast du Schritt 7 schon gemacht:** Der Rückweg gibt die Preise wieder frei.
- **Eine alte Datei `umbau-….sql` noch einmal ausgeführt:** Öffnet nichts. Führ danach `umbau-banden.sql` noch einmal aus, dann ist alles auf dem neuen Stand.
