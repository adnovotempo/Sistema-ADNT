BEGIN;
CREATE TABLE public.diaconato_catalogo_funcoes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
 nome text NOT NULL CHECK(length(trim(nome)) BETWEEN 1 AND 120),
 descricao text NOT NULL CHECK(length(trim(descricao)) BETWEEN 1 AND 500),
 ativo boolean NOT NULL DEFAULT true,
 ordem integer NOT NULL DEFAULT 0 CHECK(ordem>=0)
);
CREATE UNIQUE INDEX diaconato_catalogo_nome_unico ON public.diaconato_catalogo_funcoes(congregacao_id,lower(trim(nome)));
ALTER TABLE public.diaconato_catalogo_funcoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.diaconato_catalogo_funcoes FROM anon, authenticated;
GRANT SELECT ON public.diaconato_catalogo_funcoes TO authenticated;
CREATE POLICY diaconato_catalogo_leitura ON public.diaconato_catalogo_funcoes FOR SELECT TO authenticated USING(public.diaconato_acesso(congregacao_id));

INSERT INTO public.diaconato_catalogo_funcoes(congregacao_id,nome,descricao,ordem)
SELECT c.id,v.nome,v.descricao,v.ordem FROM public.congregacoes c CROSS JOIN (VALUES
 ('Abrir a igreja','Chegar com antecedência, abrir a igreja e conferir a preparação do espaço.',0),
 ('Recepção','Receber os participantes, acolher visitantes e orientar sobre os lugares disponíveis.',1),
 ('Ofertas','Organizar o recolhimento das ofertas conforme a orientação da liderança.',2),
 ('Apoio ao altar','Auxiliar a liderança e atender às necessidades do altar durante o culto.',3),
 ('Apoio geral','Acompanhar a organização do ambiente e auxiliar os participantes durante o evento.',4)
) v(nome,descricao,ordem);

CREATE FUNCTION public.salvar_funcao_diaconato(p_congregacao uuid,p_id uuid,p_nome text,p_descricao text,p_ativo boolean,p_ordem integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE rid uuid;
BEGIN
 IF NOT public.diaconato_acesso(p_congregacao,true) THEN RAISE EXCEPTION 'Sem permissão para esta congregação'; END IF;
 IF p_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.diaconato_catalogo_funcoes WHERE id=p_id AND congregacao_id=p_congregacao) THEN RAISE EXCEPTION 'Sem permissão para esta função'; END IF;
 IF p_nome IS NULL OR length(trim(p_nome)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Nome da função deve ter de 1 a 120 caracteres'; END IF;
 IF p_id IS NULL THEN
  INSERT INTO public.diaconato_catalogo_funcoes(congregacao_id,nome,descricao,ativo,ordem) VALUES(p_congregacao,trim(p_nome),trim(p_descricao),p_ativo,p_ordem) RETURNING id INTO rid;
 ELSE
  UPDATE public.diaconato_catalogo_funcoes SET nome=trim(p_nome),descricao=trim(p_descricao),ativo=p_ativo,ordem=p_ordem WHERE id=p_id AND congregacao_id=p_congregacao RETURNING id INTO rid;
 END IF;
 RETURN rid;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Já existe uma função com esse nome nesta congregação';
END $$;
REVOKE ALL ON FUNCTION public.salvar_funcao_diaconato(uuid,uuid,text,text,boolean,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.salvar_funcao_diaconato(uuid,uuid,text,text,boolean,integer) TO authenticated;

CREATE FUNCTION public.listar_diaconato_v2(p_congregacao uuid,p_inicio timestamptz,p_fim timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE resultado jsonb; catalogo jsonb;
BEGIN
 resultado:=public.listar_diaconato(p_congregacao,p_inicio,p_fim);
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'nome',nome,'descricao',descricao,'ativo',ativo,'ordem',ordem) ORDER BY ordem,nome,id),'[]') INTO catalogo FROM public.diaconato_catalogo_funcoes WHERE congregacao_id=p_congregacao;
 RETURN resultado || jsonb_build_object('funcoes',catalogo);
END $$;
REVOKE ALL ON FUNCTION public.listar_diaconato_v2(uuid,timestamptz,timestamptz) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.listar_diaconato_v2(uuid,timestamptz,timestamptz) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
