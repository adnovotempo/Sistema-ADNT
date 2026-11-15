/*
# Comunicação e Documentos

Migration incremental da Etapa 10. Acrescenta comunicados segmentados para o
painel e Portal do Membro, além de um repositório privado de documentos com
metadados, validade, categorização e arquivos protegidos no Storage.
*/

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('comunicacao.visualizar', 'Visualizar comunicação', 'Permite visualizar comunicados internos', 'comunicacao'),
  ('comunicacao.gerenciar', 'Gerenciar comunicação', 'Permite criar, editar e arquivar comunicados', 'comunicacao')
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.comunicados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  grupo_id uuid REFERENCES public.grupos(id) ON DELETE SET NULL,
  titulo text NOT NULL,
  mensagem text NOT NULL,
  tipo text NOT NULL DEFAULT 'informativo',
  publico_alvo text NOT NULL DEFAULT 'todos',
  publicado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz,
  fixado boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  link_url text,
  link_rotulo text,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  atualizado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (trim(mensagem) <> ''),
  CHECK (tipo IN ('informativo', 'aviso', 'urgente', 'celebracao')),
  CHECK (publico_alvo IN ('todos', 'departamento', 'grupo')),
  CHECK (expira_em IS NULL OR expira_em > publicado_em),
  CHECK (link_url IS NULL OR link_url ~* '^https?://')
);

CREATE INDEX IF NOT EXISTS idx_comunicados_congregacao_periodo
  ON public.comunicados(congregacao_id, ativo, publicado_em DESC);
CREATE INDEX IF NOT EXISTS idx_comunicados_departamento
  ON public.comunicados(departamento_id) WHERE departamento_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comunicados_grupo
  ON public.comunicados(grupo_id) WHERE grupo_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_comunicados_updated_at ON public.comunicados;
CREATE TRIGGER trg_comunicados_updated_at
  BEFORE UPDATE ON public.comunicados
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.validar_comunicado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_congregacao uuid;
BEGIN
  NEW.titulo := trim(NEW.titulo);
  NEW.mensagem := trim(NEW.mensagem);
  NEW.link_url := NULLIF(trim(COALESCE(NEW.link_url, '')), '');
  NEW.link_rotulo := NULLIF(trim(COALESCE(NEW.link_rotulo, '')), '');

  IF NEW.publico_alvo = 'todos' THEN
    NEW.departamento_id := NULL;
    NEW.grupo_id := NULL;
  ELSIF NEW.publico_alvo = 'departamento' THEN
    NEW.grupo_id := NULL;
    IF NEW.departamento_id IS NULL THEN
      RAISE EXCEPTION 'Selecione o departamento destinatário.';
    END IF;
    SELECT congregacao_id INTO v_congregacao FROM public.departamentos WHERE id = NEW.departamento_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O departamento deve pertencer à mesma congregação.';
    END IF;
  ELSE
    NEW.departamento_id := NULL;
    IF NEW.grupo_id IS NULL THEN
      RAISE EXCEPTION 'Selecione o grupo destinatário.';
    END IF;
    SELECT congregacao_id INTO v_congregacao FROM public.grupos WHERE id = NEW.grupo_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O grupo deve pertencer à mesma congregação.';
    END IF;
  END IF;

  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_comunicado ON public.comunicados;
CREATE TRIGGER trg_validar_comunicado
  BEFORE INSERT OR UPDATE ON public.comunicados
  FOR EACH ROW EXECUTE FUNCTION public.validar_comunicado();

ALTER TABLE public.comunicados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.comunicados FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.comunicados TO authenticated;

DROP POLICY IF EXISTS "comunicados_select_by_permission_and_scope" ON public.comunicados;
CREATE POLICY "comunicados_select_by_permission_and_scope"
  ON public.comunicados FOR SELECT TO authenticated
  USING (
    public.has_permission('comunicacao.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "comunicados_insert_by_permission_and_scope" ON public.comunicados;
CREATE POLICY "comunicados_insert_by_permission_and_scope"
  ON public.comunicados FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('comunicacao.gerenciar')
    AND criado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "comunicados_update_by_permission_and_scope" ON public.comunicados;
CREATE POLICY "comunicados_update_by_permission_and_scope"
  ON public.comunicados FOR UPDATE TO authenticated
  USING (
    public.has_permission('comunicacao.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('comunicacao.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "comunicados_delete_by_permission_and_scope" ON public.comunicados;
CREATE POLICY "comunicados_delete_by_permission_and_scope"
  ON public.comunicados FOR DELETE TO authenticated
  USING (
    public.has_permission('comunicacao.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

CREATE OR REPLACE FUNCTION public.listar_comunicados_membro(p_limite integer DEFAULT 20)
RETURNS TABLE (
  id uuid,
  titulo text,
  mensagem text,
  tipo text,
  publicado_em timestamptz,
  expira_em timestamptz,
  fixado boolean,
  link_url text,
  link_rotulo text,
  congregacao_nome text,
  departamento_nome text,
  grupo_nome text
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    c.id, c.titulo, c.mensagem, c.tipo, c.publicado_em, c.expira_em,
    c.fixado, c.link_url, c.link_rotulo, cg.nome, d.nome, g.nome
  FROM public.comunicados c
  JOIN public.pessoas p ON p.id = public.get_current_member_person_id()
  JOIN public.congregacoes cg ON cg.id = c.congregacao_id
  LEFT JOIN public.departamentos d ON d.id = c.departamento_id
  LEFT JOIN public.grupos g ON g.id = c.grupo_id
  WHERE c.congregacao_id = p.congregacao_id
    AND c.ativo = true
    AND c.publicado_em <= now()
    AND (c.expira_em IS NULL OR c.expira_em > now())
    AND (
      c.publico_alvo = 'todos'
      OR (
        c.publico_alvo = 'departamento'
        AND EXISTS (
          SELECT 1 FROM public.pessoa_departamentos pd
          WHERE pd.pessoa_id = p.id AND pd.departamento_id = c.departamento_id AND pd.ativo = true
        )
      )
      OR (
        c.publico_alvo = 'grupo'
        AND EXISTS (
          SELECT 1 FROM public.pessoa_grupos pg
          WHERE pg.pessoa_id = p.id AND pg.grupo_id = c.grupo_id AND pg.ativo = true
        )
      )
    )
  ORDER BY c.fixado DESC, c.publicado_em DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limite, 20), 1), 100);
$$;

REVOKE EXECUTE ON FUNCTION public.listar_comunicados_membro(integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.listar_comunicados_membro(integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.validar_comunicado() FROM public, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  departamento_id uuid REFERENCES public.departamentos(id) ON DELETE SET NULL,
  grupo_id uuid REFERENCES public.grupos(id) ON DELETE SET NULL,
  titulo text NOT NULL,
  categoria text NOT NULL,
  descricao text,
  numero_documento text,
  data_documento date,
  validade_em date,
  status text NOT NULL DEFAULT 'ativo',
  storage_path text NOT NULL UNIQUE,
  nome_arquivo text NOT NULL,
  mime_type text NOT NULL,
  tamanho_bytes bigint NOT NULL,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  atualizado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (trim(categoria) <> ''),
  CHECK (trim(storage_path) <> ''),
  CHECK (trim(nome_arquivo) <> ''),
  CHECK (tamanho_bytes > 0),
  CHECK (status IN ('ativo', 'arquivado'))
);

CREATE INDEX IF NOT EXISTS idx_documentos_congregacao_status
  ON public.documentos(congregacao_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documentos_categoria
  ON public.documentos(categoria, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documentos_validade
  ON public.documentos(validade_em) WHERE validade_em IS NOT NULL;

DROP TRIGGER IF EXISTS trg_documentos_updated_at ON public.documentos;
CREATE TRIGGER trg_documentos_updated_at
  BEFORE UPDATE ON public.documentos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.validar_documento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_congregacao uuid;
BEGIN
  NEW.titulo := trim(NEW.titulo);
  NEW.categoria := trim(NEW.categoria);
  NEW.descricao := NULLIF(trim(COALESCE(NEW.descricao, '')), '');
  NEW.numero_documento := NULLIF(trim(COALESCE(NEW.numero_documento, '')), '');

  IF split_part(NEW.storage_path, '/', 1) <> NEW.congregacao_id::text THEN
    RAISE EXCEPTION 'O arquivo deve estar armazenado no diretório da congregação do documento.';
  END IF;

  IF NEW.departamento_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_congregacao FROM public.departamentos WHERE id = NEW.departamento_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O departamento deve pertencer à mesma congregação do documento.';
    END IF;
  END IF;

  IF NEW.grupo_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_congregacao FROM public.grupos WHERE id = NEW.grupo_id;
    IF v_congregacao IS NULL OR v_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O grupo deve pertencer à mesma congregação do documento.';
    END IF;
  END IF;

  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_documento ON public.documentos;
CREATE TRIGGER trg_validar_documento
  BEFORE INSERT OR UPDATE ON public.documentos
  FOR EACH ROW EXECUTE FUNCTION public.validar_documento();

ALTER TABLE public.documentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.documentos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.documentos TO authenticated;

DROP POLICY IF EXISTS "documentos_select_by_permission_and_scope" ON public.documentos;
CREATE POLICY "documentos_select_by_permission_and_scope"
  ON public.documentos FOR SELECT TO authenticated
  USING (
    public.has_permission('documentos.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "documentos_insert_by_permission_and_scope" ON public.documentos;
CREATE POLICY "documentos_insert_by_permission_and_scope"
  ON public.documentos FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('documentos.gerenciar')
    AND criado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "documentos_update_by_permission_and_scope" ON public.documentos;
CREATE POLICY "documentos_update_by_permission_and_scope"
  ON public.documentos FOR UPDATE TO authenticated
  USING (
    public.has_permission('documentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('documentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "documentos_delete_by_permission_and_scope" ON public.documentos;
CREATE POLICY "documentos_delete_by_permission_and_scope"
  ON public.documentos FOR DELETE TO authenticated
  USING (
    public.has_permission('documentos.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documentos-igreja',
  'documentos-igreja',
  false,
  20971520,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "documentos_storage_select_by_permission_and_scope" ON storage.objects;
CREATE POLICY "documentos_storage_select_by_permission_and_scope"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'documentos-igreja'
    AND public.has_permission('documentos.visualizar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "documentos_storage_insert_by_permission_and_scope" ON storage.objects;
CREATE POLICY "documentos_storage_insert_by_permission_and_scope"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documentos-igreja'
    AND public.has_permission('documentos.gerenciar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "documentos_storage_update_by_permission_and_scope" ON storage.objects;
CREATE POLICY "documentos_storage_update_by_permission_and_scope"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'documentos-igreja'
    AND public.has_permission('documentos.gerenciar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  )
  WITH CHECK (
    bucket_id = 'documentos-igreja'
    AND public.has_permission('documentos.gerenciar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "documentos_storage_delete_by_permission_and_scope" ON storage.objects;
CREATE POLICY "documentos_storage_delete_by_permission_and_scope"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'documentos-igreja'
    AND public.has_permission('documentos.gerenciar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

REVOKE EXECUTE ON FUNCTION public.validar_documento() FROM public, anon, authenticated;
