/*
# Arquivo de cadastros, aniversário para a secretaria local e recomendações

1. Arquivar cadastro: em vez de excluir, a pessoa sai das listas e fica
   inativa. Ao desarquivar, volta com a situação que tinha antes. Os vínculos
   (departamentos, grupos, família) são preservados. Usa as permissões e o
   RLS já existentes do cadastro (pessoas.editar).
2. Aniversariante do dia: além da Secretaria Geral e dos secretários dos
   grupos, avisa a Secretaria Local da congregação da pessoa. Para as
   secretarias, o aviso abre o cadastro da pessoa.
3. Recomendações ao incluir membros num departamento, pelos critérios de
   idade, sexo e estado civil já cadastrados no próprio departamento.
*/

BEGIN;

-- ============================================================
-- 1. ARQUIVO DE CADASTROS
-- ============================================================

ALTER TABLE public.pessoas
  ADD COLUMN IF NOT EXISTS arquivado_em timestamptz,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS motivo_arquivamento text,
  ADD COLUMN IF NOT EXISTS status_antes_arquivo text;

CREATE INDEX IF NOT EXISTS idx_pessoas_arquivadas ON public.pessoas (congregacao_id) WHERE arquivado_em IS NOT NULL;

-- SECURITY INVOKER: o RLS de pessoas decide quem pode arquivar e qual congregação.
CREATE OR REPLACE FUNCTION public.arquivar_pessoa(p_pessoa uuid, p_motivo text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.has_permission('pessoas.editar') THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.pessoas
  SET status_antes_arquivo = status::text, status = 'inativo', arquivado_em = now(),
      arquivado_por = auth.uid(), motivo_arquivamento = NULLIF(trim(p_motivo), '')
  WHERE id = p_pessoa AND arquivado_em IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado ou já arquivado.'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.desarquivar_pessoa(p_pessoa uuid)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT public.has_permission('pessoas.editar') THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.pessoas
  SET status = COALESCE(status_antes_arquivo, 'ativo')::public.person_status, status_antes_arquivo = NULL,
      arquivado_em = NULL, arquivado_por = NULL, motivo_arquivamento = NULL
  WHERE id = p_pessoa AND arquivado_em IS NOT NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cadastro não encontrado ou não está arquivado.'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.arquivar_pessoa(uuid, text), public.desarquivar_pessoa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arquivar_pessoa(uuid, text), public.desarquivar_pessoa(uuid) TO authenticated;

-- ============================================================
-- 2. ANIVERSARIANTE DO DIA: + SECRETARIA LOCAL
-- ============================================================

CREATE OR REPLACE FUNCTION public.processar_aniversariantes_do_dia(
  p_dia date DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer;
BEGIN
  WITH aniversariantes AS (
    SELECT p.id, p.nome_completo, p.congregacao_id
    FROM public.pessoas p
    WHERE p.status = 'ativo' AND p.data_nascimento < p_dia
      AND (
        to_char(p.data_nascimento, 'MM-DD') = to_char(p_dia, 'MM-DD')
        -- Nascidos em 29/02 são lembrados em 28/02 nos anos não bissextos.
        OR (to_char(p.data_nascimento, 'MM-DD') = '02-29' AND to_char(p_dia, 'MM-DD') = '02-28'
            AND extract(month FROM p_dia + 1) = 3)
      )
  ),
  grupos_da_pessoa AS (
    SELECT a.id AS pessoa_id, g.id AS grupo_id, g.departamento_id
    FROM aniversariantes a
    JOIN public.pessoa_grupos pg ON pg.pessoa_id = a.id AND pg.ativo
    JOIN public.grupos g ON g.id = pg.grupo_id AND g.ativo
  ),
  departamentos_da_pessoa AS (
    SELECT v.pessoa_id, v.departamento_id
    FROM (
      SELECT pd.pessoa_id, pd.departamento_id FROM public.pessoa_departamentos pd WHERE pd.ativo
      UNION SELECT dl.pessoa_id, dl.departamento_id FROM public.departamento_lideranca dl WHERE dl.ativo
      UNION SELECT gp.pessoa_id, gp.departamento_id FROM grupos_da_pessoa gp
    ) v
    JOIN aniversariantes a ON a.id = v.pessoa_id
    JOIN public.departamentos d ON d.id = v.departamento_id AND d.ativo
  ),
  secretarios AS (
    SELECT dp.pessoa_id, dl.pessoa_id AS secretario_id
    FROM departamentos_da_pessoa dp
    JOIN public.departamento_lideranca dl ON dl.departamento_id = dp.departamento_id AND dl.ativo AND dl.funcao = 'Secretário(a)'
    UNION
    SELECT gp.pessoa_id, pg.pessoa_id
    FROM grupos_da_pessoa gp
    JOIN public.pessoa_grupos pg ON pg.grupo_id = gp.grupo_id AND pg.ativo AND lower(trim(pg.funcao)) ~ '^secret[aá]ri[oa]'
  ),
  destinatarios AS (
    SELECT a.id AS pessoa_id, u.id AS auth_user_id, '/dashboard/pessoas/' || a.id::text AS link
    FROM aniversariantes a
    JOIN public.usuarios_sistema u ON u.ativo AND u.role::text = 'secretaria_geral' AND u.pessoa_id IS DISTINCT FROM a.id
    UNION ALL
    -- Secretaria Local: a da congregação do aniversariante.
    SELECT a.id, u.id, '/dashboard/pessoas/' || a.id::text
    FROM aniversariantes a
    JOIN public.usuarios_sistema u ON u.ativo AND u.role::text = 'secretaria_congregacao'
      AND u.congregacao_id = a.congregacao_id AND u.pessoa_id IS DISTINCT FROM a.id
    UNION ALL
    SELECT s.pessoa_id, u.id, '/dashboard'
    FROM secretarios s
    JOIN public.pessoas p ON p.id = s.secretario_id AND p.status = 'ativo'
    JOIN public.usuarios_sistema u ON u.pessoa_id = s.secretario_id AND u.ativo
    WHERE s.secretario_id <> s.pessoa_id
    UNION ALL
    -- Secretário sem acesso administrativo recebe pelo Portal do Membro.
    SELECT s.pessoa_id, pm.auth_user_id, '/membro'
    FROM secretarios s
    JOIN public.pessoas p ON p.id = s.secretario_id AND p.status = 'ativo'
    JOIN public.portal_membros pm ON pm.pessoa_id = s.secretario_id AND pm.ativo
    WHERE s.secretario_id <> s.pessoa_id
      AND NOT EXISTS (SELECT 1 FROM public.usuarios_sistema u WHERE u.pessoa_id = s.secretario_id AND u.ativo)
  )
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  -- Um aviso por destinatário e aniversariante; o cadastro tem preferência sobre o painel.
  SELECT DISTINCT ON (d.auth_user_id, d.pessoa_id)
    d.auth_user_id, 'Aniversariante do dia',
    'Hoje é aniversário de ' || a.nome_completo || '. Que tal enviar uma mensagem de parabéns?',
    'informativo', d.link,
    'aniversario-' || a.id::text || '-' || p_dia::text || '-' || d.auth_user_id::text
  FROM destinatarios d
  JOIN aniversariantes a ON a.id = d.pessoa_id
  ORDER BY d.auth_user_id, d.pessoa_id, length(d.link) DESC, d.link
  ON CONFLICT (chave_unica) DO NOTHING;

  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.processar_aniversariantes_do_dia(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_aniversariantes_do_dia(date) TO service_role;

-- ============================================================
-- 3. RECOMENDAÇÕES PARA O DEPARTAMENTO
-- ============================================================

-- Devolve só quem combina com os critérios do departamento (sem expor os
-- dados pessoais): a idade e, se houver, o departamento atual da pessoa.
CREATE OR REPLACE FUNCTION public.recomendacoes_departamento(p_departamento uuid)
RETURNS TABLE (pessoa_id uuid, nome_completo text, idade integer, departamento_atual text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_dep public.departamentos%ROWTYPE;
BEGIN
  SELECT * INTO v_dep FROM public.departamentos WHERE id = p_departamento AND ativo;
  IF NOT FOUND THEN RAISE EXCEPTION 'Departamento não encontrado.'; END IF;
  IF NOT (public.secretaria_departamento(p_departamento) OR public.lidera_departamento(p_departamento)
    OR (public.has_permission('departamentos.gerenciar')
        AND (public.is_global_user() OR v_dep.congregacao_id = public.get_current_user_congregacao()))) THEN
    RAISE EXCEPTION 'Sem permissão para este departamento' USING ERRCODE = '42501';
  END IF;
  -- Sem nenhum critério, não há o que recomendar.
  IF v_dep.idade_minima IS NULL AND v_dep.idade_maxima IS NULL
     AND COALESCE(v_dep.criterio_sexo, 'todos') = 'todos' AND COALESCE(v_dep.criterio_estado_civil, 'todos') = 'todos' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id, p.nome_completo, date_part('year', age(current_date, p.data_nascimento))::integer,
    (SELECT d.nome FROM public.pessoa_departamentos pd JOIN public.departamentos d ON d.id = pd.departamento_id AND d.ativo
      WHERE pd.pessoa_id = p.id AND pd.ativo AND pd.departamento_id <> p_departamento ORDER BY d.nome LIMIT 1)
  FROM public.pessoas p
  WHERE p.congregacao_id = v_dep.congregacao_id AND p.status = 'ativo'
    AND NOT EXISTS (SELECT 1 FROM public.pessoa_departamentos pd WHERE pd.pessoa_id = p.id AND pd.departamento_id = p_departamento AND pd.ativo)
    AND (v_dep.idade_minima IS NULL OR (p.data_nascimento IS NOT NULL AND date_part('year', age(current_date, p.data_nascimento)) >= v_dep.idade_minima))
    AND (v_dep.idade_maxima IS NULL OR (p.data_nascimento IS NOT NULL AND date_part('year', age(current_date, p.data_nascimento)) <= v_dep.idade_maxima))
    AND (COALESCE(v_dep.criterio_sexo, 'todos') = 'todos' OR p.sexo = v_dep.criterio_sexo)
    AND (COALESCE(v_dep.criterio_estado_civil, 'todos') = 'todos'
      OR (v_dep.criterio_estado_civil = 'solteiro' AND p.estado_civil::text = 'nao_casado')
      OR (v_dep.criterio_estado_civil = 'casado_ou_viuvo' AND p.estado_civil::text = 'casado'))
  ORDER BY p.nome_completo
  LIMIT 500;
END $$;
REVOKE ALL ON FUNCTION public.recomendacoes_departamento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recomendacoes_departamento(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
