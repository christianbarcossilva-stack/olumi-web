-- Lo que una copia de la base NO trae (vive fuera de los esquemas public y respaldo) y las apps necesitan.
-- Lo aplica servidor/propio/base/ajustar.sh (copiar.sh lo llama al terminar). Se puede repetir.

-- 1. Permisos de los archivos subidos (fotos, planos, PDF del bucket «archivos»): quién puede verlos, subirlos y borrarlos.
--    La primera carpeta del archivo es la empresa. Son las mismas tres reglas que tenía Supabase.
drop policy if exists archivos_read on storage.objects;
create policy archivos_read on storage.objects for select to authenticated using (
  bucket_id = 'archivos' and (
    public.is_staff(((storage.foldername(name))[1])::uuid)
    or public.client_can_read_file(((storage.foldername(name))[1])::uuid, name)
    or public.sub_can_read_file(((storage.foldername(name))[1])::uuid, name)));

drop policy if exists archivos_insert on storage.objects;
create policy archivos_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'archivos'
  and (public.can_write(((storage.foldername(name))[1])::uuid)
       or ((public.my_client_id(((storage.foldername(name))[1])::uuid) is not null or public.is_sub(((storage.foldername(name))[1])::uuid))
           and public.my_uploads(((storage.foldername(name))[1])::uuid) < 300))
  and public.org_storage_ok(((storage.foldername(name))[1])::uuid));

drop policy if exists archivos_delete on storage.objects;
create policy archivos_delete on storage.objects for delete to authenticated using (
  bucket_id = 'archivos' and public.can_write(((storage.foldername(name))[1])::uuid));

-- 2. Tiempo real: los cambios de los documentos llegan en vivo a las otras pantallas (lo mismo que publicaba Supabase).
do $$ begin
  if to_regclass('public.docs') is not null and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- 3. Limpieza: el historial de las tareas programadas crece sin fin (unas 900 filas por día); quedan 14 días.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname = 'base-limpieza';
    perform cron.schedule('base-limpieza', '23 5 * * *', $c$delete from cron.job_run_details where end_time < now() - interval '14 days'$c$);
  end if;
end $$;
