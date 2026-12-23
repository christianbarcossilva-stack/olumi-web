do $$ begin create role authenticator noinherit login; exception when duplicate_object then null; end $$; grant anon, authenticated, service_role to authenticator; alter role service_role bypassrls;
create schema auth; grant usage on schema auth to public;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create table orgs (id uuid primary key, name text); create table members (org_id uuid, user_id uuid, role text, display_name text, email text);
create function is_platform_admin() returns boolean language sql stable security definer as $$ select auth.uid() = '00000000-0000-0000-0000-0000000000c0' $$;
create function mfa_ok() returns boolean language sql stable as $$ select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' or auth.uid() is distinct from '00000000-0000-0000-0000-0000000000a4' $$;
insert into orgs values ('00000000-0000-0000-0000-00000000000a', 'Instalaciones Demo'), ('00000000-0000-0000-0000-00000000000b', 'Oficinas del Sur');
insert into members values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','owner','Laura Gómez','laura@demo.uy'),('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a2','tecnico','Teo Díaz','teo@demo.uy'),('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a5','ventas','Marta Ruiz','marta@demo.uy'),('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a4','admin','Con Código','codigo@demo.uy'),('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b1','owner','Bruno','bruno@sur.uy');
