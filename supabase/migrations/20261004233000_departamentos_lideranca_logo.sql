BEGIN;
ALTER TABLE public.departamentos ADD COLUMN logo_path text;
CREATE TABLE public.departamento_lideranca (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 departamento_id uuid NOT NULL REFERENCES public.departamentos(id) ON DELETE CASCADE,
 pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
 funcao text NOT NULL CHECK (funcao IN ('Líder','Vice-líder','Coordenador(a)','Secretário(a)','Tesoureiro(a)','Regente','Conselheiro(a)')),
 data_entrada date NOT NULL DEFAULT CURRENT_DATE,
 ativo boolean NOT NULL DEFAULT true,
 UNIQUE(departamento_id,pessoa_id)
);
-- Copia funções de liderança reconhecidas; os vínculos anteriores são preservados.
INSERT INTO public.departamento_lideranca(departamento_id,pessoa_id,funcao,data_entrada)
SELECT departamento_id,pessoa_id,
 CASE lower(trim(funcao))
 WHEN 'líder' THEN 'Líder' WHEN 'lider' THEN 'Líder'
 WHEN 'vice-líder' THEN 'Vice-líder' WHEN 'vice-lider' THEN 'Vice-líder'
 WHEN 'regente' THEN 'Regente' WHEN 'secretário' THEN 'Secretário(a)'
 WHEN 'secretária' THEN 'Secretário(a)' WHEN 'secretário(a)' THEN 'Secretário(a)'
 WHEN 'tesoureiro' THEN 'Tesoureiro(a)' WHEN 'tesoureira' THEN 'Tesoureiro(a)'
 WHEN 'tesoureiro(a)' THEN 'Tesoureiro(a)' WHEN 'coordenador' THEN 'Coordenador(a)'
 WHEN 'coordenadora' THEN 'Coordenador(a)' WHEN 'coordenador(a)' THEN 'Coordenador(a)'
 WHEN 'conselheiro' THEN 'Conselheiro(a)' WHEN 'conselheira' THEN 'Conselheiro(a)'
 WHEN 'conselheiro(a)' THEN 'Conselheiro(a)' END,
 COALESCE(data_entrada,CURRENT_DATE)
FROM public.pessoa_departamentos
WHERE ativo AND lower(trim(funcao)) IN ('líder','lider','vice-líder','vice-lider','regente','secretário','secretária','secretário(a)','tesoureiro','tesoureira','tesoureiro(a)','coordenador','coordenadora','coordenador(a)','conselheiro','conselheira','conselheiro(a)')
ON CONFLICT(departamento_id,pessoa_id) DO NOTHING;
ALTER TABLE public.departamento_lideranca ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.departamento_lideranca TO authenticated;
REVOKE ALL ON public.departamento_lideranca FROM anon;
CREATE POLICY lideranca_read ON public.departamento_lideranca FOR SELECT TO authenticated
 USING (public.has_permission('departamentos.visualizar') AND EXISTS (
 SELECT 1 FROM public.departamentos d WHERE d.id=departamento_id AND (public.is_global_user() OR d.congregacao_id=public.get_current_user_congregacao())));
CREATE POLICY lideranca_write ON public.departamento_lideranca FOR ALL TO authenticated
 USING (public.has_permission('departamentos.gerenciar') AND EXISTS (
 SELECT 1 FROM public.departamentos d WHERE d.id=departamento_id AND (public.is_global_user() OR d.congregacao_id=public.get_current_user_congregacao())))
 WITH CHECK (public.has_permission('departamentos.gerenciar') AND EXISTS (
 SELECT 1 FROM public.departamentos d JOIN public.pessoas p ON p.id=pessoa_id
 WHERE d.id=departamento_id AND p.congregacao_id=d.congregacao_id AND (public.is_global_user() OR d.congregacao_id=public.get_current_user_congregacao())));
-- Liderança independente: não insere, remove nem transfere pessoa_departamentos.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('departamentos-logos','departamentos-logos',false,5242880,ARRAY['image/png','image/jpeg','image/webp']);
CREATE POLICY departamentos_logo_read ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='departamentos-logos' AND public.has_permission('departamentos.visualizar')
 AND (public.is_global_user() OR split_part(name,'/',1)=public.get_current_user_congregacao()::text));
CREATE POLICY departamentos_logo_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='departamentos-logos' AND public.has_permission('departamentos.gerenciar')
 AND EXISTS(SELECT 1 FROM public.congregacoes c WHERE c.id::text=split_part(name,'/',1))
 AND (public.is_global_user() OR split_part(name,'/',1)=public.get_current_user_congregacao()::text));
CREATE POLICY departamentos_logo_delete ON storage.objects FOR DELETE TO authenticated
 USING (bucket_id='departamentos-logos' AND public.has_permission('departamentos.gerenciar')
 AND (public.is_global_user() OR split_part(name,'/',1)=public.get_current_user_congregacao()::text));
NOTIFY pgrst, 'reload schema';
COMMIT;
