-- Comunicação também publica conteúdo institucional público.
alter table public.site_conteudo
  add column if not exists missoes_fotos jsonb not null default '[]'::jsonb check (jsonb_typeof(missoes_fotos) = 'array'),
  add column if not exists missoes_videos jsonb not null default '[]'::jsonb check (jsonb_typeof(missoes_videos) = 'array');
drop policy if exists site_conteudo_editar on public.site_conteudo;
create policy site_conteudo_editar on public.site_conteudo for update to authenticated
using ((public.is_global_user() and public.has_permission('configuracoes.gerenciar')) or public.has_permission('comunicacao.gerenciar'))
with check ((public.is_global_user() and public.has_permission('configuracoes.gerenciar')) or public.has_permission('comunicacao.gerenciar'));
