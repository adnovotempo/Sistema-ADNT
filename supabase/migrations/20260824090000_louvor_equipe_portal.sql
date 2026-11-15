/*
# Equipe do Louvor e conteúdo no Portal do Membro

Migration incremental. Mantém as tabelas existentes de repertório, ensaios e
escalas, acrescentando a equipe permanente, os links de apoio e o repertório
específico de cada ensaio.
*/

ALTER TABLE public.louvor_repertorio
  ADD COLUMN IF NOT EXISTS letra_url text,
  ADD COLUMN IF NOT EXISTS audio_url text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'louvor_repertorio_letra_url_check'
  ) THEN
    ALTER TABLE public.louvor_repertorio
      ADD CONSTRAINT louvor_repertorio_letra_url_check
      CHECK (letra_url IS NULL OR letra_url ~* '^https?://');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'louvor_repertorio_audio_url_check'
  ) THEN
    ALTER TABLE public.louvor_repertorio
      ADD CONSTRAINT louvor_repertorio_audio_url_check
      CHECK (audio_url IS NULL OR audio_url ~* '^https?://');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.louvor_integrantes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  funcao text NOT NULL DEFAULT 'Músico',
  instrumento text,
  observacoes text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, pessoa_id),
  CHECK (trim(funcao) <> '')
);

CREATE TABLE IF NOT EXISTS public.louvor_ensaio_repertorio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ensaio_id uuid NOT NULL REFERENCES public.louvor_ensaios(id) ON DELETE CASCADE,
  repertorio_id uuid NOT NULL REFERENCES public.louvor_repertorio(id) ON DELETE CASCADE,
  ordem integer NOT NULL DEFAULT 0 CHECK (ordem >= 0),
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ensaio_id, repertorio_id)
);

CREATE INDEX IF NOT EXISTS idx_louvor_integrantes_congregacao
  ON public.louvor_integrantes(congregacao_id, ativo, pessoa_id);
CREATE INDEX IF NOT EXISTS idx_louvor_ensaio_repertorio_ensaio
  ON public.louvor_ensaio_repertorio(ensaio_id, ordem);

DROP TRIGGER IF EXISTS trg_louvor_integrantes_updated_at ON public.louvor_integrantes;
CREATE TRIGGER trg_louvor_integrantes_updated_at
  BEFORE UPDATE ON public.louvor_integrantes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.louvor_integrantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.louvor_ensaio_repertorio ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.louvor_integrantes, public.louvor_ensaio_repertorio FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.louvor_integrantes, public.louvor_ensaio_repertorio TO authenticated;

CREATE OR REPLACE FUNCTION public.is_current_member_in_praise(p_congregacao_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.louvor_integrantes li
    WHERE li.pessoa_id = public.get_current_member_person_id()
      AND li.congregacao_id = p_congregacao_id
      AND li.ativo = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_member_in_praise(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_member_in_praise(uuid) TO authenticated;

DROP POLICY IF EXISTS "louvor_integrantes_select" ON public.louvor_integrantes;
CREATE POLICY "louvor_integrantes_select"
  ON public.louvor_integrantes FOR SELECT TO authenticated
  USING (
    pessoa_id = public.get_current_member_person_id()
    OR (
      public.has_permission('louvor.visualizar')
      AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "louvor_integrantes_manage" ON public.louvor_integrantes;
CREATE POLICY "louvor_integrantes_manage"
  ON public.louvor_integrantes FOR ALL TO authenticated
  USING (
    public.has_permission('louvor.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('louvor.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
    AND EXISTS (
      SELECT 1 FROM public.pessoas p
      WHERE p.id = louvor_integrantes.pessoa_id
        AND p.congregacao_id = louvor_integrantes.congregacao_id
    )
  );

DROP POLICY IF EXISTS "louvor_ensaio_repertorio_select" ON public.louvor_ensaio_repertorio;
CREATE POLICY "louvor_ensaio_repertorio_select"
  ON public.louvor_ensaio_repertorio FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.louvor_ensaios e
      WHERE e.id = ensaio_id
        AND (
          (
            public.has_permission('louvor.visualizar')
            AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
          )
          OR public.is_current_member_in_praise(e.congregacao_id)
        )
    )
  );

DROP POLICY IF EXISTS "louvor_ensaio_repertorio_manage" ON public.louvor_ensaio_repertorio;
CREATE POLICY "louvor_ensaio_repertorio_manage"
  ON public.louvor_ensaio_repertorio FOR ALL TO authenticated
  USING (
    public.has_permission('louvor.gerenciar')
    AND EXISTS (
      SELECT 1 FROM public.louvor_ensaios e
      WHERE e.id = ensaio_id
        AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
    )
  )
  WITH CHECK (
    public.has_permission('louvor.gerenciar')
    AND EXISTS (
      SELECT 1
      FROM public.louvor_ensaios e
      JOIN public.louvor_repertorio r ON r.id = repertorio_id
      WHERE e.id = ensaio_id
        AND e.congregacao_id = r.congregacao_id
        AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
    )
  );

DROP POLICY IF EXISTS "louvor_repertorio_member_select" ON public.louvor_repertorio;
CREATE POLICY "louvor_repertorio_member_select"
  ON public.louvor_repertorio FOR SELECT TO authenticated
  USING (ativo = true AND public.is_current_member_in_praise(congregacao_id));

DROP POLICY IF EXISTS "louvor_ensaios_member_select" ON public.louvor_ensaios;
CREATE POLICY "louvor_ensaios_member_select"
  ON public.louvor_ensaios FOR SELECT TO authenticated
  USING (status <> 'cancelado' AND public.is_current_member_in_praise(congregacao_id));

DROP POLICY IF EXISTS "louvor_escalas_member_select" ON public.louvor_escalas;
CREATE POLICY "louvor_escalas_member_select"
  ON public.louvor_escalas FOR SELECT TO authenticated
  USING (pessoa_id = public.get_current_member_person_id());
