-- lo mínimo de Supabase y de Olumi que piden las migraciones de Ondi (inventado, solo para la prueba)
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create extension pgcrypto schema extensions;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('prueba.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create function auth.role() returns text language sql stable as $$ select 'authenticated' $$;
create table public.orgs (id uuid primary key, name text, plan text, join_code text, data jsonb default '{}', created_at timestamptz default now());
create table public.members (org_id uuid, user_id uuid, role text, display_name text, email text, created_at timestamptz default now(), primary key (org_id, user_id));
create table public.docs (org_id uuid, col text, id text, data jsonb, updated_at timestamptz, primary key (org_id, col, id));
create schema net; create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 1000) returns bigint language sql as $$ select 1::bigint $$;
create schema cron; create table cron.job (jobid serial, jobname text, schedule text, command text);
create function cron.schedule(n text, c text, q text) returns bigint language sql as $$ insert into cron.job (jobname, schedule, command) values (n, c, q) returning jobid::bigint $$;
create function cron.unschedule(n text) returns boolean language sql as $$ delete from cron.job where jobname = n returning true $$;
create function cron.unschedule(n int) returns boolean language sql as $$ delete from cron.job where jobid = n returning true $$;
