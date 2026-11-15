/*
# Financeiro manual, relatórios, departamentos e grupos

Migration incremental. Preserva o financeiro Pix e as tabelas organizacionais
existentes, acrescentando apenas os campos, índices e policies necessários.

Regras centrais:
- somente lançamentos de origem manual podem ser criados/editados pelo painel;
- lançamentos Pix continuam imutáveis e confirmados somente pelo fluxo bancário;
- uma pessoa pode ter no máximo um departamento ativo;
- uma pessoa pode participar de vários grupos ativos;
- os critérios dos departamentos são orientativos e configuráveis, sem
  vinculação automática de pessoas.
*/

-- ============================================================
-- FINANCEIRO MANUAL
-- ============================================================

ALTER TABLE public.lancamentos_financeiros
  ADD COLUMN IF NOT EXISTS forma_pagamento text,
  ADD COLUMN IF NOT EXISTS observacoes text,
  ADD COLUMN IF NOT EXISTS criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL;

UPDATE public.lancamentos_financeiros
SET forma_pagamento = 'pix'
WHERE origem = 'pix_portal_membro' AND forma_pagamento IS NULL;

DO $$ BEGIN
  ALTER TABLE public.lancamentos_financeiros
    ADD CONSTRAINT chk_lancamentos_forma_pagamento
    CHECK (
      forma_pagamento IS NULL
      OR forma_pagamento IN ('dinheiro', 'pix', 'transferencia', 'cartao', 'boleto', 'outro')
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_lancamentos_financeiros_pessoa_data
  ON public.lancamentos_financeiros(pessoa_id, data_lancamento DESC);

CREATE INDEX IF NOT EXISTS idx_lancamentos_financeiros_tipo_status
  ON public.lancamentos_financeiros(tipo, status, data_lancamento DESC);

DROP POLICY IF EXISTS "lancamentos_financeiros_insert_manual_by_permission" ON public.lancamentos_financeiros;
CREATE POLICY "lancamentos_financeiros_insert_manual_by_permission"
  ON public.lancamentos_financeiros FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_permission('financeiro.criar')
    AND origem = 'manual'
    AND contribuicao_pix_id IS NULL
    AND criado_por = auth.uid()
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

DROP POLICY IF EXISTS "lancamentos_financeiros_update_manual_by_permission" ON public.lancamentos_financeiros;
CREATE POLICY "lancamentos_financeiros_update_manual_by_permission"
  ON public.lancamentos_financeiros FOR UPDATE
  TO authenticated
  USING (
    public.has_permission('financeiro.editar')
    AND origem = 'manual'
    AND contribuicao_pix_id IS NULL
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  )
  WITH CHECK (
    public.has_permission('financeiro.editar')
    AND origem = 'manual'
    AND contribuicao_pix_id IS NULL
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE public.lancamentos_financeiros TO authenticated;

-- ============================================================
-- CRITÉRIOS DOS DEPARTAMENTOS
-- ============================================================

ALTER TABLE public.departamentos
  ADD COLUMN IF NOT EXISTS idade_minima smallint,
  ADD COLUMN IF NOT EXISTS idade_maxima smallint,
  ADD COLUMN IF NOT EXISTS criterio_sexo text NOT NULL DEFAULT 'todos',
  ADD COLUMN IF NOT EXISTS criterio_estado_civil text NOT NULL DEFAULT 'todos';

DO $$ BEGIN
  ALTER TABLE public.departamentos
    ADD CONSTRAINT chk_departamentos_idades
    CHECK (
      (idade_minima IS NULL OR idade_minima >= 0)
      AND (idade_maxima IS NULL OR idade_maxima >= 0)
      AND (idade_minima IS NULL OR idade_maxima IS NULL OR idade_minima <= idade_maxima)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.departamentos
    ADD CONSTRAINT chk_departamentos_criterio_sexo
    CHECK (criterio_sexo IN ('todos', 'masculino', 'feminino'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.departamentos
    ADD CONSTRAINT chk_departamentos_criterio_estado_civil
    CHECK (criterio_estado_civil IN ('todos', 'solteiro', 'casado_ou_viuvo'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_pessoa_departamento_ativo
  ON public.pessoa_departamentos(pessoa_id)
  WHERE ativo = true;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_pessoa_grupo_ativo
  ON public.pessoa_grupos(pessoa_id, grupo_id)
  WHERE ativo = true;

CREATE INDEX IF NOT EXISTS idx_pessoa_departamentos_departamento_ativo
  ON public.pessoa_departamentos(departamento_id, ativo);

CREATE INDEX IF NOT EXISTS idx_pessoa_grupos_grupo_ativo
  ON public.pessoa_grupos(grupo_id, ativo);

-- Departamentos institucionais iniciais. Nenhuma pessoa é vinculada
-- automaticamente; os limites podem ser ajustados no painel.
INSERT INTO public.departamentos (
  congregacao_id, nome, descricao, idade_minima, idade_maxima,
  criterio_sexo, criterio_estado_civil, ativo
)
SELECT
  c.id,
  modelo.nome,
  modelo.descricao,
  modelo.idade_minima,
  modelo.idade_maxima,
  modelo.criterio_sexo,
  modelo.criterio_estado_civil,
  true
FROM public.congregacoes c
CROSS JOIN (
  VALUES
    ('Crianças', 'Departamento infantil.', 0::smallint, 12::smallint, 'todos', 'todos'),
    ('Adolescentes', 'Departamento de adolescentes.', 12::smallint, 16::smallint, 'todos', 'todos'),
    ('Jovens', 'Jovens a partir de 16 anos, solteiros.', 16::smallint, NULL::smallint, 'todos', 'solteiro'),
    ('Irmãos', 'Homens adultos casados, viúvos ou em condição equivalente.', NULL::smallint, NULL::smallint, 'masculino', 'casado_ou_viuvo'),
    ('Irmãs', 'Mulheres adultas casadas, viúvas ou em condição equivalente.', NULL::smallint, NULL::smallint, 'feminino', 'casado_ou_viuvo')
) AS modelo(nome, descricao, idade_minima, idade_maxima, criterio_sexo, criterio_estado_civil)
WHERE c.ativo = true
ON CONFLICT (congregacao_id, nome) DO NOTHING;

-- ============================================================
-- RLS: DEPARTAMENTOS
-- ============================================================

REVOKE ALL ON TABLE public.departamentos FROM anon;
REVOKE ALL ON TABLE public.pessoa_departamentos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departamentos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pessoa_departamentos TO authenticated;

DROP POLICY IF EXISTS "departamentos_select_by_permission_and_scope" ON public.departamentos;
CREATE POLICY "departamentos_select_by_permission_and_scope"
  ON public.departamentos FOR SELECT TO authenticated
  USING (
    public.has_permission('departamentos.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "departamentos_insert_by_permission_and_scope" ON public.departamentos;
CREATE POLICY "departamentos_insert_by_permission_and_scope"
  ON public.departamentos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('departamentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "departamentos_update_by_permission_and_scope" ON public.departamentos;
CREATE POLICY "departamentos_update_by_permission_and_scope"
  ON public.departamentos FOR UPDATE TO authenticated
  USING (
    public.has_permission('departamentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('departamentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "departamentos_delete_by_permission_and_scope" ON public.departamentos;
CREATE POLICY "departamentos_delete_by_permission_and_scope"
  ON public.departamentos FOR DELETE TO authenticated
  USING (
    public.has_permission('departamentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "pessoa_departamentos_select_by_permission_and_scope" ON public.pessoa_departamentos;
CREATE POLICY "pessoa_departamentos_select_by_permission_and_scope"
  ON public.pessoa_departamentos FOR SELECT TO authenticated
  USING (
    public.has_permission('departamentos.visualizar')
    AND EXISTS (
      SELECT 1 FROM public.departamentos d
      WHERE d.id = pessoa_departamentos.departamento_id
        AND (public.is_global_user() OR d.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_departamentos_insert_by_permission_and_scope" ON public.pessoa_departamentos;
CREATE POLICY "pessoa_departamentos_insert_by_permission_and_scope"
  ON public.pessoa_departamentos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('departamentos.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.departamentos d
      JOIN public.pessoas p ON p.id = pessoa_departamentos.pessoa_id
      WHERE d.id = pessoa_departamentos.departamento_id
        AND p.congregacao_id = d.congregacao_id
        AND (public.is_global_user() OR d.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_departamentos_update_by_permission_and_scope" ON public.pessoa_departamentos;
CREATE POLICY "pessoa_departamentos_update_by_permission_and_scope"
  ON public.pessoa_departamentos FOR UPDATE TO authenticated
  USING (
    public.has_permission('departamentos.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.departamentos d
      WHERE d.id = pessoa_departamentos.departamento_id
        AND (public.is_global_user() OR d.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('departamentos.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.departamentos d
      JOIN public.pessoas p ON p.id = pessoa_departamentos.pessoa_id
      WHERE d.id = pessoa_departamentos.departamento_id
        AND p.congregacao_id = d.congregacao_id
        AND (public.is_global_user() OR d.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_departamentos_delete_by_permission_and_scope" ON public.pessoa_departamentos;
CREATE POLICY "pessoa_departamentos_delete_by_permission_and_scope"
  ON public.pessoa_departamentos FOR DELETE TO authenticated
  USING (
    public.has_permission('departamentos.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.departamentos d
      WHERE d.id = pessoa_departamentos.departamento_id
        AND (public.is_global_user() OR d.congregacao_id = public.get_current_user_congregacao())
    )
  );

-- ============================================================
-- RLS: GRUPOS
-- ============================================================

REVOKE ALL ON TABLE public.grupos FROM anon;
REVOKE ALL ON TABLE public.pessoa_grupos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.grupos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pessoa_grupos TO authenticated;

DROP POLICY IF EXISTS "grupos_select_by_permission_and_scope" ON public.grupos;
CREATE POLICY "grupos_select_by_permission_and_scope"
  ON public.grupos FOR SELECT TO authenticated
  USING (
    public.has_permission('grupos.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "grupos_insert_by_permission_and_scope" ON public.grupos;
CREATE POLICY "grupos_insert_by_permission_and_scope"
  ON public.grupos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('grupos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "grupos_update_by_permission_and_scope" ON public.grupos;
CREATE POLICY "grupos_update_by_permission_and_scope"
  ON public.grupos FOR UPDATE TO authenticated
  USING (
    public.has_permission('grupos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('grupos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "grupos_delete_by_permission_and_scope" ON public.grupos;
CREATE POLICY "grupos_delete_by_permission_and_scope"
  ON public.grupos FOR DELETE TO authenticated
  USING (
    public.has_permission('grupos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "pessoa_grupos_select_by_permission_and_scope" ON public.pessoa_grupos;
CREATE POLICY "pessoa_grupos_select_by_permission_and_scope"
  ON public.pessoa_grupos FOR SELECT TO authenticated
  USING (
    public.has_permission('grupos.visualizar')
    AND EXISTS (
      SELECT 1 FROM public.grupos g
      WHERE g.id = pessoa_grupos.grupo_id
        AND (public.is_global_user() OR g.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_grupos_insert_by_permission_and_scope" ON public.pessoa_grupos;
CREATE POLICY "pessoa_grupos_insert_by_permission_and_scope"
  ON public.pessoa_grupos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('grupos.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.grupos g
      JOIN public.pessoas p ON p.id = pessoa_grupos.pessoa_id
      WHERE g.id = pessoa_grupos.grupo_id
        AND p.congregacao_id = g.congregacao_id
        AND (public.is_global_user() OR g.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_grupos_update_by_permission_and_scope" ON public.pessoa_grupos;
CREATE POLICY "pessoa_grupos_update_by_permission_and_scope"
  ON public.pessoa_grupos FOR UPDATE TO authenticated
  USING (
    public.has_permission('grupos.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.grupos g
      WHERE g.id = pessoa_grupos.grupo_id
        AND (public.is_global_user() OR g.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('grupos.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.grupos g
      JOIN public.pessoas p ON p.id = pessoa_grupos.pessoa_id
      WHERE g.id = pessoa_grupos.grupo_id
        AND p.congregacao_id = g.congregacao_id
        AND (public.is_global_user() OR g.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "pessoa_grupos_delete_by_permission_and_scope" ON public.pessoa_grupos;
CREATE POLICY "pessoa_grupos_delete_by_permission_and_scope"
  ON public.pessoa_grupos FOR DELETE TO authenticated
  USING (
    public.has_permission('grupos.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.grupos g
      WHERE g.id = pessoa_grupos.grupo_id
        AND (public.is_global_user() OR g.congregacao_id = public.get_current_user_congregacao())
    )
  );

-- ============================================================
-- VÍNCULOS ATÔMICOS
-- ============================================================

CREATE OR REPLACE FUNCTION public.vincular_pessoa_departamento(
  p_departamento_id uuid,
  p_pessoa_id uuid,
  p_funcao text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_departamento_congregacao uuid;
  v_pessoa_congregacao uuid;
  v_vinculo_id uuid;
BEGIN
  IF NOT public.has_permission('departamentos.gerenciar') THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;

  SELECT congregacao_id INTO v_departamento_congregacao
  FROM public.departamentos
  WHERE id = p_departamento_id AND ativo = true;

  SELECT congregacao_id INTO v_pessoa_congregacao
  FROM public.pessoas
  WHERE id = p_pessoa_id AND status = 'ativo'
  FOR UPDATE;

  IF v_departamento_congregacao IS NULL OR v_pessoa_congregacao IS NULL THEN
    RAISE EXCEPTION 'Pessoa ou departamento ativo não encontrado.';
  END IF;

  IF v_departamento_congregacao <> v_pessoa_congregacao THEN
    RAISE EXCEPTION 'A pessoa e o departamento devem pertencer à mesma congregação.';
  END IF;

  IF NOT public.is_global_user()
     AND v_departamento_congregacao <> public.get_current_user_congregacao() THEN
    RAISE EXCEPTION 'Congregação fora do escopo do usuário.' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_vinculo_id
  FROM public.pessoa_departamentos
  WHERE pessoa_id = p_pessoa_id
    AND departamento_id = p_departamento_id
    AND ativo = true;

  IF v_vinculo_id IS NOT NULL THEN
    UPDATE public.pessoa_departamentos
    SET funcao = NULLIF(trim(p_funcao), '')
    WHERE id = v_vinculo_id;
    RETURN;
  END IF;

  UPDATE public.pessoa_departamentos
  SET ativo = false, data_saida = current_date
  WHERE pessoa_id = p_pessoa_id AND ativo = true;

  INSERT INTO public.pessoa_departamentos (
    pessoa_id, departamento_id, funcao, data_entrada, ativo
  ) VALUES (
    p_pessoa_id, p_departamento_id, NULLIF(trim(p_funcao), ''), current_date, true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.vincular_pessoa_grupo(
  p_grupo_id uuid,
  p_pessoa_id uuid,
  p_funcao text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_grupo_congregacao uuid;
  v_pessoa_congregacao uuid;
  v_vinculo_id uuid;
BEGIN
  IF NOT public.has_permission('grupos.gerenciar') THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;

  SELECT congregacao_id INTO v_grupo_congregacao
  FROM public.grupos
  WHERE id = p_grupo_id AND ativo = true;

  SELECT congregacao_id INTO v_pessoa_congregacao
  FROM public.pessoas
  WHERE id = p_pessoa_id AND status = 'ativo'
  FOR UPDATE;

  IF v_grupo_congregacao IS NULL OR v_pessoa_congregacao IS NULL THEN
    RAISE EXCEPTION 'Pessoa ou grupo ativo não encontrado.';
  END IF;

  IF v_grupo_congregacao <> v_pessoa_congregacao THEN
    RAISE EXCEPTION 'A pessoa e o grupo devem pertencer à mesma congregação.';
  END IF;

  IF NOT public.is_global_user()
     AND v_grupo_congregacao <> public.get_current_user_congregacao() THEN
    RAISE EXCEPTION 'Congregação fora do escopo do usuário.' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_vinculo_id
  FROM public.pessoa_grupos
  WHERE pessoa_id = p_pessoa_id
    AND grupo_id = p_grupo_id
    AND ativo = true;

  IF v_vinculo_id IS NOT NULL THEN
    UPDATE public.pessoa_grupos
    SET funcao = NULLIF(trim(p_funcao), '')
    WHERE id = v_vinculo_id;
    RETURN;
  END IF;

  INSERT INTO public.pessoa_grupos (
    pessoa_id, grupo_id, funcao, data_entrada, ativo
  ) VALUES (
    p_pessoa_id, p_grupo_id, NULLIF(trim(p_funcao), ''), current_date, true
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.vincular_pessoa_departamento(uuid, uuid, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.vincular_pessoa_grupo(uuid, uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.vincular_pessoa_departamento(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vincular_pessoa_grupo(uuid, uuid, text) TO authenticated;
