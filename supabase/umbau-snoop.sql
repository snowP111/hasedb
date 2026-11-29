-- Hasezähler – Snoop-Zubehör pro Person (29.11.2026)
-- Einmal im Supabase SQL Editor (Projekt „Hase Project“) ausführen. Mehrfaches Ausführen schadet nicht.
-- Ohne diese Spalte läuft die App weiter; das Zubehör gilt dann nur auf dem eigenen Gerät.
-- Lesen dürfen alle Angemeldeten (sie sehen die Snoops der anderen in der Serie), ändern nur die eigene Zeile –
-- das regeln die bestehenden Policies „profile: alle lesen“ und „profile: eigenes ändern“.

alter table public.profile add column if not exists snoop text;
alter table public.profile drop constraint if exists profile_snoop_check;
alter table public.profile add constraint profile_snoop_check
  check (snoop is null or snoop in ('zylinder', 'muetze', 'krone', 'brille', 'schal', 'fliege'));
