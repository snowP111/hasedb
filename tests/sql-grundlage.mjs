// Gemeinsame Grundlage für alle-arten-sql und gleichzeitig-sql: nachgestellt sind Rollen, Anmeldung, Vault, pg_cron und pg_net von Supabase.
// Dazu die Umbauten aus supabase/. ALT = wie in den Kopien, die noch im SQL Editor liegen können: ohne die Abfrage nach dem neuen Stand.
import fs from 'node:fs';
const lies = (d) => fs.readFileSync(new URL(`../supabase/${d}.sql`, import.meta.url), 'utf8');
export const SQL = {
  E: lies('umbau-erinnerung').replace(/^create extension.*$/gm, '').replace("text := 'HIER-ZEITPLAN-GEHEIMNIS-EINSETZEN'", "text := 'geheim'"),
  C: lies('umbau-challenge'), M: lies('umbau-challenge-mitteilungen'), G: lies('umbau-gewohnheiten'), N: lies('umbau-alle-arten'), B: lies('umbau-boris') };
export const ALT = Object.fromEntries(Object.entries(SQL).map(([k, s]) => [k, s.replace(/do \$wenn\$[\s\S]*?execute \$alt\$([\s\S]*?)\$alt\$;\s*end \$wenn\$;/g, '$1')]));
/** Die Abfrage aus dem Kopf von umbau-alle-arten.sql, so wie Lucas sie ausführt */
export const AKTIV = SQL.N.match(/-- {3}select to_regprocedure[\s\S]*?;/)[0].replace(/^-- {3}/gm, '');
/** Dieselbe Abfrage für umbau-boris.sql */
export const AKTIV_B = SQL.B.match(/-- {3}select \(select count[\s\S]*?zeitplan_da;/)[0].replace(/^-- {3}/gm, '');
export const KONTEN = ['1', '2', '3', '4'].map((z) => `${z.repeat(8)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(4)}-${z.repeat(12)}`);
export const GRUNDLAGE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create table auth.users (id uuid primary key); insert into auth.users values ${KONTEN.map((k) => `('${k}')`).join()};
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  create table public.rauchtage (user_id uuid, datum date, anzahl int, primary key (user_id, datum)); alter table public.rauchtage enable row level security;
  create table public.profile (user_id uuid primary key references auth.users (id) on delete cascade, name text not null);
  create schema vault; create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text);
  create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
  create function vault.create_secret(s text, n text, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
  create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;
  create schema cron; create table cron.job (jobname text primary key, schedule text, command text);
  create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (jobname) do update set schedule = s, command = c; select 1::bigint $$;`;
