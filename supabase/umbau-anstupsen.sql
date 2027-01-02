-- Purrpose – Anstupsen: jemanden aus der eigenen Bande mit einem von vier festen Sprüchen anfeuern (02.01.2027)
-- Im Supabase SQL Editor (Projekt „Hase Project“) ausführen, NACH umbau-banden.sql. Mehrfaches Ausführen schadet nicht.
-- Hier ist nichts einzusetzen. Anleitung mit Prüfen und Rückweg: supabase/ANLEITUNG-ANSTUPSEN.md
-- Entweder läuft alles durch oder es ändert sich nichts. Kein Eintrag wird geändert oder gelöscht.
--
--   anstupser          – wer wen an welchem Tag mit welchem Spruch (nur die Nummer, den Text setzt die Funktion „erinnerung“ ein)
--   geraete.anstupser  – Schalter je Gerät. Leer = die App (ab v41) hat dort noch nicht entschieden, dann kommt nichts
--   anstupsen, anstupser_laden, anstupser_gesehen, geraet_schalter – für die App
--   anstupser_portion  – für die Funktion „erinnerung“. Der Zeitplan (jede Minute) bleibt derselbe, erinnerung_laeufe zählt Anstupser jetzt mit
--
-- Ist der neue Stand aktiv? Liest nur, viermal „true“ heißt ja:
--   select to_regclass('public.anstupser') is not null and not has_table_privilege('authenticated', 'public.anstupser', 'select') as tabelle_da_und_zu,
--          (select count(*) = 1 from information_schema.columns where table_schema = 'public' and table_name = 'geraete' and column_name = 'anstupser') as schalter_da,
--          coalesce(pg_get_functiondef(to_regprocedure('public.erinnerung_laeufe(timestamptz)')) like '%anstupser_wartend%', false) and to_regprocedure('public.anstupser_portion(integer,timestamptz)') is not null as versand_da,
--          (select count(*) = 1 from cron.job where jobname = 'purrpose-anstupser-aufraeumen') as aufraeumen_da;

begin;
set local lock_timeout = '15s';   -- hält gerade jemand eine Tabelle fest, lieber abbrechen als alle warten lassen

do $$ begin
  if to_regclass('public.bande_mitglieder') is null or to_regprocedure('public.erinnerung_laeufe(timestamptz)') is null then
    raise exception 'Bitte zuerst supabase/umbau-banden.sql ausführen. Es wurde nichts geändert.';
  end if;
end $$;

-- ================================================================ Tabelle
create table if not exists public.anstupser (
  id       uuid primary key default gen_random_uuid(),
  von      uuid not null references auth.users (id) on delete cascade,
  an       uuid not null references auth.users (id) on delete cascade,
  bande    uuid references public.banden (id) on delete set null,   -- leer = die Bande gibt es nicht mehr, die Tagesgrenze gilt trotzdem weiter
  spruch   smallint not null,
  tag      date not null,                                           -- Tag in Berlin
  erstellt timestamptz not null default now(),
  belegt   timestamptz,                                             -- die Mitteilung war an der Reihe (auch wenn kein Gerät sie will)
  gesehen  timestamptz,                                             -- in der App gezeigt, oder nach einem Austritt hinfällig
  constraint anstupser_spruch check (spruch between 1 and 4),
  constraint anstupser_nicht_sich_selbst check (von <> an),
  constraint anstupser_einmal_am_tag unique (von, an, tag)          -- hält auch zwei gleichzeitige Tipps aus
);
create index if not exists anstupser_an_idx       on public.anstupser (an, gesehen);
create index if not exists anstupser_bande_idx    on public.anstupser (bande);
create index if not exists anstupser_erstellt_idx on public.anstupser (erstellt);
create index if not exists anstupser_wartet_idx   on public.anstupser (erstellt) where belegt is null and gesehen is null;
alter table public.anstupser enable row level security;             -- ohne Regel: über die Schnittstelle kommt niemand heran
revoke all on table public.anstupser from public, anon, authenticated, service_role;

alter table public.geraete add column if not exists anstupser boolean;

-- ================================================================ Austritt, Entfernen: nichts wird nachgeliefert, auch nicht in der App
-- Die Zeilen bleiben stehen: Sonst wäre mit Verlassen und Wiederkommen am selben Tag ein zweiter Anstupser möglich.
create or replace function public.anstupser_nach_austritt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.anstupser a set gesehen = now() where (a.an = old.user_id or a.von = old.user_id) and a.gesehen is null;
  return null;
end $$;
drop trigger if exists anstupser_austritt on public.bande_mitglieder;
create trigger anstupser_austritt after delete on public.bande_mitglieder for each row execute function public.anstupser_nach_austritt();

-- ================================================================ Funktionen für die App. Wer handelt, steht nur in der Anmeldung
/** Die Antwort sagt nie, ob die andere Person Mitteilungen bekommt: 'ok' oder 'schon' (heute schon von dir) */
create or replace function public.anstupsen(p_an uuid, p_spruch integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare ich uuid := auth.uid(); b uuid;
begin
  if ich is null then raise exception 'Nicht angemeldet' using errcode = '42501'; end if;
  if p_spruch is null or p_spruch not between 1 and 4 then raise exception 'Diesen Spruch gibt es nicht.' using errcode = '22023'; end if;
  if p_an is null or p_an = ich then raise exception 'Dich selbst kannst du nicht anstupsen.' using errcode = '22023'; end if;
  -- Gesperrt, bis der Eintrag steht: Wer gerade austritt, wartet so lange und macht ihn danach hinfällig.
  -- Erst die Konten, dann die Bande, wie beim Löschen eines Kontos. Andersherum könnten sich beide gegenseitig aufhalten
  perform 1 from auth.users u where u.id in (ich, p_an) order by u.id for key share;
  perform 1 from public.banden x where x.id = (select m.bande from public.bande_mitglieder m where m.user_id = ich) for key share;
  select m.bande into b from public.bande_mitglieder m join public.bande_mitglieder n on n.bande = m.bande and n.user_id = p_an where m.user_id = ich;
  if not found then raise exception 'Diese Person ist nicht in deiner Bande.' using errcode = 'P0002'; end if;
  insert into public.anstupser (von, an, bande, spruch, tag) values (ich, p_an, b, p_spruch, (now() at time zone 'Europe/Berlin')::date) on conflict (von, an, tag) do nothing;
  return jsonb_build_object('status', case when found then 'ok' else 'schon' end);
end $$;

/** Wen habe ich heute schon angestupst, und was kam für mich an, seit ich zuletzt hingesehen habe. Nur aus der heutigen Bande */
create or replace function public.anstupser_laden() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tag', to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM-DD'),
    'heute', coalesce((select jsonb_agg(a.an order by a.an) from public.anstupser a where a.von = auth.uid() and a.tag = (now() at time zone 'Europe/Berlin')::date), '[]'),
    'neu', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'von', a.von, 'spruch', a.spruch) order by a.erstellt desc, a.id) from public.anstupser a
      join public.bande_mitglieder ich on ich.user_id = a.an and ich.bande = a.bande join public.bande_mitglieder die on die.user_id = a.von and die.bande = a.bande
      where a.an = auth.uid() and a.gesehen is null and a.erstellt > now() - interval '30 days'), '[]'))
  where auth.uid() is not null
$$;
create or replace function public.anstupser_gesehen(p_ids uuid[]) returns void
language sql volatile security definer set search_path = '' as $$
  update public.anstupser a set gesehen = now() where a.an = auth.uid() and a.gesehen is null and a.id = any (p_ids)
$$;

/** Gerät anmelden oder Schalter ändern (App ab v41). Alles in einem Schritt. Ältere Apps nehmen weiter geraet_eintragen, die den neuen Schalter nicht anfasst */
create or replace function public.geraet_schalter(
  p_adresse text, p_p256dh text, p_auth text, p_zeit_woche time, p_zeit_ende time, p_erinnerung boolean, p_challenges boolean, p_anstupser boolean,
  p_alt text default null, p_zuletzt date default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (coalesce(p_erinnerung, false) or coalesce(p_challenges, false) or coalesce(p_anstupser, false)) is not true then
    raise exception 'Mindestens ein Schalter muss an sein.' using errcode = '22023';
  end if;
  perform public.geraet_anmelden(p_adresse, p_p256dh, p_auth, p_zeit_woche, p_zeit_ende, p_alt, p_zuletzt);
  update public.geraete g set erinnerung = coalesce(p_erinnerung, false), challenges = coalesce(p_challenges, false), anstupser = coalesce(p_anstupser, false)
    where g.adresse = p_adresse and g.user_id = auth.uid();
end $$;

-- ================================================================ Versand (nur die Funktion „erinnerung“)
/** Was jetzt verschickt werden darf: nur von 8 bis 22 Uhr in Berlin, beide noch in derselben Bande, in der App noch nicht gesehen. Nach einem Tag ist es zu spät */
create or replace function public.anstupser_wartend(p_jetzt timestamptz) returns table (id uuid, von uuid, an uuid, spruch smallint, erstellt timestamptz)
language sql stable as $$
  select a.id, a.von, a.an, a.spruch, a.erstellt from public.anstupser a
    join public.bande_mitglieder x on x.user_id = a.an and x.bande = a.bande join public.bande_mitglieder y on y.user_id = a.von and y.bande = a.bande
  where (p_jetzt at time zone 'Europe/Berlin')::time >= '08:00' and (p_jetzt at time zone 'Europe/Berlin')::time < '22:00'
    and a.belegt is null and a.gesehen is null and a.erstellt > p_jetzt - interval '24 hours'
$$;
/**
 * Belegt alles, was für bis zu p_menge Personen wartet, und liefert eine Zeile je Gerät: Mehrere Anstupser werden zu einer Mitteilung.
 * name = der neueste, name2 = der davor, anzahl = wie viele Personen. rest_sekunden reicht höchstens bis 22 Uhr: So lange hebt der Push-Dienst sie für ein ausgeschaltetes Handy auf.
 * Keine Zeile = nichts mehr fällig.
 */
create or replace function public.anstupser_portion(p_menge integer default 50, p_jetzt timestamptz default now())
returns table (id uuid, adresse text, p256dh text, auth text, name text, name2 text, anzahl integer, spruch smallint, rest_sekunden integer)
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- Immer nur ein Lauf zugleich, sonst teilten sich zwei die Anstupser einer Person und sie bekäme zwei Mitteilungen. Der andere kommt in einer Minute wieder
  if not pg_try_advisory_xact_lock(hashtext('purrpose.anstupser_portion')) then return; end if;
  -- Wer kein Gerät dafür hat, sieht es nur in der App
  -- skip locked: Was gerade jemand ändert (Austritt, gesehen), nimmt der nächste Lauf. So wartet der Versand nie auf die App und sie nie auf ihn
  update public.anstupser a set belegt = p_jetzt where a.id in (select x.id from public.anstupser x join public.anstupser_wartend(p_jetzt) w on w.id = x.id
    where x.belegt is null and x.gesehen is null and not exists (select 1 from public.geraete g where g.user_id = x.an and g.anstupser) for update of x skip locked);
  return query
  with wer as materialized (
    select w.an from public.anstupser_wartend(p_jetzt) w group by w.an order by min(w.erstellt), w.an limit least(greatest(coalesce(p_menge, 50), 1), 200)
  ), mein as (
    update public.anstupser a set belegt = p_jetzt where a.id in (select x.id from public.anstupser x join public.anstupser_wartend(p_jetzt) w on w.id = x.id
      where x.belegt is null and x.gesehen is null and x.an in (select wer.an from wer) for update of x skip locked)
    returning a.an, a.von, a.spruch, a.erstellt, a.id
  ), leute as (   -- je Person, die anstupst, nur der neueste (gestern Nacht und heute früh sind zwei Tage)
    select distinct on (m.an, m.von) m.an, m.von, m.spruch, m.erstellt, m.id from mein m order by m.an, m.von, m.erstellt desc, m.id
  ), reihe as (
    select l.an, l.spruch, p.name, count(*) over (partition by l.an)::integer as anzahl, row_number() over w as nr, lead(p.name) over w as danach
    from leute l left join public.profile p on p.user_id = l.von window w as (partition by l.an order by l.erstellt desc, l.id)
  )
  select g.id, g.adresse, g.p256dh, g.auth, r.name, r.danach, r.anzahl, r.spruch,
    floor(extract(epoch from (((p_jetzt at time zone 'Europe/Berlin')::date + time '22:00') at time zone 'Europe/Berlin') - p_jetzt))::integer
  from reihe r join public.geraete g on g.user_id = r.an and g.anstupser where r.nr = 1;
end $$;

-- Steht wortgleich in umbau-banden.sql, damit dessen erneuter Lauf nichts zurückdreht.
/** Wie oft der Zeitplan die Funktion „erinnerung“ jetzt rufen soll: 0 = nichts fällig. Ein Lauf schafft etwa 400 Geräte, höchstens 20 Läufe je Minute */
create or replace function public.erinnerung_laeufe(p_jetzt timestamptz default now()) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare f record; n integer := 0; a integer := 0;
begin
  select * into f from public.erinnerung_fenster(p_jetzt);
  if found then
    select count(*) into n from (select 1 from public.geraete g where g.erinnerung and (g.zuletzt_zeit is null or g.zuletzt_zeit < f.beginn)
      and (g.zuletzt_erinnert is null or g.zuletzt_erinnert < f.heute or g.seit < f.beginn) and public.erinnerung_offen(g.user_id, f.heute) limit 8000) x;
  end if;
  -- Anstupser gibt es erst mit umbau-anstupsen.sql. Mehr als ein Lauf bringt dort nichts, sie warten aufeinander
  if to_regprocedure('public.anstupser_wartend(timestamptz)') is not null then execute 'select count(*) from (select 1 from public.anstupser_wartend($1) limit 1) x' into a using p_jetzt; end if;
  return least(20, greatest(ceil(n / 400.0)::integer, a, (select ceil(count(*) / 30.0)::integer from public.challenge_faellig(p_jetzt))));
end $$;

-- ================================================================ Wer darf was aufrufen. Ohne Anmeldung nichts
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as was, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'anstupsen', 'anstupser_laden', 'anstupser_gesehen', 'geraet_schalter', 'anstupser_portion', 'anstupser_wartend', 'anstupser_nach_austritt', 'erinnerung_laeufe') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.was);
    if f.name = 'anstupser_portion' then execute format('grant execute on function %s to service_role', f.was);
    elsif f.name in ('anstupsen', 'anstupser_laden', 'anstupser_gesehen', 'geraet_schalter') then execute format('grant execute on function %s to authenticated', f.was);
    end if;
  end loop;
end $$;

-- ================================================================ Nach 30 Tagen von selbst weg, jede Nacht
select cron.schedule('purrpose-anstupser-aufraeumen', '20 3 * * *', $$delete from public.anstupser where erstellt < now() - interval '30 days'$$);

commit;

-- Die Schnittstelle soll Tabellen und Funktionen sofort kennen
notify pgrst, 'reload schema';
