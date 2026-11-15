BEGIN;
CREATE TABLE public.site_conteudo (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),
 titulo text NOT NULL DEFAULT 'Fé que acolhe. Palavra que transforma.',
 descricao text NOT NULL DEFAULT 'Somos a Assembleia de Deus Novo Tempo. Uma comunidade reunida para adorar a Deus, conhecer sua Palavra e servir ao próximo.',
 imagem_capa text NOT NULL DEFAULT '',
 live_url text NOT NULL DEFAULT '',
 videos jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(videos)='array'),
 fotos jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(fotos)='array')
);
INSERT INTO public.site_conteudo(id) VALUES(true);
ALTER TABLE public.site_conteudo ENABLE ROW LEVEL SECURITY;
CREATE POLICY site_conteudo_publico ON public.site_conteudo FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY site_conteudo_editar ON public.site_conteudo FOR UPDATE TO authenticated USING(public.is_global_user() AND public.has_permission('configuracoes.gerenciar')) WITH CHECK(public.is_global_user() AND public.has_permission('configuracoes.gerenciar'));
GRANT SELECT ON public.site_conteudo TO anon,authenticated;
GRANT UPDATE ON public.site_conteudo TO authenticated;
COMMIT;
