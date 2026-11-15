-- Diaconato: equipe do cadastro e uma escala por evento da Agenda.
BEGIN;
INSERT INTO public.permissoes(codigo,nome,descricao,modulo) VALUES
 ('diaconato.visualizar','Visualizar diaconato','Consultar obreiros, informações gerais e escalas por evento','diaconato'),
 ('diaconato.gerenciar','Gerenciar diaconato','Gerenciar equipe e montar as escalas do diaconato','diaconato')
ON CONFLICT(codigo) DO NOTHING;
-- Lideranças recebem acesso explicitamente pelo gerenciador existente de permissões.
INSERT INTO public.usuario_permissoes(usuario_id,permissao_id,permitido)
SELECT u.id,p.id,true FROM public.usuarios_sistema u CROSS JOIN public.permissoes p
WHERE u.ativo AND u.role IN ('secretaria_geral','secretaria_congregacao','pastor')
AND p.codigo IN ('diaconato.visualizar','diaconato.gerenciar') ON CONFLICT(usuario_id,permissao_id) DO NOTHING;

CREATE TABLE public.diaconato_integrantes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
 pessoa_id uuid NOT NULL REFERENCES public.pessoas(id),classificacao text NOT NULL DEFAULT 'Obreiro' CHECK(length(trim(classificacao)) BETWEEN 1 AND 80),
 observacoes text NOT NULL DEFAULT '' CHECK(length(observacoes)<=2000),ativo boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(congregacao_id,pessoa_id)
);
CREATE TABLE public.diaconato_escalas(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),evento_id uuid NOT NULL UNIQUE REFERENCES public.agenda_eventos(id) ON DELETE CASCADE,
 observacoes text NOT NULL DEFAULT '' CHECK(length(observacoes)<=2000),status text NOT NULL DEFAULT 'rascunho' CHECK(status IN ('rascunho','definida')),
 versao integer NOT NULL DEFAULT 0,atualizado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.diaconato_funcoes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),escala_id uuid NOT NULL REFERENCES public.diaconato_escalas(id) ON DELETE CASCADE,
 integrante_id uuid REFERENCES public.diaconato_integrantes(id),funcao text NOT NULL CHECK(length(trim(funcao)) BETWEEN 1 AND 120),
 observacoes text NOT NULL DEFAULT '' CHECK(length(observacoes)<=500),ordem integer NOT NULL CHECK(ordem>=0),UNIQUE(escala_id,ordem)
);
CREATE UNIQUE INDEX diaconato_funcao_pessoa_unica ON public.diaconato_funcoes(escala_id,integrante_id,lower(funcao)) WHERE integrante_id IS NOT NULL;
CREATE INDEX diaconato_integrantes_congregacao ON public.diaconato_integrantes(congregacao_id,ativo);

CREATE FUNCTION public.diaconato_acesso(p_congregacao uuid,p_editar boolean DEFAULT false) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE(public.has_permission('diaconato.visualizar') AND (NOT p_editar OR public.has_permission('diaconato.gerenciar'))
 AND (public.is_global_user() OR p_congregacao=public.get_current_user_congregacao()),false) $$;
REVOKE ALL ON FUNCTION public.diaconato_acesso(uuid,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.diaconato_acesso(uuid,boolean) TO authenticated;
CREATE FUNCTION public.diaconato_escala_acesso(p_escala uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.diaconato_escalas s JOIN public.agenda_eventos e ON e.id=s.evento_id WHERE s.id=p_escala AND public.diaconato_acesso(e.congregacao_id)) $$;
REVOKE ALL ON FUNCTION public.diaconato_escala_acesso(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.diaconato_escala_acesso(uuid) TO authenticated;
CREATE FUNCTION public.diaconato_foto_acesso(p_caminho text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.diaconato_integrantes i JOIN public.pessoas p ON p.id=i.pessoa_id AND p.congregacao_id=i.congregacao_id
 WHERE p.foto_url=p_caminho AND public.diaconato_acesso(i.congregacao_id)) $$;
REVOKE ALL ON FUNCTION public.diaconato_foto_acesso(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.diaconato_foto_acesso(text) TO authenticated;
ALTER TABLE public.diaconato_integrantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diaconato_escalas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diaconato_funcoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diaconato_integrantes,public.diaconato_escalas,public.diaconato_funcoes FROM anon,authenticated;
GRANT SELECT ON public.diaconato_integrantes,public.diaconato_escalas,public.diaconato_funcoes TO authenticated;
CREATE POLICY diaconato_integrantes_leitura ON public.diaconato_integrantes FOR SELECT TO authenticated USING(public.diaconato_acesso(congregacao_id));
CREATE POLICY diaconato_escalas_leitura ON public.diaconato_escalas FOR SELECT TO authenticated USING(public.diaconato_escala_acesso(id));
CREATE POLICY diaconato_funcoes_leitura ON public.diaconato_funcoes FOR SELECT TO authenticated USING(public.diaconato_escala_acesso(escala_id));

CREATE FUNCTION public.listar_diaconato(p_congregacao uuid,p_inicio timestamptz,p_fim timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE equipe jsonb; pessoas jsonb; eventos jsonb; escalas jsonb;
BEGIN
 IF NOT public.diaconato_acesso(p_congregacao) THEN RAISE EXCEPTION 'Sem permissão para esta congregação'; END IF;
 IF p_inicio IS NULL OR p_fim IS NULL OR p_fim<=p_inicio OR p_fim-p_inicio>interval '370 days' THEN RAISE EXCEPTION 'Período inválido'; END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'pessoa_id',i.pessoa_id,'classificacao',i.classificacao,'observacoes',i.observacoes,'ativo',i.ativo) ORDER BY i.created_at,i.id),'[]') INTO equipe
 FROM public.diaconato_integrantes i WHERE i.congregacao_id=p_congregacao;
 -- Dados gerais necessários ao módulo; não concede acesso ao cadastro completo ou documentos pessoais.
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',p.id,'nome_completo',p.nome_completo,'foto_url',CASE WHEN i.id IS NOT NULL THEN p.foto_url END,'telefone',CASE WHEN i.id IS NOT NULL THEN p.telefone END,'whatsapp',CASE WHEN i.id IS NOT NULL THEN p.whatsapp END,'email',CASE WHEN i.id IS NOT NULL THEN p.email END,
 'data_nascimento',CASE WHEN i.id IS NOT NULL THEN p.data_nascimento END,'data_batismo',CASE WHEN i.id IS NOT NULL THEN p.data_batismo END,'cargos_eclesiasticos',CASE WHEN i.id IS NOT NULL THEN p.cargos_eclesiasticos END,'status',p.status) ORDER BY p.nome_completo,p.id),'[]') INTO pessoas
 FROM public.pessoas p LEFT JOIN public.diaconato_integrantes i ON i.pessoa_id=p.id AND i.congregacao_id=p_congregacao WHERE p.congregacao_id=p_congregacao AND (p.status='ativo' OR i.id IS NOT NULL);
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',e.id,'titulo',e.titulo,'data_inicio',e.data_inicio,'data_fim',e.data_fim,'dia_inteiro',e.dia_inteiro,'local',e.local,'status',e.status,'tipo',e.tipo) ORDER BY e.data_inicio,e.id),'[]') INTO eventos
 FROM public.agenda_eventos e WHERE e.congregacao_id=p_congregacao AND e.data_inicio>=p_inicio AND e.data_inicio<p_fim;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',s.id,'evento_id',s.evento_id,'status',s.status,'observacoes',s.observacoes,'versao',s.versao,'updated_at',s.updated_at,
 'funcoes',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'integrante_id',f.integrante_id,'funcao',f.funcao,'observacoes',f.observacoes,'ordem',f.ordem) ORDER BY f.ordem) FROM public.diaconato_funcoes f WHERE f.escala_id=s.id),'[]'))),'[]') INTO escalas
 FROM public.diaconato_escalas s JOIN public.agenda_eventos e ON e.id=s.evento_id WHERE e.congregacao_id=p_congregacao AND e.data_inicio>=p_inicio AND e.data_inicio<p_fim;
 RETURN jsonb_build_object('integrantes',equipe,'pessoas',pessoas,'eventos',eventos,'escalas',escalas);
END $$;
REVOKE ALL ON FUNCTION public.listar_diaconato(uuid,timestamptz,timestamptz) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.listar_diaconato(uuid,timestamptz,timestamptz) TO authenticated;

CREATE FUNCTION public.salvar_integrante_diaconato(p_congregacao uuid,p_pessoa uuid,p_classificacao text,p_observacoes text,p_ativo boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rid uuid;
BEGIN
 IF NOT public.diaconato_acesso(p_congregacao,true) THEN RAISE EXCEPTION 'Sem permissão para esta congregação'; END IF;
 IF p_ativo IS NULL OR (NOT EXISTS(SELECT 1 FROM public.pessoas WHERE id=p_pessoa AND congregacao_id=p_congregacao) AND (p_ativo OR NOT EXISTS(SELECT 1 FROM public.diaconato_integrantes WHERE pessoa_id=p_pessoa AND congregacao_id=p_congregacao))) THEN RAISE EXCEPTION 'Pessoa inválida para esta congregação'; END IF;
 INSERT INTO public.diaconato_integrantes(congregacao_id,pessoa_id,classificacao,observacoes,ativo) VALUES(p_congregacao,p_pessoa,trim(p_classificacao),COALESCE(p_observacoes,''),p_ativo)
 ON CONFLICT(congregacao_id,pessoa_id) DO UPDATE SET classificacao=excluded.classificacao,observacoes=excluded.observacoes,ativo=excluded.ativo,updated_at=now() RETURNING id INTO rid;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.salvar_integrante_diaconato(uuid,uuid,text,text,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.salvar_integrante_diaconato(uuid,uuid,text,text,boolean) TO authenticated;

CREATE FUNCTION public.salvar_escala_diaconato(p_evento uuid,p_versao integer,p_status text,p_observacoes text,p_funcoes jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE evento record; escala record; linha jsonb; membro record; rid uuid; pos integer:=0;
BEGIN
 SELECT * INTO evento FROM public.agenda_eventos WHERE id=p_evento FOR UPDATE;
 IF evento.id IS NULL OR NOT public.diaconato_acesso(evento.congregacao_id,true) THEN RAISE EXCEPTION 'Sem permissão para este evento'; END IF;
 IF evento.status='cancelado' THEN RAISE EXCEPTION 'Evento cancelado: a escala está disponível somente para consulta'; END IF;
 IF jsonb_typeof(p_funcoes) IS DISTINCT FROM 'array' OR jsonb_array_length(p_funcoes)>200 THEN RAISE EXCEPTION 'Lista de funções inválida'; END IF;
 SELECT * INTO escala FROM public.diaconato_escalas WHERE evento_id=p_evento FOR UPDATE;
 IF p_versao IS NULL OR p_versao<>COALESCE(escala.versao,0) THEN RAISE EXCEPTION 'Esta escala foi alterada por outra pessoa. Recarregue antes de editar'; END IF;
 IF p_status='definida' AND (jsonb_array_length(p_funcoes)=0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_funcoes) r WHERE NULLIF(r->>'integrante_id','') IS NULL)) THEN RAISE EXCEPTION 'Preencha todos os responsáveis para definir a escala'; END IF;
 -- Valida antes de substituir; integrantes inativos só podem permanecer onde já estavam escalados.
 FOR linha IN SELECT value FROM jsonb_array_elements(p_funcoes) LOOP
  IF NULLIF(linha->>'integrante_id','') IS NOT NULL THEN
   SELECT i.* INTO membro FROM public.diaconato_integrantes i JOIN public.pessoas p ON p.id=i.pessoa_id AND p.congregacao_id=i.congregacao_id
   WHERE i.id=(linha->>'integrante_id')::uuid AND i.congregacao_id=evento.congregacao_id;
   IF membro.id IS NULL OR (NOT membro.ativo AND NOT EXISTS(SELECT 1 FROM public.diaconato_funcoes f WHERE f.escala_id=escala.id AND f.integrante_id=membro.id)) THEN RAISE EXCEPTION 'Selecione um integrante ativo desta congregação'; END IF;
  END IF;
 END LOOP;
 IF escala.id IS NULL THEN
  INSERT INTO public.diaconato_escalas(evento_id) VALUES(p_evento) RETURNING id INTO rid;
 ELSE rid:=escala.id; END IF;
 UPDATE public.diaconato_escalas SET status=p_status,observacoes=COALESCE(p_observacoes,''),versao=versao+1,atualizado_por=auth.uid(),updated_at=now() WHERE id=rid;
 DELETE FROM public.diaconato_funcoes WHERE escala_id=rid;
 FOR linha IN SELECT value FROM jsonb_array_elements(p_funcoes) LOOP
  INSERT INTO public.diaconato_funcoes(escala_id,integrante_id,funcao,observacoes,ordem) VALUES(rid,NULLIF(linha->>'integrante_id','')::uuid,trim(linha->>'funcao'),COALESCE(linha->>'observacoes',''),pos);
  pos:=pos+1;
 END LOOP;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.salvar_escala_diaconato(uuid,integer,text,text,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.salvar_escala_diaconato(uuid,integer,text,text,jsonb) TO authenticated;

CREATE FUNCTION public.proteger_congregacao_evento_diaconato() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.congregacao_id IS DISTINCT FROM OLD.congregacao_id AND EXISTS(SELECT 1 FROM public.diaconato_escalas WHERE evento_id=OLD.id) THEN RAISE EXCEPTION 'Este evento possui uma escala do diaconato e não pode mudar de congregação'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_congregacao_evento_diaconato() FROM public,anon;
CREATE TRIGGER proteger_congregacao_evento_diaconato BEFORE UPDATE OF congregacao_id ON public.agenda_eventos FOR EACH ROW EXECUTE FUNCTION public.proteger_congregacao_evento_diaconato();
-- Permite ler somente fotos de integrantes do próprio módulo/congregação.
CREATE POLICY diaconato_fotos_leitura ON storage.objects FOR SELECT TO authenticated USING(
 bucket_id='pessoas-fotos' AND public.diaconato_foto_acesso(name)
);
NOTIFY pgrst,'reload schema';
COMMIT;
