-- Bucket exclusivo para imagens institucionais públicas; não altera fotos privadas dos membros.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-publico', 'site-publico', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy site_publico_publicadores_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'site-publico'
  and (storage.foldername(name))[1] = 'fotos'
  and ((public.is_global_user() and public.has_permission('configuracoes.gerenciar'))
    or public.has_permission('comunicacao.gerenciar'))
);
