-- Lo mínimo de la base de cuentas (GoTrue) y de PostgREST para probar seguridad-1.66.sql y mfa-datos-1.66.sql en un Postgres vacío.
-- Las columnas de auth.sessions son las de la base de cuentas que usa Supabase (con user_agent, ip y refreshed_at).
do $$ begin create role anon nologin; create role authenticated nologin; create role service_role nologin; create role authenticator noinherit login; exception when duplicate_object then null; end $$;
grant anon, authenticated, service_role to authenticator;
create schema auth; create schema extensions; create schema net;
create type auth.aal_level as enum ('aal1','aal2','aal3');
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, status text, created_at timestamptz default now());
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, created_at timestamptz default now(), updated_at timestamptz default now(), factor_id uuid, aal auth.aal_level, not_after timestamptz, refreshed_at timestamp, user_agent text, ip inet, tag text);
create table auth.refresh_tokens (id bigserial primary key, session_id uuid references auth.sessions on delete cascade, token text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create table net.llamadas (id serial, url text, body jsonb);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.llamadas (url, body) values (url, body) returning id $$;
grant usage on schema auth, net, extensions to authenticated, anon, service_role;
grant usage on schema public to authenticated, anon, service_role;
create schema storage; create table storage.objects (id int); alter table storage.objects enable row level security;
create table public.docs (id int, org text); alter table public.docs enable row level security;
create policy ver on public.docs for select to authenticated using (true); grant select on public.docs to authenticated;
insert into public.docs values (1, 'x');
