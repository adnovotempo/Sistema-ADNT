/*
# Módulo Ensino

Migration incremental para turmas, matrículas, aulas e presença. Preserva todas
as tabelas existentes e utiliza as mesmas regras de permissão e escopo por
congregação do restante do painel administrativo.
*/

-- ============================================================
-- PERMISSÕES
-- ============================================================

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('ensino.visualizar', 'Visualizar ensino', 'Permite visualizar turmas, aulas, alunos e presenças', 'ensino'),
  ('ensino.gerenciar', 'Gerenciar ensino', 'Permite criar e editar turmas, aulas, matrículas e presenças', 'ensino')
ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- TURMAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ensino_turmas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  professor_pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'ebd'
    CHECK (tipo IN ('ebd', 'discipulado', 'curso', 'estudo_biblico', 'outro')),
  descricao text,
  local text,
  dia_semana smallint CHECK (dia_semana IS NULL OR dia_semana BETWEEN 0 AND 6),
  horario time,
  data_inicio date,
  data_fim date,
  status text NOT NULL DEFAULT 'ativa'
    CHECK (status IN ('planejada', 'ativa', 'concluida', 'cancelada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, nome)
);

ALTER TABLE public.ensino_turmas ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_ensino_turmas_updated_at ON public.ensino_turmas;
CREATE TRIGGER trg_ensino_turmas_updated_at
  BEFORE UPDATE ON public.ensino_turmas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_ensino_turmas_congregacao_status
  ON public.ensino_turmas(congregacao_id, status, nome);

-- Impede que professor ou departamento de outra congregação seja associado.
CREATE OR REPLACE FUNCTION public.validar_relacoes_ensino_turma()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.departamento_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.departamentos d
    WHERE d.id = NEW.departamento_id AND d.congregacao_id = NEW.congregacao_id
  ) THEN
    RAISE EXCEPTION 'O departamento deve pertencer à mesma congregação da turma.';
  END IF;

  IF NEW.professor_pessoa_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.pessoas p
    WHERE p.id = NEW.professor_pessoa_id AND p.congregacao_id = NEW.congregacao_id
  ) THEN
    RAISE EXCEPTION 'O professor deve pertencer à mesma congregação da turma.';
  END IF;

  IF NEW.data_inicio IS NOT NULL AND NEW.data_fim IS NOT NULL AND NEW.data_inicio > NEW.data_fim THEN
    RAISE EXCEPTION 'A data inicial não pode ser posterior à data final.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_relacoes_ensino_turma ON public.ensino_turmas;
CREATE TRIGGER trg_validar_relacoes_ensino_turma
  BEFORE INSERT OR UPDATE ON public.ensino_turmas
  FOR EACH ROW EXECUTE FUNCTION public.validar_relacoes_ensino_turma();

-- ============================================================
-- MATRÍCULAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ensino_matriculas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id) ON DELETE CASCADE,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  data_matricula date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'ativa'
    CHECK (status IN ('ativa', 'concluida', 'cancelada')),
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turma_id, pessoa_id)
);

ALTER TABLE public.ensino_matriculas ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_ensino_matriculas_updated_at ON public.ensino_matriculas;
CREATE TRIGGER trg_ensino_matriculas_updated_at
  BEFORE UPDATE ON public.ensino_matriculas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_ensino_matriculas_turma_status
  ON public.ensino_matriculas(turma_id, status);

-- ============================================================
-- AULAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ensino_aulas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  data_aula date NOT NULL,
  conteudo text,
  observacoes text,
  status text NOT NULL DEFAULT 'planejada'
    CHECK (status IN ('planejada', 'realizada', 'cancelada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turma_id, data_aula, titulo)
);

ALTER TABLE public.ensino_aulas ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_ensino_aulas_updated_at ON public.ensino_aulas;
CREATE TRIGGER trg_ensino_aulas_updated_at
  BEFORE UPDATE ON public.ensino_aulas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_ensino_aulas_turma_data
  ON public.ensino_aulas(turma_id, data_aula DESC);

-- ============================================================
-- PRESENÇAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.ensino_presencas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aula_id uuid NOT NULL REFERENCES public.ensino_aulas(id) ON DELETE CASCADE,
  matricula_id uuid NOT NULL REFERENCES public.ensino_matriculas(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'presente'
    CHECK (status IN ('presente', 'falta', 'justificada')),
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aula_id, matricula_id)
);

ALTER TABLE public.ensino_presencas ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_ensino_presencas_updated_at ON public.ensino_presencas;
CREATE TRIGGER trg_ensino_presencas_updated_at
  BEFORE UPDATE ON public.ensino_presencas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_ensino_presencas_aula
  ON public.ensino_presencas(aula_id);

-- ============================================================
-- RLS: TURMAS
-- ============================================================

REVOKE ALL ON TABLE public.ensino_turmas FROM anon;
REVOKE ALL ON TABLE public.ensino_matriculas FROM anon;
REVOKE ALL ON TABLE public.ensino_aulas FROM anon;
REVOKE ALL ON TABLE public.ensino_presencas FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ensino_turmas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ensino_matriculas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ensino_aulas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ensino_presencas TO authenticated;

DROP POLICY IF EXISTS "ensino_turmas_select_by_permission_and_scope" ON public.ensino_turmas;
CREATE POLICY "ensino_turmas_select_by_permission_and_scope"
  ON public.ensino_turmas FOR SELECT TO authenticated
  USING (
    public.has_permission('ensino.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "ensino_turmas_insert_by_permission_and_scope" ON public.ensino_turmas;
CREATE POLICY "ensino_turmas_insert_by_permission_and_scope"
  ON public.ensino_turmas FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "ensino_turmas_update_by_permission_and_scope" ON public.ensino_turmas;
CREATE POLICY "ensino_turmas_update_by_permission_and_scope"
  ON public.ensino_turmas FOR UPDATE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "ensino_turmas_delete_by_permission_and_scope" ON public.ensino_turmas;
CREATE POLICY "ensino_turmas_delete_by_permission_and_scope"
  ON public.ensino_turmas FOR DELETE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

-- ============================================================
-- RLS: TABELAS FILHAS
-- ============================================================

DROP POLICY IF EXISTS "ensino_matriculas_select_by_permission_and_scope" ON public.ensino_matriculas;
CREATE POLICY "ensino_matriculas_select_by_permission_and_scope"
  ON public.ensino_matriculas FOR SELECT TO authenticated
  USING (
    public.has_permission('ensino.visualizar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_matriculas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_matriculas_insert_by_permission_and_scope" ON public.ensino_matriculas;
CREATE POLICY "ensino_matriculas_insert_by_permission_and_scope"
  ON public.ensino_matriculas FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_turmas t
      JOIN public.pessoas p ON p.id = ensino_matriculas.pessoa_id
      WHERE t.id = ensino_matriculas.turma_id
        AND p.congregacao_id = t.congregacao_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_matriculas_update_by_permission_and_scope" ON public.ensino_matriculas;
CREATE POLICY "ensino_matriculas_update_by_permission_and_scope"
  ON public.ensino_matriculas FOR UPDATE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_matriculas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_turmas t
      JOIN public.pessoas p ON p.id = ensino_matriculas.pessoa_id
      WHERE t.id = ensino_matriculas.turma_id
        AND p.congregacao_id = t.congregacao_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_matriculas_delete_by_permission_and_scope" ON public.ensino_matriculas;
CREATE POLICY "ensino_matriculas_delete_by_permission_and_scope"
  ON public.ensino_matriculas FOR DELETE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_matriculas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_aulas_select_by_permission_and_scope" ON public.ensino_aulas;
CREATE POLICY "ensino_aulas_select_by_permission_and_scope"
  ON public.ensino_aulas FOR SELECT TO authenticated
  USING (
    public.has_permission('ensino.visualizar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_aulas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_aulas_insert_by_permission_and_scope" ON public.ensino_aulas;
CREATE POLICY "ensino_aulas_insert_by_permission_and_scope"
  ON public.ensino_aulas FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_aulas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_aulas_update_by_permission_and_scope" ON public.ensino_aulas;
CREATE POLICY "ensino_aulas_update_by_permission_and_scope"
  ON public.ensino_aulas FOR UPDATE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_aulas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_aulas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_aulas_delete_by_permission_and_scope" ON public.ensino_aulas;
CREATE POLICY "ensino_aulas_delete_by_permission_and_scope"
  ON public.ensino_aulas FOR DELETE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.ensino_turmas t
      WHERE t.id = ensino_aulas.turma_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_presencas_select_by_permission_and_scope" ON public.ensino_presencas;
CREATE POLICY "ensino_presencas_select_by_permission_and_scope"
  ON public.ensino_presencas FOR SELECT TO authenticated
  USING (
    public.has_permission('ensino.visualizar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_aulas a
      JOIN public.ensino_turmas t ON t.id = a.turma_id
      WHERE a.id = ensino_presencas.aula_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_presencas_insert_by_permission_and_scope" ON public.ensino_presencas;
CREATE POLICY "ensino_presencas_insert_by_permission_and_scope"
  ON public.ensino_presencas FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_aulas a
      JOIN public.ensino_turmas t ON t.id = a.turma_id
      JOIN public.ensino_matriculas m
        ON m.id = ensino_presencas.matricula_id AND m.turma_id = t.id
      WHERE a.id = ensino_presencas.aula_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_presencas_update_by_permission_and_scope" ON public.ensino_presencas;
CREATE POLICY "ensino_presencas_update_by_permission_and_scope"
  ON public.ensino_presencas FOR UPDATE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_aulas a
      JOIN public.ensino_turmas t ON t.id = a.turma_id
      WHERE a.id = ensino_presencas.aula_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_aulas a
      JOIN public.ensino_turmas t ON t.id = a.turma_id
      JOIN public.ensino_matriculas m
        ON m.id = ensino_presencas.matricula_id AND m.turma_id = t.id
      WHERE a.id = ensino_presencas.aula_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "ensino_presencas_delete_by_permission_and_scope" ON public.ensino_presencas;
CREATE POLICY "ensino_presencas_delete_by_permission_and_scope"
  ON public.ensino_presencas FOR DELETE TO authenticated
  USING (
    public.has_permission('ensino.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.ensino_aulas a
      JOIN public.ensino_turmas t ON t.id = a.turma_id
      WHERE a.id = ensino_presencas.aula_id
        AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())
    )
  );

REVOKE EXECUTE ON FUNCTION public.validar_relacoes_ensino_turma() FROM public, anon, authenticated;
