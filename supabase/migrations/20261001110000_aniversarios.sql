BEGIN;
CREATE TABLE public.aniversario_config (
 congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id) ON DELETE CASCADE,
 ativo boolean NOT NULL DEFAULT false,
 grupo_id text NOT NULL DEFAULT '',
 hora integer NOT NULL DEFAULT 9 CHECK(hora BETWEEN 0 AND 23),
 mensagem text NOT NULL DEFAULT 'Hoje celebramos a vida de {nome}! A AD Novo Tempo deseja um feliz aniversário. Que Deus abençoe sua vida!',
 CHECK(length(mensagem) BETWEEN 1 AND 2000), CHECK(NOT ativo OR length(trim(grupo_id))>0)
);
ALTER TABLE public.aniversario_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY aniversario_config_read ON public.aniversario_config FOR SELECT TO authenticated USING(public.has_permission('configuracoes.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
CREATE POLICY aniversario_config_write ON public.aniversario_config FOR ALL TO authenticated USING(public.has_permission('configuracoes.gerenciar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao())) WITH CHECK(public.has_permission('configuracoes.gerenciar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
GRANT SELECT,INSERT,UPDATE ON public.aniversario_config TO authenticated;
CREATE TABLE public.aniversario_envios (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
 congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id), dia date NOT NULL, grupo_id text NOT NULL, mensagem text NOT NULL,
 status text NOT NULL DEFAULT 'pendente' CHECK(status IN('pendente','processando','enviado','falhou','verificar')),
 criado_em timestamptz NOT NULL DEFAULT now(), enviado_em timestamptz, erro text,
 UNIQUE(pessoa_id,dia)
);
ALTER TABLE public.aniversario_envios ENABLE ROW LEVEL SECURITY;
CREATE POLICY aniversario_envios_read ON public.aniversario_envios FOR SELECT TO authenticated USING(public.has_permission('configuracoes.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
GRANT SELECT ON public.aniversario_envios TO authenticated;
GRANT ALL ON public.aniversario_config,public.aniversario_envios TO service_role;
CREATE FUNCTION public.preparar_aniversarios() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; h integer := extract(hour FROM now() AT TIME ZONE 'America/Sao_Paulo');
BEGIN
 INSERT INTO public.aniversario_envios(pessoa_id,congregacao_id,dia,grupo_id,mensagem)
 SELECT p.id,p.congregacao_id,d,c.grupo_id,replace(c.mensagem,'{nome}',coalesce(nullif(p.nome_preferencial,''),p.nome_completo))
 FROM public.pessoas p JOIN public.aniversario_config c ON c.congregacao_id=p.congregacao_id
 WHERE c.ativo AND h>=c.hora AND p.status='ativo' AND p.data_nascimento<d
 AND (to_char(p.data_nascimento,'MM-DD')=to_char(d,'MM-DD') OR (to_char(p.data_nascimento,'MM-DD')='02-29' AND to_char(d,'MM-DD')='02-28' AND extract(month FROM d+1)=3))
 ON CONFLICT(pessoa_id,dia) DO NOTHING;
 -- Nunca reenviar silenciosamente uma tentativa cujo resultado seja desconhecido.
 UPDATE public.aniversario_envios SET status='verificar',erro='Tentativa interrompida. Confira o provedor antes de qualquer reenvio.' WHERE status='processando' AND criado_em<now()-interval '1 day';
END $$;
REVOKE ALL ON FUNCTION public.preparar_aniversarios() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.preparar_aniversarios() TO service_role;
COMMIT;
