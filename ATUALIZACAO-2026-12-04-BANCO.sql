-- Atualização do banco de 04/12/2026: liderança pelo Portal do Membro.
-- Cole tudo no SQL Editor do Supabase e execute uma única vez.

/*
# Liderança pelo Portal do Membro

Líder do Louvor, maestro do Coral, professor e secretário da classe da EBD e
líderes de departamento gerenciam o próprio grupo pelo Portal, sem conta
administrativa. As políticas novas valem só para o grupo de cada um e se somam
às já existentes da secretaria.
*/

BEGIN;

ALTER TABLE public.ensino_turmas ADD COLUMN IF NOT EXISTS secretario_pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL;

-- ------------------------------------------------------------------ quem lidera
CREATE OR REPLACE FUNCTION public.lidera_louvor(p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.louvor_integrantes i
    WHERE i.congregacao_id = p_congregacao AND i.ativo AND i.funcao = 'Líder' AND i.pessoa_id = public.get_current_member_person_id());
$$;
CREATE OR REPLACE FUNCTION public.lidera_coral(p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.coral_configuracoes c
    WHERE c.congregacao_id = p_congregacao AND c.maestro_id = public.get_current_member_person_id());
$$;
CREATE OR REPLACE FUNCTION public.lidera_turma(p_turma uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.ensino_turmas t
    WHERE t.id = p_turma AND public.get_current_member_person_id() IN (t.professor_pessoa_id, t.secretario_pessoa_id));
$$;
CREATE OR REPLACE FUNCTION public.lidera_departamento(p_departamento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.departamento_lideranca l
    WHERE l.departamento_id = p_departamento AND l.ativo AND l.funcao IN ('Líder', 'Vice-líder') AND l.pessoa_id = public.get_current_member_person_id());
$$;
CREATE OR REPLACE FUNCTION public.ministerio_pode_gerenciar(p_modulo text, p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_modulo IN ('louvor', 'coral') AND (
    (public.has_permission(p_modulo || '.gerenciar') AND (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()))
    OR (p_modulo = 'louvor' AND public.lidera_louvor(p_congregacao))
    OR (p_modulo = 'coral' AND public.lidera_coral(p_congregacao)));
$$;
REVOKE ALL ON FUNCTION public.lidera_louvor(uuid), public.lidera_coral(uuid), public.lidera_turma(uuid), public.lidera_departamento(uuid), public.ministerio_pode_gerenciar(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lidera_louvor(uuid), public.lidera_coral(uuid), public.lidera_turma(uuid), public.lidera_departamento(uuid), public.ministerio_pode_gerenciar(text, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.coral_pode_gerenciar(p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (public.has_permission('coral.gerenciar') AND
    (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()))
    OR public.lidera_coral(p_congregacao);
$$;

-- O que o membro lidera, para montar a aba Liderança do Portal.
CREATE OR REPLACE FUNCTION public.minhas_liderancas()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH eu AS (SELECT public.get_current_member_person_id() AS pessoa)
  SELECT COALESCE(jsonb_agg(item ORDER BY item->>'tipo', item->>'nome'), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('tipo', 'louvor', 'id', i.congregacao_id, 'nome', 'Louvor', 'congregacao_id', i.congregacao_id, 'papel', 'Líder')
      FROM public.louvor_integrantes i, eu WHERE i.pessoa_id = eu.pessoa AND i.ativo AND i.funcao = 'Líder'
    UNION ALL
    SELECT jsonb_build_object('tipo', 'coral', 'id', c.congregacao_id, 'nome', 'Coral', 'congregacao_id', c.congregacao_id, 'papel', 'Maestro')
      FROM public.coral_configuracoes c, eu WHERE c.maestro_id = eu.pessoa
    UNION ALL
    SELECT jsonb_build_object('tipo', 'turma', 'id', t.id, 'nome', t.nome, 'congregacao_id', t.congregacao_id,
        'papel', CASE WHEN t.professor_pessoa_id = eu.pessoa THEN 'Professor(a)' ELSE 'Secretário(a)' END)
      FROM public.ensino_turmas t, eu WHERE eu.pessoa IN (t.professor_pessoa_id, t.secretario_pessoa_id) AND t.status IN ('planejada', 'ativa')
    UNION ALL
    SELECT jsonb_build_object('tipo', 'departamento', 'id', d.id, 'nome', d.nome, 'congregacao_id', d.congregacao_id, 'papel', l.funcao)
      FROM public.departamento_lideranca l JOIN public.departamentos d ON d.id = l.departamento_id AND d.ativo, eu
      WHERE l.pessoa_id = eu.pessoa AND l.ativo AND l.funcao IN ('Líder', 'Vice-líder')
  ) x(item) WHERE (SELECT pessoa FROM eu) IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.minhas_liderancas() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minhas_liderancas() TO authenticated;

-- Pessoas para escolher em listas: só nome e situação, para quem cuida de um grupo.
CREATE OR REPLACE FUNCTION public.listar_pessoas_selecao(p_congregacao uuid DEFAULT NULL)
RETURNS TABLE (id uuid, congregacao_id uuid, nome_completo text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.congregacao_id, p.nome_completo, p.status::text FROM public.pessoas p
  WHERE p.status = 'ativo' AND (
    (public.has_permission('pessoas.visualizar') AND (p_congregacao IS NULL OR p.congregacao_id = p_congregacao)
      AND (public.is_global_user() OR p.congregacao_id = public.get_current_user_congregacao()))
    OR (p.congregacao_id = p_congregacao AND (public.lidera_louvor(p_congregacao) OR public.lidera_coral(p_congregacao)
      OR EXISTS (SELECT 1 FROM public.ensino_turmas t WHERE t.congregacao_id = p_congregacao AND public.lidera_turma(t.id))
      OR EXISTS (SELECT 1 FROM public.departamentos d WHERE d.congregacao_id = p_congregacao AND public.lidera_departamento(d.id))))
  ) ORDER BY p.nome_completo LIMIT 2000;
$$;
REVOKE ALL ON FUNCTION public.listar_pessoas_selecao(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_pessoas_selecao(uuid) TO authenticated;

-- O líder enxerga o cadastro só de quem está no grupo que ele lidera.
CREATE OR REPLACE FUNCTION public.pessoa_visivel_para_lider(p_pessoa uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.get_current_member_person_id() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.louvor_integrantes i WHERE i.pessoa_id = p_pessoa AND public.lidera_louvor(i.congregacao_id))
    OR EXISTS (SELECT 1 FROM public.coral_integrantes i WHERE i.pessoa_id = p_pessoa AND public.lidera_coral(i.congregacao_id))
    OR EXISTS (SELECT 1 FROM public.ensino_matriculas m WHERE m.pessoa_id = p_pessoa AND public.lidera_turma(m.turma_id))
    OR EXISTS (SELECT 1 FROM public.pessoa_departamentos d WHERE d.pessoa_id = p_pessoa AND d.ativo AND public.lidera_departamento(d.departamento_id)));
$$;
REVOKE ALL ON FUNCTION public.pessoa_visivel_para_lider(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pessoa_visivel_para_lider(uuid) TO authenticated;
DROP POLICY IF EXISTS pessoas_select_lider_portal ON public.pessoas;
CREATE POLICY pessoas_select_lider_portal ON public.pessoas FOR SELECT TO authenticated USING (public.pessoa_visivel_para_lider(id));

-- ------------------------------------------------------------ Louvor e Coral
DROP POLICY IF EXISTS louvor_ensaios_lider_portal ON public.louvor_ensaios;
CREATE POLICY louvor_ensaios_lider_portal ON public.louvor_ensaios FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('louvor', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('louvor', congregacao_id));
DROP POLICY IF EXISTS louvor_escalas_lider_portal ON public.louvor_escalas;
CREATE POLICY louvor_escalas_lider_portal ON public.louvor_escalas FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('louvor', e.congregacao_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('louvor', e.congregacao_id)));
DROP POLICY IF EXISTS louvor_integrantes_lider_portal ON public.louvor_integrantes;
CREATE POLICY louvor_integrantes_lider_portal ON public.louvor_integrantes FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('louvor', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('louvor', congregacao_id) AND EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = pessoa_id AND p.congregacao_id = louvor_integrantes.congregacao_id));
DROP POLICY IF EXISTS coral_ensaios_lider_portal ON public.coral_ensaios;
CREATE POLICY coral_ensaios_lider_portal ON public.coral_ensaios FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('coral', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('coral', congregacao_id));
DROP POLICY IF EXISTS coral_escalas_lider_portal ON public.coral_escalas;
CREATE POLICY coral_escalas_lider_portal ON public.coral_escalas FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('coral', e.congregacao_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('coral', e.congregacao_id)));
DROP POLICY IF EXISTS coral_integrantes_lider_portal ON public.coral_integrantes;
CREATE POLICY coral_integrantes_lider_portal ON public.coral_integrantes FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('coral', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('coral', congregacao_id) AND EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = pessoa_id AND p.congregacao_id = coral_integrantes.congregacao_id));
DROP POLICY IF EXISTS louvor_repertorio_lider_portal ON public.louvor_repertorio;
CREATE POLICY louvor_repertorio_lider_portal ON public.louvor_repertorio FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('louvor', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('louvor', congregacao_id));
DROP POLICY IF EXISTS louvor_ensaio_repertorio_lider_portal ON public.louvor_ensaio_repertorio;
CREATE POLICY louvor_ensaio_repertorio_lider_portal ON public.louvor_ensaio_repertorio FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('louvor', e.congregacao_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('louvor', e.congregacao_id)));
DROP POLICY IF EXISTS coral_hinos_lider_portal ON public.coral_hinos;
CREATE POLICY coral_hinos_lider_portal ON public.coral_hinos FOR ALL TO authenticated USING (public.ministerio_pode_gerenciar('coral', congregacao_id)) WITH CHECK (public.ministerio_pode_gerenciar('coral', congregacao_id));
DROP POLICY IF EXISTS coral_ensaio_hinos_lider_portal ON public.coral_ensaio_hinos;
CREATE POLICY coral_ensaio_hinos_lider_portal ON public.coral_ensaio_hinos FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('coral', e.congregacao_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = ensaio_id AND public.ministerio_pode_gerenciar('coral', e.congregacao_id)));
DROP POLICY IF EXISTS coral_configuracoes_lider_portal ON public.coral_configuracoes;
CREATE POLICY coral_configuracoes_lider_portal ON public.coral_configuracoes FOR SELECT TO authenticated USING (public.lidera_coral(congregacao_id));

-- Mantém o maestro fora da troca de maestro, mesmo pelo Portal.
DROP POLICY IF EXISTS coral_integrantes_lider_portal ON public.coral_integrantes;
CREATE POLICY coral_integrantes_lider_portal ON public.coral_integrantes FOR ALL TO authenticated
  USING (public.ministerio_pode_gerenciar('coral', congregacao_id) AND funcao <> 'Maestro')
  WITH CHECK (public.ministerio_pode_gerenciar('coral', congregacao_id) AND EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = pessoa_id AND p.congregacao_id = coral_integrantes.congregacao_id) AND funcao <> 'Maestro');

CREATE OR REPLACE FUNCTION public.ministerio_pode_gerir_pessoa_lider(p_pessoa uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.louvor_integrantes i WHERE i.pessoa_id = p_pessoa AND i.ativo AND public.lidera_louvor(i.congregacao_id))
      OR EXISTS (SELECT 1 FROM public.coral_integrantes i WHERE i.pessoa_id = p_pessoa AND i.ativo AND public.lidera_coral(i.congregacao_id));
$$;
REVOKE ALL ON FUNCTION public.ministerio_pode_gerir_pessoa_lider(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ministerio_pode_gerir_pessoa_lider(uuid) TO authenticated;
DROP POLICY IF EXISTS ministerio_indisponibilidades_lider ON public.ministerio_indisponibilidades;
CREATE POLICY ministerio_indisponibilidades_lider ON public.ministerio_indisponibilidades FOR ALL TO authenticated
  USING (public.ministerio_pode_gerir_pessoa_lider(pessoa_id)) WITH CHECK (public.ministerio_pode_gerir_pessoa_lider(pessoa_id));

CREATE OR REPLACE FUNCTION public.salvar_escala_ministerio(p_modulo text, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid := NULLIF(p_dados->>'id', '')::uuid;
  v_congregacao uuid := (p_dados->>'congregacao_id')::uuid;
  v_inicio timestamptz := (p_dados->>'inicio')::timestamptz;
  v_fim timestamptz := NULLIF(p_dados->>'fim', '')::timestamptz;
  v_anterior timestamptz;
  v_datas jsonb := COALESCE(p_dados->'proximas', '[]'::jsonb);
  v_serie uuid;
  v_item text;
  v_ensaio_col text := 'ensaio_id';
  v_musicas_tabela text;
  v_musicas_col text;
BEGIN
  IF p_modulo = 'louvor' THEN v_musicas_tabela := 'louvor_ensaio_repertorio'; v_musicas_col := 'repertorio_id'; v_item := 'louvor_repertorio';
  ELSIF p_modulo = 'coral' THEN v_musicas_tabela := 'coral_ensaio_hinos'; v_musicas_col := 'hino_id'; v_item := 'coral_hinos';
  ELSE RAISE EXCEPTION 'Módulo inválido.'; END IF;
  IF NOT public.ministerio_pode_gerenciar(p_modulo, v_congregacao) THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  IF v_inicio IS NULL OR v_fim <= v_inicio THEN RAISE EXCEPTION 'Confira o início e o término.'; END IF;
  IF jsonb_array_length(v_datas) > 26 THEN RAISE EXCEPTION 'Repita em no máximo 26 datas.'; END IF;

  IF v_id IS NULL THEN
    IF jsonb_array_length(v_datas) > 0 THEN v_serie := gen_random_uuid(); END IF;
    EXECUTE format('INSERT INTO public.%I (congregacao_id, tipo, titulo, inicio, fim, local, observacoes, roteiro, serie_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id', p_modulo || '_ensaios') INTO v_id
      USING v_congregacao, p_dados->>'tipo', trim(p_dados->>'titulo'), v_inicio, v_fim, NULLIF(trim(p_dados->>'local'), ''),
        NULLIF(trim(p_dados->>'observacoes'), ''), COALESCE(p_dados->'roteiro', '[]'::jsonb), v_serie;
    -- As próximas datas da série nascem sem equipe: o líder define cada uma.
    EXECUTE format('INSERT INTO public.%I (congregacao_id, tipo, titulo, inicio, fim, local, roteiro, serie_id)
      SELECT $1, $2, $3, d.inicio, d.fim, $4, $5, $6 FROM jsonb_to_recordset($7) AS d(inicio timestamptz, fim timestamptz)', p_modulo || '_ensaios')
      USING v_congregacao, p_dados->>'tipo', trim(p_dados->>'titulo'), NULLIF(trim(p_dados->>'local'), ''),
        COALESCE(p_dados->'roteiro', '[]'::jsonb), v_serie, v_datas;
  ELSE
    EXECUTE format('SELECT inicio FROM public.%I WHERE id = $1 AND congregacao_id = $2 FOR UPDATE', p_modulo || '_ensaios') INTO v_anterior USING v_id, v_congregacao;
    IF v_anterior IS NULL THEN RAISE EXCEPTION 'Escala não encontrada.'; END IF;
    EXECUTE format('UPDATE public.%I SET tipo = $2, titulo = $3, inicio = $4, fim = $5, local = $6, observacoes = $7, roteiro = $8 WHERE id = $1', p_modulo || '_ensaios')
      USING v_id, p_dados->>'tipo', trim(p_dados->>'titulo'), v_inicio, v_fim, NULLIF(trim(p_dados->>'local'), ''),
        NULLIF(trim(p_dados->>'observacoes'), ''), COALESCE(p_dados->'roteiro', '[]'::jsonb);
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(COALESCE(p_dados->'pessoas', '[]'::jsonb)) AS x(pessoa_id uuid)
    WHERE (p_modulo = 'louvor' AND NOT EXISTS (SELECT 1 FROM public.louvor_integrantes i WHERE i.pessoa_id = x.pessoa_id AND i.congregacao_id = v_congregacao))
       OR (p_modulo = 'coral' AND NOT EXISTS (SELECT 1 FROM public.coral_integrantes i WHERE i.pessoa_id = x.pessoa_id AND i.congregacao_id = v_congregacao))
  ) THEN RAISE EXCEPTION 'Há pessoas que não fazem parte da equipe.'; END IF;

  -- Mantém a resposta de quem continua na mesma função; mudou o horário, pergunta de novo.
  EXECUTE format('DELETE FROM public.%I e WHERE e.%I = $1 AND NOT EXISTS (
      SELECT 1 FROM jsonb_to_recordset($2) AS x(pessoa_id uuid, funcao text) WHERE x.pessoa_id = e.pessoa_id AND trim(x.funcao) = e.funcao)', p_modulo || '_escalas', v_ensaio_col)
    USING v_id, COALESCE(p_dados->'pessoas', '[]'::jsonb);
  EXECUTE format('INSERT INTO public.%I (ensaio_id, pessoa_id, funcao)
      SELECT DISTINCT $1, x.pessoa_id, trim(x.funcao) FROM jsonb_to_recordset($2) AS x(pessoa_id uuid, funcao text)
      ON CONFLICT (ensaio_id, pessoa_id, funcao) DO NOTHING', p_modulo || '_escalas')
    USING v_id, COALESCE(p_dados->'pessoas', '[]'::jsonb);
  IF v_anterior IS NOT NULL AND v_anterior <> v_inicio THEN
    EXECUTE format('UPDATE public.%I SET resposta = ''pendente'', motivo_recusa = NULL, confirmado = false WHERE ensaio_id = $1', p_modulo || '_escalas') USING v_id;
  END IF;

  EXECUTE format('DELETE FROM public.%I WHERE ensaio_id = $1', v_musicas_tabela) USING v_id;
  EXECUTE format('INSERT INTO public.%I (ensaio_id, %I, ordem, tom)
      SELECT $1, m.id, (x.n - 1)::integer, NULLIF(trim(x.item->>''tom''), '''')
      FROM jsonb_array_elements($2) WITH ORDINALITY AS x(item, n)
      JOIN public.%I m ON m.id = (x.item->>''id'')::uuid AND m.congregacao_id = $3', v_musicas_tabela, v_musicas_col, v_item)
    USING v_id, COALESCE(p_dados->'musicas', '[]'::jsonb), v_congregacao;
  RETURN v_id;
END;
$$;
CREATE OR REPLACE FUNCTION public.notificar_escala_ministerio(p_modulo text, p_ensaio uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  IF p_modulo NOT IN ('louvor', 'coral') OR NOT EXISTS (
    SELECT 1 FROM public.ministerio_escalas_interna s WHERE s.modulo = p_modulo AND s.ensaio_id = p_ensaio AND public.ministerio_pode_gerenciar(p_modulo, s.congregacao_id)
  ) THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id, 'Você está na escala ' || CASE p_modulo WHEN 'louvor' THEN 'do Louvor' ELSE 'do Coral' END,
    min(s.titulo) || ' — ' || to_char(min(s.inicio) AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || COALESCE(' · ' || min(s.local), '')
      || E'\nFunção: ' || string_agg(s.funcao, ', ' ORDER BY s.funcao) || E'\nConfirme sua presença no Portal do Membro.',
    'aviso', '/membro?aba=canal&canal=' || p_modulo, 'escala-' || p_modulo || '-' || p_ensaio::text || '-' || pm.auth_user_id::text
  FROM public.ministerio_escalas_interna s
  JOIN public.portal_membros pm ON pm.pessoa_id = s.pessoa_id AND pm.ativo
  WHERE s.modulo = p_modulo AND s.ensaio_id = p_ensaio AND s.status = 'agendado' AND s.resposta <> 'recusado'
  GROUP BY pm.auth_user_id
  ON CONFLICT (chave_unica) DO UPDATE SET titulo = EXCLUDED.titulo, mensagem = EXCLUDED.mensagem, lida_em = NULL, push_enviado_em = NULL, created_at = now();
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
CREATE OR REPLACE FUNCTION public.salvar_chamada_ensaio(p_modulo text,p_ensaio uuid,p_registros jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; inicio timestamptz; situacao text; linha jsonb; tabela text; total integer; alterados integer;
BEGIN
 IF p_modulo NOT IN ('louvor','coral') THEN RAISE EXCEPTION 'Módulo inválido'; END IF;
 tabela:=p_modulo||'_escalas';
 EXECUTE format('SELECT congregacao_id,inicio,status FROM public.%I WHERE id=$1 FOR UPDATE',p_modulo||'_ensaios') INTO cid,inicio,situacao USING p_ensaio;
 IF cid IS NULL OR NOT public.ministerio_pode_gerenciar(p_modulo, cid) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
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

-- --------------------------------------------------------------------- EBD
DROP POLICY IF EXISTS ensino_turmas_lider_portal ON public.ensino_turmas;
CREATE POLICY ensino_turmas_lider_portal ON public.ensino_turmas FOR SELECT TO authenticated USING (public.lidera_turma(id));
DROP POLICY IF EXISTS ensino_matriculas_lider_portal ON public.ensino_matriculas;
CREATE POLICY ensino_matriculas_lider_portal ON public.ensino_matriculas FOR ALL TO authenticated USING (public.lidera_turma(turma_id)) WITH CHECK (public.lidera_turma(turma_id) AND EXISTS (SELECT 1 FROM public.ensino_turmas t JOIN public.pessoas p ON p.id = pessoa_id WHERE t.id = turma_id AND p.congregacao_id = t.congregacao_id));
DROP POLICY IF EXISTS ensino_aulas_lider_portal ON public.ensino_aulas;
CREATE POLICY ensino_aulas_lider_portal ON public.ensino_aulas FOR ALL TO authenticated USING (public.lidera_turma(turma_id)) WITH CHECK (public.lidera_turma(turma_id));
DROP POLICY IF EXISTS ensino_presencas_lider_portal ON public.ensino_presencas;
CREATE POLICY ensino_presencas_lider_portal ON public.ensino_presencas FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.ensino_aulas a WHERE a.id = aula_id AND public.lidera_turma(a.turma_id))) WITH CHECK (EXISTS (SELECT 1 FROM public.ensino_aulas a WHERE a.id = aula_id AND public.lidera_turma(a.turma_id)));
CREATE OR REPLACE FUNCTION public.salvar_chamada_ebd(p_aula uuid, p_registros jsonb, p_visitantes integer, p_biblias integer, p_revistas integer, p_ofertas numeric)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_turma uuid; v_data date; v_snapshot integer; v_ids uuid[]; v_expected uuid[];
BEGIN
 SELECT turma_id,data_aula,matriculados INTO v_turma,v_data,v_snapshot FROM public.ensino_aulas WHERE id=p_aula FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Aula não encontrada ou sem acesso.'; END IF;
 IF NOT (public.has_permission('ensino.gerenciar') OR public.lidera_turma(v_turma)) THEN RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE='42501'; END IF;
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

-- Recado do professor ou da secretaria para os alunos da classe.
CREATE OR REPLACE FUNCTION public.enviar_recado_turma(p_turma uuid, p_titulo text, p_mensagem text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_turma public.ensino_turmas%ROWTYPE; v_total integer; v_envio text := gen_random_uuid()::text;
BEGIN
  SELECT * INTO v_turma FROM public.ensino_turmas WHERE id = p_turma;
  IF NOT FOUND OR NOT (public.lidera_turma(p_turma) OR (public.has_permission('ensino.gerenciar')
      AND (public.is_global_user() OR v_turma.congregacao_id = public.get_current_user_congregacao()))) THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  IF length(trim(COALESCE(p_titulo, ''))) NOT BETWEEN 1 AND 120 OR length(trim(COALESCE(p_mensagem, ''))) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Informe o título e a mensagem.';
  END IF;
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id, left(v_turma.nome || ': ' || trim(p_titulo), 160), trim(p_mensagem), 'informativo', '/membro?aba=canal&canal=estudos',
    'recado-turma-' || v_envio || '-' || pm.auth_user_id::text
  FROM public.ensino_matriculas m JOIN public.portal_membros pm ON pm.pessoa_id = m.pessoa_id AND pm.ativo
  WHERE m.turma_id = p_turma AND m.status = 'ativa'
  ON CONFLICT (chave_unica) DO NOTHING;
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.enviar_recado_turma(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enviar_recado_turma(uuid, text, text) TO authenticated;

-- ------------------------------------------- comunicados dos departamentos
CREATE OR REPLACE FUNCTION public.comunicados_departamento_lider(p_departamento uuid)
RETURNS SETOF public.comunicados LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.* FROM public.comunicados c
  WHERE c.departamento_id = p_departamento AND c.publico_alvo = 'departamento' AND public.lidera_departamento(p_departamento)
  ORDER BY c.ativo DESC, c.fixado DESC, c.publicado_em DESC LIMIT 200;
$$;
CREATE OR REPLACE FUNCTION public.salvar_comunicado_departamento(p_departamento uuid, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid := NULLIF(p_dados->>'id', '')::uuid;
  v_congregacao uuid;
  v_publicado timestamptz := COALESCE(NULLIF(p_dados->>'publicado_em', '')::timestamptz, now());
BEGIN
  SELECT congregacao_id INTO v_congregacao FROM public.departamentos WHERE id = p_departamento;
  IF v_congregacao IS NULL OR NOT public.lidera_departamento(p_departamento) THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.comunicados (congregacao_id, departamento_id, titulo, mensagem, tipo, publico_alvo, publicado_em, expira_em, fixado, ativo, link_url, link_rotulo, criado_por, atualizado_por)
    VALUES (v_congregacao, p_departamento, trim(p_dados->>'titulo'), trim(p_dados->>'mensagem'), COALESCE(p_dados->>'tipo', 'informativo'), 'departamento',
      v_publicado, NULLIF(p_dados->>'expira_em', '')::timestamptz, COALESCE((p_dados->>'fixado')::boolean, false), true,
      NULLIF(trim(p_dados->>'link_url'), ''), NULLIF(trim(p_dados->>'link_rotulo'), ''), NULL, NULL)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.comunicados SET titulo = trim(p_dados->>'titulo'), mensagem = trim(p_dados->>'mensagem'), tipo = COALESCE(p_dados->>'tipo', 'informativo'),
      publicado_em = v_publicado, expira_em = NULLIF(p_dados->>'expira_em', '')::timestamptz, fixado = COALESCE((p_dados->>'fixado')::boolean, false),
      ativo = COALESCE((p_dados->>'ativo')::boolean, true), link_url = NULLIF(trim(p_dados->>'link_url'), ''), link_rotulo = NULLIF(trim(p_dados->>'link_rotulo'), ''), atualizado_por = NULL
    WHERE id = v_id AND departamento_id = p_departamento AND publico_alvo = 'departamento';
    IF NOT FOUND THEN RAISE EXCEPTION 'Comunicado não encontrado.'; END IF;
  END IF;
  IF COALESCE((p_dados->>'ativo')::boolean, true) AND v_publicado <= now() THEN
    PERFORM public.enfileirar_notificacoes_comunicados(v_id);
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.comunicados_departamento_lider(uuid), public.salvar_comunicado_departamento(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comunicados_departamento_lider(uuid), public.salvar_comunicado_departamento(uuid, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
