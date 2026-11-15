/*
# Fotos de pessoas — Supabase Storage

Cria um bucket privado para as fotos e limita leitura/escrita pelas mesmas
permissões e pelo mesmo escopo de congregação usados no módulo de Pessoas.
O primeiro segmento do caminho de cada arquivo é o UUID da congregação.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pessoas-fotos',
  'pessoas-fotos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "pessoas_fotos_select_by_permission_and_scope" ON storage.objects;
CREATE POLICY "pessoas_fotos_select_by_permission_and_scope"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'pessoas-fotos'
    AND public.has_permission('pessoas.visualizar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "pessoas_fotos_insert_by_permission_and_scope" ON storage.objects;
CREATE POLICY "pessoas_fotos_insert_by_permission_and_scope"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'pessoas-fotos'
    AND (
      public.has_permission('pessoas.criar')
      OR public.has_permission('pessoas.editar')
    )
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "pessoas_fotos_update_by_permission_and_scope" ON storage.objects;
CREATE POLICY "pessoas_fotos_update_by_permission_and_scope"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'pessoas-fotos'
    AND public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  )
  WITH CHECK (
    bucket_id = 'pessoas-fotos'
    AND public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );

DROP POLICY IF EXISTS "pessoas_fotos_delete_by_permission_and_scope" ON storage.objects;
CREATE POLICY "pessoas_fotos_delete_by_permission_and_scope"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'pessoas-fotos'
    AND (
      public.has_permission('pessoas.editar')
      OR public.has_permission('pessoas.excluir')
    )
    AND (
      public.is_global_user()
      OR split_part(name, '/', 1) = public.get_current_user_congregacao()::text
    )
  );
