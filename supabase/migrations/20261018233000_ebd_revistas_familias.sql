-- Extensão incremental: não modifica migrations já aplicadas.
BEGIN;
ALTER TABLE public.familias ADD COLUMN codigo bigint;
CREATE SEQUENCE public.familias_codigo_seq;
WITH numbered AS (SELECT id,row_number() OVER (ORDER BY created_at,id) AS n FROM public.familias)
UPDATE public.familias f SET codigo=n.n FROM numbered n WHERE n.id=f.id;
SELECT setval('public.familias_codigo_seq',COALESCE((SELECT max(codigo) FROM public.familias),0)+1,false);
ALTER TABLE public.familias ALTER COLUMN codigo SET NOT NULL;
ALTER TABLE public.familias ADD CONSTRAINT familias_codigo_unique UNIQUE(codigo);
ALTER SEQUENCE public.familias_codigo_seq OWNED BY public.familias.codigo;
GRANT USAGE ON SEQUENCE public.familias_codigo_seq TO authenticated;
CREATE FUNCTION public.proteger_codigo_familia() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.codigo IS DISTINCT FROM OLD.codigo THEN RAISE EXCEPTION 'Código imutável'; END IF;
 IF TG_OP='INSERT' THEN NEW.codigo:=nextval('public.familias_codigo_seq'); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_codigo_familia() FROM public;
-- A sequência é atribuída no servidor e nunca reutiliza códigos excluídos.
CREATE TRIGGER proteger_codigo_familia BEFORE INSERT OR UPDATE ON public.familias FOR EACH ROW EXECUTE FUNCTION public.proteger_codigo_familia();

CREATE TABLE public.ebd_revista_periodos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
 ano int NOT NULL CHECK(ano BETWEEN 2020 AND 2200), trimestre int NOT NULL CHECK(trimestre BETWEEN 1 AND 4),
 encerrado boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(congregacao_id,ano,trimestre)
);
CREATE TABLE public.ebd_revista_pix (
 congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id), chave text NOT NULL, tipo text NOT NULL CHECK(tipo IN ('cpf','cnpj','telefone','email','aleatoria')),
 beneficiario text NOT NULL CHECK(length(beneficiario) BETWEEN 1 AND 25), banco text NOT NULL, cidade text NOT NULL CHECK(length(cidade) BETWEEN 1 AND 15)
);
CREATE TABLE public.ebd_revista_tipos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 nome text NOT NULL CHECK(length(trim(nome))>0), preco_centavos int NOT NULL CHECK(preco_centavos>=0),
 recebido int NOT NULL DEFAULT 0 CHECK(recebido>=0), UNIQUE(periodo_id,nome)
);
CREATE TABLE public.ebd_revista_pedidos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 tipo_id uuid NOT NULL REFERENCES public.ebd_revista_tipos(id), pessoa_id uuid NOT NULL REFERENCES public.pessoas(id),
 turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id), familia_id uuid REFERENCES public.familias(id),
 quantidade int NOT NULL CHECK(quantidade BETWEEN 1 AND 100), entregue int NOT NULL DEFAULT 0 CHECK(entregue>=0 AND entregue<=quantidade),
 preco_centavos int NOT NULL CHECK(preco_centavos>=0), confirmado boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(periodo_id,pessoa_id,tipo_id)
);
CREATE TABLE public.ebd_revista_responsaveis (
 periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id), grupo_id uuid NOT NULL,
 pessoa_id uuid NOT NULL REFERENCES public.pessoas(id), PRIMARY KEY(periodo_id,grupo_id)
);
CREATE TABLE public.ebd_revista_pagamentos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 grupo_id uuid NOT NULL, valor_centavos int NOT NULL CHECK(valor_centavos>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.ebd_alunos_trimestre (
 periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id), pessoa_id uuid NOT NULL REFERENCES public.pessoas(id),
 turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id), PRIMARY KEY(periodo_id,pessoa_id,turma_id)
);
CREATE FUNCTION public.ebd_revistas_acesso(p_periodo uuid,p_editar boolean DEFAULT false) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_permission(CASE WHEN p_editar THEN 'ensino.gerenciar' ELSE 'ensino.visualizar' END)
 AND EXISTS(SELECT 1 FROM public.ebd_revista_periodos WHERE id=p_periodo AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao())) $$;
REVOKE ALL ON FUNCTION public.ebd_revistas_acesso(uuid,boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.ebd_revistas_acesso(uuid,boolean) TO authenticated;
ALTER TABLE public.ebd_revista_periodos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_periodos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_periodos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_periodos FOR SELECT TO authenticated USING (public.has_permission('ensino.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
ALTER TABLE public.ebd_revista_pix ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pix FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pix TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pix FOR SELECT TO authenticated USING (public.has_permission('ensino.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
ALTER TABLE public.ebd_revista_tipos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_tipos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_tipos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_tipos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pedidos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pedidos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pedidos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_responsaveis ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_responsaveis FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_responsaveis TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_responsaveis FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_pagamentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pagamentos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pagamentos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pagamentos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_alunos_trimestre ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_alunos_trimestre FROM anon,authenticated;
GRANT SELECT ON public.ebd_alunos_trimestre TO authenticated;
CREATE POLICY leitura ON public.ebd_alunos_trimestre FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));

CREATE FUNCTION public.cadastro_revistas_ebd(p_congregacao uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_permission('ensino.visualizar') OR NOT(public.is_global_user() OR p_congregacao=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 RETURN jsonb_build_object(
 'people',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'nome_completo',nome_completo,'familia_id',familia_id,'papel_familia',papel_familia,'whatsapp',whatsapp,'telefone',telefone,'foto_url',foto_url) ORDER BY nome_completo,id) FROM public.pessoas WHERE congregacao_id=p_congregacao),'[]'::jsonb),
 'families',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'codigo',f.codigo) ORDER BY f.codigo) FROM public.familias f WHERE EXISTS(SELECT 1 FROM public.pessoas p WHERE p.familia_id=f.id AND p.congregacao_id=p_congregacao)),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.cadastro_revistas_ebd(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.cadastro_revistas_ebd(uuid) TO authenticated;

-- Todas as mutações passam por uma única transação, com lock do trimestre.
CREATE FUNCTION public.gerenciar_revistas_ebd(p_acao text,p_dados jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; cid uuid; rid uuid; tid uuid; person record; cls record; typ record; ord record;
 qty int; amount int; gid uuid; total bigint; paid bigint; oldp uuid;
BEGIN
 IF p_acao='abrir' THEN
  cid:=(p_dados->>'congregacao_id')::uuid;
  IF NOT public.has_permission('ensino.gerenciar') OR NOT(public.is_global_user() OR cid=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  INSERT INTO public.ebd_revista_periodos(congregacao_id,ano,trimestre) VALUES(cid,(p_dados->>'ano')::int,(p_dados->>'trimestre')::int) RETURNING id INTO pid;
  INSERT INTO public.ebd_alunos_trimestre SELECT pid,m.pessoa_id,m.turma_id FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id=m.turma_id WHERE t.congregacao_id=cid AND t.tipo='ebd' AND m.status='ativa';
  RETURN pid;
 END IF;
 IF p_acao='pix' THEN
  cid:=(p_dados->>'congregacao_id')::uuid;
  IF NOT public.has_permission('ensino.gerenciar') OR NOT(public.is_global_user() OR cid=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  INSERT INTO public.ebd_revista_pix VALUES(cid,p_dados->>'chave',p_dados->>'tipo',p_dados->>'beneficiario',p_dados->>'banco',p_dados->>'cidade')
  ON CONFLICT(congregacao_id) DO UPDATE SET chave=excluded.chave,tipo=excluded.tipo,beneficiario=excluded.beneficiario,banco=excluded.banco,cidade=excluded.cidade;
  RETURN cid;
 END IF;
 pid:=(p_dados->>'periodo_id')::uuid;
 IF NOT public.ebd_revistas_acesso(pid,true) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 SELECT congregacao_id INTO cid FROM public.ebd_revista_periodos WHERE id=pid FOR UPDATE;
 IF p_acao='encerrar' THEN UPDATE public.ebd_revista_periodos SET encerrado=NOT encerrado WHERE id=pid; RETURN pid; END IF;
 IF (SELECT encerrado FROM public.ebd_revista_periodos WHERE id=pid) THEN RAISE EXCEPTION 'Trimestre encerrado'; END IF;
 IF p_acao='tipo' THEN
  INSERT INTO public.ebd_revista_tipos(periodo_id,nome,preco_centavos) VALUES(pid,trim(p_dados->>'nome'),(p_dados->>'preco_centavos')::int) RETURNING id INTO rid;
 ELSIF p_acao='preco' THEN
  IF EXISTS(SELECT 1 FROM public.ebd_revista_pedidos WHERE tipo_id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid AND confirmado) THEN RAISE EXCEPTION 'Preço já confirmado: mantenha o histórico e cadastre outro tipo'; END IF;
  UPDATE public.ebd_revista_tipos SET preco_centavos=(p_dados->>'preco_centavos')::int WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid RETURNING id INTO rid;
  UPDATE public.ebd_revista_pedidos SET preco_centavos=(p_dados->>'preco_centavos')::int WHERE tipo_id=rid AND periodo_id=pid;
 ELSIF p_acao='estoque' THEN
  UPDATE public.ebd_revista_tipos SET recebido=recebido+(p_dados->>'quantidade')::int WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid RETURNING id INTO rid;
  IF (p_dados->>'quantidade')::int<=0 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
 ELSIF p_acao='pedido' THEN
  SELECT * INTO person FROM public.pessoas WHERE id=(p_dados->>'pessoa_id')::uuid AND congregacao_id=cid;
  SELECT * INTO cls FROM public.ensino_turmas WHERE id=(p_dados->>'turma_id')::uuid AND congregacao_id=cid AND tipo='ebd';
  SELECT * INTO typ FROM public.ebd_revista_tipos WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid;
  IF person.id IS NULL OR cls.id IS NULL OR typ.id IS NULL THEN RAISE EXCEPTION 'Pessoa, classe ou revista inválida'; END IF;
  INSERT INTO public.ebd_revista_pedidos(periodo_id,tipo_id,pessoa_id,turma_id,familia_id,quantidade,preco_centavos,confirmado)
  VALUES(pid,typ.id,person.id,cls.id,person.familia_id,(p_dados->>'quantidade')::int,typ.preco_centavos,COALESCE((p_dados->>'confirmado')::boolean,false)) RETURNING id INTO rid;
 ELSIF p_acao IN ('confirmar','entregar','excluir') THEN
  SELECT * INTO ord FROM public.ebd_revista_pedidos WHERE id=(p_dados->>'id')::uuid AND periodo_id=pid FOR UPDATE;
  IF ord.id IS NULL THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
  rid:=ord.id;
  IF p_acao='confirmar' THEN UPDATE public.ebd_revista_pedidos SET confirmado=true WHERE id=ord.id;
  ELSIF p_acao='entregar' THEN
   qty:=(p_dados->>'quantidade')::int;
   SELECT * INTO typ FROM public.ebd_revista_tipos WHERE id=ord.tipo_id;
   IF NOT ord.confirmado OR qty<=0 OR ord.entregue+qty>ord.quantidade OR qty>typ.recebido-(SELECT COALESCE(sum(entregue),0) FROM public.ebd_revista_pedidos WHERE tipo_id=typ.id) THEN RAISE EXCEPTION 'Entrega excede pedido ou estoque'; END IF;
   UPDATE public.ebd_revista_pedidos SET entregue=entregue+qty WHERE id=ord.id;
  ELSE
   gid:=COALESCE(ord.familia_id,ord.pessoa_id);
   IF ord.entregue>0 OR EXISTS(SELECT 1 FROM public.ebd_revista_pagamentos WHERE periodo_id=pid AND grupo_id=gid) THEN RAISE EXCEPTION 'Pedido com entrega ou pagamento não pode ser excluído'; END IF;
   DELETE FROM public.ebd_revista_pedidos WHERE id=ord.id;
  END IF;
 ELSIF p_acao IN ('responsavel','pagar') THEN
  gid:=(p_dados->>'grupo_id')::uuid;
  SELECT COALESCE(sum(quantidade::bigint*preco_centavos),0) INTO total FROM public.ebd_revista_pedidos WHERE periodo_id=pid AND COALESCE(familia_id,pessoa_id)=gid AND confirmado;
  IF total<=0 THEN RAISE EXCEPTION 'Cobrança inválida'; END IF;
  IF p_acao='pagar' THEN
   amount:=(p_dados->>'valor_centavos')::int;
   SELECT COALESCE(sum(valor_centavos),0) INTO paid FROM public.ebd_revista_pagamentos WHERE periodo_id=pid AND grupo_id=gid;
   IF amount<=0 OR paid+amount>total THEN RAISE EXCEPTION 'Valor excede saldo'; END IF;
   INSERT INTO public.ebd_revista_pagamentos(periodo_id,grupo_id,valor_centavos) VALUES(pid,gid,amount) RETURNING id INTO rid;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM public.pessoas WHERE id=(p_dados->>'pessoa_id')::uuid AND congregacao_id=cid) THEN RAISE EXCEPTION 'Responsável inválido'; END IF;
   INSERT INTO public.ebd_revista_responsaveis VALUES(pid,gid,(p_dados->>'pessoa_id')::uuid) ON CONFLICT(periodo_id,grupo_id) DO UPDATE SET pessoa_id=excluded.pessoa_id;
   rid:=gid;
  END IF;
 ELSIF p_acao='copiar' THEN
  oldp:=(p_dados->>'origem_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.ebd_revista_periodos WHERE id=oldp AND congregacao_id=cid AND id<>pid) THEN RAISE EXCEPTION 'Origem inválida'; END IF;
  INSERT INTO public.ebd_revista_tipos(periodo_id,nome,preco_centavos) SELECT pid,nome,preco_centavos FROM public.ebd_revista_tipos WHERE periodo_id=oldp ON CONFLICT DO NOTHING;
  INSERT INTO public.ebd_revista_pedidos(periodo_id,tipo_id,pessoa_id,turma_id,familia_id,quantidade,preco_centavos)
  SELECT pid,nt.id,o.pessoa_id,o.turma_id,p.familia_id,o.quantidade,nt.preco_centavos FROM public.ebd_revista_pedidos o
  JOIN public.ebd_revista_tipos ot ON ot.id=o.tipo_id JOIN public.ebd_revista_tipos nt ON nt.periodo_id=pid AND nt.nome=ot.nome
  JOIN public.pessoas p ON p.id=o.pessoa_id AND p.congregacao_id=cid
  JOIN public.ensino_turmas t ON t.id=o.turma_id AND t.congregacao_id=cid
  WHERE o.periodo_id=oldp AND o.confirmado ON CONFLICT DO NOTHING;
  rid:=pid;
 ELSIF p_acao='alunos' THEN
  INSERT INTO public.ebd_alunos_trimestre SELECT pid,m.pessoa_id,m.turma_id FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id=m.turma_id WHERE t.congregacao_id=cid AND t.tipo='ebd' AND m.status='ativa' ON CONFLICT DO NOTHING;
  rid:=pid;
 ELSE RAISE EXCEPTION 'Ação inválida'; END IF;
 IF rid IS NULL THEN RAISE EXCEPTION 'Registro não encontrado'; END IF;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.gerenciar_revistas_ebd(text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.gerenciar_revistas_ebd(text,jsonb) TO authenticated;
-- Novas matrículas alimentam o trimestre aberto correspondente à data da matrícula.
CREATE FUNCTION public.ebd_registrar_aluno_trimestre() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='ativa' THEN
  INSERT INTO public.ebd_alunos_trimestre(periodo_id,pessoa_id,turma_id)
  SELECT q.id,NEW.pessoa_id,NEW.turma_id FROM public.ebd_revista_periodos q
  JOIN public.ensino_turmas t ON t.congregacao_id=q.congregacao_id AND t.id=NEW.turma_id AND t.tipo='ebd'
  WHERE NOT q.encerrado AND q.ano=extract(year FROM NEW.data_matricula)::int
  AND q.trimestre=extract(quarter FROM NEW.data_matricula)::int ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ebd_registrar_aluno_trimestre() FROM public;
CREATE TRIGGER ebd_registrar_aluno_trimestre AFTER INSERT OR UPDATE ON public.ensino_matriculas FOR EACH ROW EXECUTE FUNCTION public.ebd_registrar_aluno_trimestre();
NOTIFY pgrst,'reload schema';
COMMIT;
