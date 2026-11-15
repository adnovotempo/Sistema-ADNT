-- Grava ensaio, escala e repertório na mesma transação, mantendo todas as RLS existentes.
create or replace function public.agendar_ensaio_louvor_completo(
  p_congregacao uuid, p_inicio timestamptz, p_fim timestamptz,
  p_observacoes text, p_pessoas uuid[], p_musicas uuid[]
) returns uuid language plpgsql security invoker set search_path = public as $$
declare v_ensaio uuid; v_id uuid; v_ordem integer := 0;
begin
  if not public.has_permission('louvor.gerenciar') or
    not (public.is_global_user() or p_congregacao = public.get_current_user_congregacao()) then
    raise exception 'Acesso não autorizado';
  end if;
  if p_inicio is null or (p_fim is not null and p_fim <= p_inicio) then raise exception 'Período inválido'; end if;
  if coalesce(cardinality(p_pessoas),0) = 0 or coalesce(cardinality(p_musicas),0) = 0 then raise exception 'Selecione integrantes e músicas'; end if;
  if exists(select 1 from unnest(p_pessoas) x where not exists(select 1 from public.louvor_integrantes i where i.pessoa_id = x and i.congregacao_id = p_congregacao and i.ativo)) then raise exception 'Integrante inválido'; end if;
  if exists(select 1 from unnest(p_musicas) x where not exists(select 1 from public.louvor_repertorio r where r.id = x and r.congregacao_id = p_congregacao and r.ativo)) then raise exception 'Música inválida'; end if;
  insert into public.louvor_ensaios(congregacao_id,titulo,inicio,fim,local,observacoes,status)
  values(p_congregacao,'Ensaio do Louvor',p_inicio,p_fim,'Igreja',p_observacoes,'agendado') returning id into v_ensaio;
  insert into public.louvor_escalas(ensaio_id,pessoa_id,funcao)
    select v_ensaio,i.pessoa_id,i.funcao from public.louvor_integrantes i
    where i.congregacao_id=p_congregacao and i.ativo and i.pessoa_id=any(p_pessoas);
  for v_id in select id from unnest(p_musicas) with ordinality as x(id,ord) group by id order by min(ord) loop
    insert into public.louvor_ensaio_repertorio(ensaio_id,repertorio_id,ordem) values(v_ensaio,v_id,v_ordem);
    v_ordem := v_ordem + 1;
  end loop;
  return v_ensaio;
end; $$;
revoke all on function public.agendar_ensaio_louvor_completo(uuid,timestamptz,timestamptz,text,uuid[],uuid[]) from public, anon;
grant execute on function public.agendar_ensaio_louvor_completo(uuid,timestamptz,timestamptz,text,uuid[],uuid[]) to authenticated;
