BEGIN;
INSERT INTO public.permissoes(codigo,nome,descricao,modulo) VALUES ('relatorios.geral','Relatório geral da igreja','Consultar indicadores consolidados de membros e assiduidade','relatorios') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO public.usuario_permissoes(usuario_id,permissao_id,permitido)
SELECT u.id,p.id,true FROM public.usuarios_sistema u CROSS JOIN public.permissoes p WHERE u.ativo AND u.role IN ('secretaria_geral','secretaria_congregacao','pastor') AND p.codigo IN ('relatorios.visualizar','relatorios.geral') ON CONFLICT(usuario_id,permissao_id) DO NOTHING;

CREATE TABLE public.membros_historico (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, pessoa_id uuid NOT NULL,
 congregacao_id uuid NOT NULL, status text NOT NULL, registrado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX membros_historico_pessoa_data ON public.membros_historico(pessoa_id,registrado_em DESC,id DESC);
CREATE TABLE public.relatorios_marcos (codigo text PRIMARY KEY,inicio timestamptz NOT NULL DEFAULT now());
INSERT INTO public.relatorios_marcos(codigo) VALUES('historico_membros');
INSERT INTO public.membros_historico(pessoa_id,congregacao_id,status) SELECT id,congregacao_id,status::text FROM public.pessoas;
ALTER TABLE public.membros_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relatorios_marcos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.membros_historico,public.relatorios_marcos FROM public,anon,authenticated;
CREATE FUNCTION public.registrar_historico_membro() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' THEN INSERT INTO public.membros_historico(pessoa_id,congregacao_id,status) VALUES(OLD.id,OLD.congregacao_id,'excluido'); RETURN OLD; END IF;
 IF TG_OP='INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.congregacao_id IS DISTINCT FROM OLD.congregacao_id THEN
  INSERT INTO public.membros_historico(pessoa_id,congregacao_id,status) VALUES(NEW.id,NEW.congregacao_id,NEW.status::text);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.registrar_historico_membro() FROM public,anon,authenticated;
CREATE TRIGGER historico_membros AFTER INSERT OR UPDATE OR DELETE ON public.pessoas FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_membro();

ALTER TABLE public.louvor_escalas ADD COLUMN presenca text CHECK(presenca IN ('presente','falta','justificada'));
ALTER TABLE public.coral_escalas ADD COLUMN presenca text CHECK(presenca IN ('presente','falta','justificada'));
CREATE FUNCTION public.salvar_chamada_ensaio(p_modulo text,p_ensaio uuid,p_registros jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; inicio timestamptz; situacao text; linha jsonb; tabela text; total integer; alterados integer;
BEGIN
 IF p_modulo NOT IN ('louvor','coral') THEN RAISE EXCEPTION 'Módulo inválido'; END IF;
 IF NOT public.has_permission(p_modulo||'.gerenciar') THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
 tabela:=p_modulo||'_escalas';
 EXECUTE format('SELECT congregacao_id,inicio,status FROM public.%I WHERE id=$1 FOR UPDATE',p_modulo||'_ensaios') INTO cid,inicio,situacao USING p_ensaio;
 IF cid IS NULL OR (NOT public.is_global_user() AND cid IS DISTINCT FROM public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
 IF inicio>now() OR situacao='cancelado' THEN RAISE EXCEPTION 'A chamada só pode ser feita após o início de um evento não cancelado'; END IF;
 IF jsonb_typeof(p_registros) IS DISTINCT FROM 'array' OR jsonb_array_length(p_registros)>500 THEN RAISE EXCEPTION 'Chamada inválida'; END IF;
 EXECUTE format('SELECT count(DISTINCT pessoa_id) FROM public.%I WHERE ensaio_id=$1',tabela) INTO total USING p_ensaio;
 IF total=0 OR total<>(SELECT count(DISTINCT r->>'pessoa_id') FROM jsonb_array_elements(p_registros) r) OR total<>jsonb_array_length(p_registros) THEN RAISE EXCEPTION 'Preencha a chamada de todos os integrantes escalados'; END IF;
 FOR linha IN SELECT value FROM jsonb_array_elements(p_registros) LOOP
  IF COALESCE(linha->>'presenca','') NOT IN ('presente','falta','justificada') THEN RAISE EXCEPTION 'Preencha a chamada de todos os integrantes escalados'; END IF;
  EXECUTE format('UPDATE public.%I SET presenca=$1 WHERE ensaio_id=$2 AND pessoa_id=$3',tabela) USING linha->>'presenca',p_ensaio,(linha->>'pessoa_id')::uuid;
  GET DIAGNOSTICS alterados=ROW_COUNT;
  IF alterados=0 THEN RAISE EXCEPTION 'Integrante não escalado'; END IF;
 END LOOP;
 EXECUTE format('UPDATE public.%I SET status=''realizado'' WHERE id=$1',p_modulo||'_ensaios') USING p_ensaio;
END $$;
REVOKE ALL ON FUNCTION public.salvar_chamada_ensaio(text,uuid,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.salvar_chamada_ensaio(text,uuid,jsonb) TO authenticated;

CREATE FUNCTION public.relatorio_geral_igreja(p_congregacao uuid,p_inicio date,p_fim date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; marco timestamptz; inicio_ts timestamptz; fim_ts timestamptz; atual jsonb; serie jsonb; frequencia jsonb; total_inicio integer; total_fim integer; novos integer; visitantes integer;
BEGIN
 IF NOT public.has_permission('relatorios.visualizar') OR NOT public.has_permission('relatorios.geral') THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
 cid:=CASE WHEN public.is_global_user() THEN p_congregacao ELSE public.get_current_user_congregacao() END;
 IF NOT public.is_global_user() AND (cid IS NULL OR (p_congregacao IS NOT NULL AND p_congregacao<>cid)) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
 IF p_inicio IS NULL OR p_fim IS NULL OR p_fim<p_inicio OR p_fim-p_inicio>366 THEN RAISE EXCEPTION 'Período inválido'; END IF;
 inicio_ts:=p_inicio::timestamp AT TIME ZONE 'America/Sao_Paulo';
 fim_ts:=LEAST((p_fim+1)::timestamp AT TIME ZONE 'America/Sao_Paulo',now());
 SELECT inicio INTO marco FROM public.relatorios_marcos WHERE codigo='historico_membros';
 SELECT jsonb_build_object('ativos',count(*) FILTER(WHERE status='ativo'),'inativos',count(*) FILTER(WHERE status='inativo'),'transferidos',count(*) FILTER(WHERE status='transferido'),'falecidos',count(*) FILTER(WHERE status='falecido')) INTO atual FROM public.pessoas WHERE cid IS NULL OR congregacao_id=cid;
 SELECT count(*) INTO novos FROM public.pessoas WHERE (cid IS NULL OR congregacao_id=cid) AND data_cadastro BETWEEN p_inicio AND LEAST(p_fim,(now() AT TIME ZONE 'America/Sao_Paulo')::date);
 SELECT count(*) INTO visitantes FROM public.pre_cadastros_visitantes WHERE (cid IS NULL OR congregacao_id=cid) AND visita_em>=inicio_ts AND visita_em<fim_ts;
 IF inicio_ts>=marco AND inicio_ts<=now() THEN
  SELECT count(*) INTO total_inicio FROM (SELECT DISTINCT ON(pessoa_id) congregacao_id,status FROM public.membros_historico WHERE registrado_em<inicio_ts ORDER BY pessoa_id,registrado_em DESC,id DESC) h WHERE h.status='ativo' AND (cid IS NULL OR h.congregacao_id=cid);
 END IF;
 IF fim_ts>=marco THEN
  SELECT count(*) INTO total_fim FROM (SELECT DISTINCT ON(pessoa_id) congregacao_id,status FROM public.membros_historico WHERE registrado_em<=fim_ts ORDER BY pessoa_id,registrado_em DESC,id DESC) h WHERE h.status='ativo' AND (cid IS NULL OR h.congregacao_id=cid);
 END IF;
 WITH meses AS (SELECT generate_series(date_trunc('month',p_inicio::timestamp),date_trunc('month',p_fim::timestamp),interval '1 month')::date mes)
 SELECT COALESCE(jsonb_agg(jsonb_build_object('mes',mes,'novos',(SELECT count(*) FROM public.pessoas p WHERE (cid IS NULL OR p.congregacao_id=cid) AND p.data_cadastro>=GREATEST(mes,p_inicio) AND p.data_cadastro<LEAST((mes+interval '1 month')::date,p_fim+1) AND p.data_cadastro<=(now() AT TIME ZONE 'America/Sao_Paulo')::date),
 'ativos',CASE WHEN LEAST((mes+interval '1 month')::timestamp AT TIME ZONE 'America/Sao_Paulo',fim_ts)>=marco AND mes<=(now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
 (SELECT count(*) FROM (SELECT DISTINCT ON(pessoa_id) congregacao_id,status FROM public.membros_historico WHERE registrado_em<=LEAST((mes+interval '1 month')::timestamp AT TIME ZONE 'America/Sao_Paulo',fim_ts) ORDER BY pessoa_id,registrado_em DESC,id DESC) h WHERE h.status='ativo' AND (cid IS NULL OR h.congregacao_id=cid)) END) ORDER BY mes),'[]') INTO serie FROM meses;

 WITH registros AS (
 SELECT 'EBD'::text atividade,a.id evento,p.matricula_id::text pessoa,p.status presenca FROM public.ensino_aulas a JOIN public.ensino_turmas t ON t.id=a.turma_id
CROSS JOIN LATERAL (
SELECT ep.matricula_id,ep.status FROM public.ensino_presencas ep WHERE ep.aula_id=a.id
UNION ALL SELECT NULL::uuid,NULL::text FROM generate_series(1,GREATEST(COALESCE(a.matriculados,(SELECT count(*)::integer FROM public.ensino_matriculas m WHERE m.turma_id=a.turma_id AND m.status='ativa' AND m.data_matricula<=a.data_aula))-(SELECT count(*)::integer FROM public.ensino_presencas ep WHERE ep.aula_id=a.id),0))
) p
 WHERE t.tipo='ebd' AND a.status='realizada' AND a.data_aula BETWEEN p_inicio AND LEAST(p_fim,(now() AT TIME ZONE 'America/Sao_Paulo')::date) AND (cid IS NULL OR t.congregacao_id=cid)
 UNION ALL
 SELECT 'Louvor',e.id,s.pessoa_id::text, min(s.presenca) FROM public.louvor_ensaios e LEFT JOIN public.louvor_escalas s ON s.ensaio_id=e.id WHERE e.status<>'cancelado' AND e.inicio>=inicio_ts AND e.inicio<fim_ts AND (cid IS NULL OR e.congregacao_id=cid) GROUP BY e.id,s.pessoa_id
 UNION ALL
 SELECT 'Coral',e.id,s.pessoa_id::text,min(s.presenca) FROM public.coral_ensaios e LEFT JOIN public.coral_escalas s ON s.ensaio_id=e.id WHERE e.tipo='ensaio' AND e.status<>'cancelado' AND e.inicio>=inicio_ts AND e.inicio<fim_ts AND (cid IS NULL OR e.congregacao_id=cid) GROUP BY e.id,s.pessoa_id
 ), atividades AS (SELECT unnest(ARRAY['EBD','Louvor','Coral']) atividade)
 SELECT jsonb_agg(jsonb_build_object('atividade',a.atividade,'eventos',(SELECT count(DISTINCT evento) FROM registros r WHERE r.atividade=a.atividade),
 'presentes',(SELECT count(*) FROM registros r WHERE r.atividade=a.atividade AND presenca='presente'),
 'faltas',(SELECT count(*) FROM registros r WHERE r.atividade=a.atividade AND presenca='falta'),
 'justificadas',(SELECT count(*) FROM registros r WHERE r.atividade=a.atividade AND presenca='justificada'),
 'pendentes',(SELECT count(*) FROM registros r WHERE r.atividade=a.atividade AND presenca IS NULL))) INTO frequencia FROM atividades a;
 RETURN jsonb_build_object('atual',atual,'novos',novos,'visitantes',visitantes,'ativos_inicio',total_inicio,'ativos_fim',total_fim,'historico_desde',marco,'serie',serie,'frequencia',frequencia,'gerado_em',now());
END $$;
REVOKE ALL ON FUNCTION public.relatorio_geral_igreja(uuid,date,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.relatorio_geral_igreja(uuid,date,date) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
