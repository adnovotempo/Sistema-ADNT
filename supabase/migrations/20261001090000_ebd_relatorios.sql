-- EBD: relatório por aula e chamada transacional, preservando o histórico.
BEGIN;
ALTER TABLE public.ensino_aulas
 ADD COLUMN visitantes integer NOT NULL DEFAULT 0 CHECK (visitantes >= 0),
 ADD COLUMN biblias integer NOT NULL DEFAULT 0 CHECK (biblias >= 0),
 ADD COLUMN revistas integer NOT NULL DEFAULT 0 CHECK (revistas >= 0),
 ADD COLUMN ofertas numeric(12,2) NOT NULL DEFAULT 0 CHECK (ofertas >= 0),
 ADD COLUMN matriculados integer CHECK (matriculados >= 0);

CREATE FUNCTION public.salvar_chamada_ebd(p_aula uuid, p_registros jsonb, p_visitantes integer, p_biblias integer, p_revistas integer, p_ofertas numeric)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_turma uuid; v_data date; v_snapshot integer; v_ids uuid[]; v_expected uuid[];
BEGIN
 IF NOT public.has_permission('ensino.gerenciar') THEN RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE='42501'; END IF;
 SELECT turma_id,data_aula,matriculados INTO v_turma,v_data,v_snapshot FROM public.ensino_aulas WHERE id=p_aula FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Aula não encontrada ou sem acesso.'; END IF;
 IF jsonb_typeof(p_registros) <> 'array' OR p_visitantes < 0 OR p_biblias < 0 OR p_revistas < 0 OR p_ofertas < 0
 OR p_visitantes IS NULL OR p_biblias IS NULL OR p_revistas IS NULL OR p_ofertas IS NULL THEN RAISE EXCEPTION 'Totais inválidos.'; END IF;
 SELECT coalesce(array_agg(m.id ORDER BY m.id),'{}') INTO v_expected FROM public.ensino_matriculas m
 WHERE m.turma_id=v_turma AND ((v_snapshot IS NULL AND m.status='ativa' AND m.data_matricula<=v_data) OR EXISTS(SELECT 1 FROM public.ensino_presencas p WHERE p.aula_id=p_aula AND p.matricula_id=m.id));
 SELECT coalesce(array_agg(x.matricula_id ORDER BY x.matricula_id),'{}') INTO v_ids FROM jsonb_to_recordset(p_registros) AS x(matricula_id uuid,status text,observacoes text);
 IF v_ids IS DISTINCT FROM v_expected THEN RAISE EXCEPTION 'A lista de alunos mudou. Recarregue a chamada.'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_registros) AS x(status text) WHERE status IS NULL OR status NOT IN ('presente','falta','justificada')) THEN RAISE EXCEPTION 'Preencha todas as presenças.'; END IF;
 INSERT INTO public.ensino_presencas(aula_id,matricula_id,status,observacoes)
 SELECT p_aula,x.matricula_id,x.status,x.observacoes FROM jsonb_to_recordset(p_registros) AS x(matricula_id uuid,status text,observacoes text)
 ON CONFLICT(aula_id,matricula_id) DO UPDATE SET status=excluded.status,observacoes=excluded.observacoes;
 UPDATE public.ensino_aulas SET status='realizada',visitantes=p_visitantes,biblias=p_biblias,revistas=p_revistas,ofertas=round(p_ofertas,2),matriculados=cardinality(v_ids) WHERE id=p_aula;
END $$;
REVOKE ALL ON FUNCTION public.salvar_chamada_ebd(uuid,jsonb,integer,integer,integer,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.salvar_chamada_ebd(uuid,jsonb,integer,integer,integer,numeric) TO authenticated;
COMMIT;
