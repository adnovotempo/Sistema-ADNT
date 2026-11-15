/*
# Pessoas e Famílias — autorização do módulo

Ativa o acesso autenticado às tabelas já criadas na fundação. Pessoas são
limitadas pela permissão explícita e pelo escopo de congregação. Famílias são
registros institucionais compartilhados, pois podem reunir pessoas de
congregações diferentes, e por isso são protegidas somente pelas permissões do
módulo Pessoas.
*/

ALTER TABLE public.pessoas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.familias ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pessoas FROM anon;
REVOKE ALL ON TABLE public.familias FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pessoas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.familias TO authenticated;

-- ============================================================
-- PESSOAS
-- ============================================================

DROP POLICY IF EXISTS "pessoas_select_by_permission_and_scope" ON public.pessoas;
CREATE POLICY "pessoas_select_by_permission_and_scope"
  ON public.pessoas FOR SELECT
  TO authenticated
  USING (
    public.has_permission('pessoas.visualizar')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

DROP POLICY IF EXISTS "pessoas_insert_by_permission_and_scope" ON public.pessoas;
CREATE POLICY "pessoas_insert_by_permission_and_scope"
  ON public.pessoas FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_permission('pessoas.criar')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

DROP POLICY IF EXISTS "pessoas_update_by_permission_and_scope" ON public.pessoas;
CREATE POLICY "pessoas_update_by_permission_and_scope"
  ON public.pessoas FOR UPDATE
  TO authenticated
  USING (
    public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  )
  WITH CHECK (
    public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

DROP POLICY IF EXISTS "pessoas_delete_by_permission_and_scope" ON public.pessoas;
CREATE POLICY "pessoas_delete_by_permission_and_scope"
  ON public.pessoas FOR DELETE
  TO authenticated
  USING (
    public.has_permission('pessoas.excluir')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

-- ============================================================
-- FAMÍLIAS
-- ============================================================

DROP POLICY IF EXISTS "familias_select_by_permission" ON public.familias;
CREATE POLICY "familias_select_by_permission"
  ON public.familias FOR SELECT
  TO authenticated
  USING (
    public.is_current_user_active()
    AND public.has_permission('pessoas.visualizar')
  );

DROP POLICY IF EXISTS "familias_insert_by_permission" ON public.familias;
CREATE POLICY "familias_insert_by_permission"
  ON public.familias FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_current_user_active()
    AND public.has_permission('pessoas.criar')
  );

DROP POLICY IF EXISTS "familias_update_by_permission" ON public.familias;
CREATE POLICY "familias_update_by_permission"
  ON public.familias FOR UPDATE
  TO authenticated
  USING (
    public.is_current_user_active()
    AND public.has_permission('pessoas.editar')
  )
  WITH CHECK (
    public.is_current_user_active()
    AND public.has_permission('pessoas.editar')
  );

DROP POLICY IF EXISTS "familias_delete_by_permission" ON public.familias;
CREATE POLICY "familias_delete_by_permission"
  ON public.familias FOR DELETE
  TO authenticated
  USING (
    public.is_current_user_active()
    AND public.has_permission('pessoas.excluir')
  );
