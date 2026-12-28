-- Assinaturas do pastor e do secretário em área privada do armazenamento.
-- Antes ficavam na pasta pública do site, onde qualquer pessoa baixava sem login.
-- Leitura: quem está logado e usa as assinaturas (cartões, documentos,
-- configurações) e o membro com Portal ativo, que desenha o próprio cartão.
-- Envio e troca: só administrador geral com permissão de configurações.
-- Pode ser executado mais de uma vez.
BEGIN;

DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('assinaturas', 'assinaturas', false, 1048576, ARRAY['image/png'])
    ON CONFLICT (id) DO UPDATE SET public = false,
      file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
  END IF;
END $$;

DROP POLICY IF EXISTS assinaturas_leitura ON storage.objects;
CREATE POLICY assinaturas_leitura ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'assinaturas' AND (
    public.has_permission('cartoes.visualizar')
    OR public.has_permission('documentos.gerenciar')
    OR public.has_permission('configuracoes.gerenciar')
    OR public.get_current_member_person_id() IS NOT NULL));

DROP POLICY IF EXISTS assinaturas_envio ON storage.objects;
CREATE POLICY assinaturas_envio ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'assinaturas' AND public.is_global_user() AND public.has_permission('configuracoes.gerenciar'));

DROP POLICY IF EXISTS assinaturas_troca ON storage.objects;
CREATE POLICY assinaturas_troca ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'assinaturas' AND public.is_global_user() AND public.has_permission('configuracoes.gerenciar'))
  WITH CHECK (bucket_id = 'assinaturas' AND public.is_global_user() AND public.has_permission('configuracoes.gerenciar'));

DROP POLICY IF EXISTS assinaturas_exclusao ON storage.objects;
CREATE POLICY assinaturas_exclusao ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'assinaturas' AND public.is_global_user() AND public.has_permission('configuracoes.gerenciar'));

COMMIT;
