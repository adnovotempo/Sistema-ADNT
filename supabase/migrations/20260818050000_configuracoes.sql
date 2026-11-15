/*
# Configurações institucionais

Adiciona configurações complementares por congregação. As informações de
autorização dos usuários continuam protegidas nas tabelas existentes; esta
tabela armazena somente dados institucionais e canais oficiais.
*/

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('configuracoes.visualizar', 'Visualizar configurações', 'Permite consultar as configurações institucionais', 'configuracoes'),
  ('configuracoes.gerenciar', 'Gerenciar configurações', 'Permite editar as configurações institucionais', 'configuracoes')
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.configuracoes_congregacao (
  congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id) ON DELETE CASCADE,
  cnpj text,
  telefone text,
  whatsapp text,
  email text,
  site_url text,
  instagram_url text,
  youtube_url text,
  slogan text,
  horario_atendimento text,
  observacoes text,
  atualizado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email IS NULL OR email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  CHECK (site_url IS NULL OR site_url ~* '^https?://'),
  CHECK (instagram_url IS NULL OR instagram_url ~* '^https?://'),
  CHECK (youtube_url IS NULL OR youtube_url ~* '^https?://')
);

DROP TRIGGER IF EXISTS trg_configuracoes_congregacao_updated_at ON public.configuracoes_congregacao;
CREATE TRIGGER trg_configuracoes_congregacao_updated_at
  BEFORE UPDATE ON public.configuracoes_congregacao
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.preparar_configuracoes_congregacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.cnpj := NULLIF(trim(COALESCE(NEW.cnpj, '')), '');
  NEW.telefone := NULLIF(trim(COALESCE(NEW.telefone, '')), '');
  NEW.whatsapp := NULLIF(trim(COALESCE(NEW.whatsapp, '')), '');
  NEW.email := NULLIF(lower(trim(COALESCE(NEW.email, ''))), '');
  NEW.site_url := NULLIF(trim(COALESCE(NEW.site_url, '')), '');
  NEW.instagram_url := NULLIF(trim(COALESCE(NEW.instagram_url, '')), '');
  NEW.youtube_url := NULLIF(trim(COALESCE(NEW.youtube_url, '')), '');
  NEW.slogan := NULLIF(trim(COALESCE(NEW.slogan, '')), '');
  NEW.horario_atendimento := NULLIF(trim(COALESCE(NEW.horario_atendimento, '')), '');
  NEW.observacoes := NULLIF(trim(COALESCE(NEW.observacoes, '')), '');
  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_preparar_configuracoes_congregacao ON public.configuracoes_congregacao;
CREATE TRIGGER trg_preparar_configuracoes_congregacao
  BEFORE INSERT OR UPDATE ON public.configuracoes_congregacao
  FOR EACH ROW EXECUTE FUNCTION public.preparar_configuracoes_congregacao();

ALTER TABLE public.configuracoes_congregacao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.configuracoes_congregacao FROM anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.configuracoes_congregacao TO authenticated;

DROP POLICY IF EXISTS "configuracoes_select_by_permission_and_scope" ON public.configuracoes_congregacao;
CREATE POLICY "configuracoes_select_by_permission_and_scope"
  ON public.configuracoes_congregacao FOR SELECT TO authenticated
  USING (
    public.has_permission('configuracoes.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "configuracoes_insert_by_permission_and_scope" ON public.configuracoes_congregacao;
CREATE POLICY "configuracoes_insert_by_permission_and_scope"
  ON public.configuracoes_congregacao FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('configuracoes.gerenciar')
    AND atualizado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "configuracoes_update_by_permission_and_scope" ON public.configuracoes_congregacao;
CREATE POLICY "configuracoes_update_by_permission_and_scope"
  ON public.configuracoes_congregacao FOR UPDATE TO authenticated
  USING (
    public.has_permission('configuracoes.gerenciar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('configuracoes.gerenciar')
    AND atualizado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

REVOKE EXECUTE ON FUNCTION public.preparar_configuracoes_congregacao() FROM public, anon, authenticated;
