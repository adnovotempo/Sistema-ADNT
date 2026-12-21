-- Estoque dos itens da Loja e pedido de cartão de membro impresso pelo Portal.
-- Pode ser executado mais de uma vez.
BEGIN;

-- ============================================================
-- LOJA: ESTOQUE
-- ============================================================

-- NULL = item sem controle de estoque (continua como antes).
ALTER TABLE public.loja_itens ADD COLUMN IF NOT EXISTS estoque integer;
ALTER TABLE public.loja_itens DROP CONSTRAINT IF EXISTS loja_itens_estoque_check;
ALTER TABLE public.loja_itens ADD CONSTRAINT loja_itens_estoque_check CHECK (estoque IS NULL OR estoque BETWEEN 0 AND 100000);
-- Marca a linha do pedido que baixou estoque, para devolver só o que saiu.
ALTER TABLE public.loja_pedido_itens ADD COLUMN IF NOT EXISTS baixou_estoque boolean NOT NULL DEFAULT false;

-- O membro faz o pedido para si ou para pessoas da família. O item com
-- estoque controlado só entra se houver quantidade, e ela já fica reservada.
CREATE OR REPLACE FUNCTION public.loja_criar_pedido(p_itens jsonb, p_forma text, p_observacoes text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_pedido uuid;
  v_linha jsonb;
  v_item public.loja_itens%ROWTYPE;
  v_para uuid;
  v_qtd integer;
  v_total bigint := 0;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status = 'ativo';
  IF NOT FOUND THEN RAISE EXCEPTION 'Seu acesso ao Portal do Membro não está ativo.' USING ERRCODE = '42501'; END IF;
  IF p_forma NOT IN ('pix', 'na_igreja') THEN RAISE EXCEPTION 'Escolha como vai pagar.'; END IF;
  IF jsonb_typeof(p_itens) IS DISTINCT FROM 'array' OR jsonb_array_length(p_itens) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'O carrinho está vazio.';
  END IF;

  INSERT INTO public.loja_pedidos (congregacao_id, pessoa_id, forma_pagamento, total_centavos, observacoes)
  VALUES (v_pessoa.congregacao_id, v_pessoa.id, p_forma, 0, NULLIF(left(trim(p_observacoes), 500), ''))
  RETURNING id INTO v_pedido;

  FOR v_linha IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    SELECT * INTO v_item FROM public.loja_itens
    WHERE id = (v_linha->>'item_id')::uuid AND ativo AND congregacao_id = v_pessoa.congregacao_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Um dos itens não está mais disponível.'; END IF;
    v_qtd := (v_linha->>'quantidade')::integer;
    IF v_qtd IS NULL OR v_qtd NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
    IF v_item.estoque IS NOT NULL AND v_item.estoque < v_qtd THEN
      RAISE EXCEPTION '%', CASE WHEN v_item.estoque = 0 THEN v_item.nome || ' está esgotado.'
        ELSE 'Só há ' || v_item.estoque || ' unidade(s) de ' || v_item.nome || ' em estoque.' END;
    END IF;
    v_para := NULLIF(v_linha->>'para_pessoa_id', '')::uuid;
    IF v_para IS NOT NULL AND v_para <> v_pessoa.id AND NOT EXISTS (
      SELECT 1 FROM public.pessoas f WHERE f.id = v_para AND f.status = 'ativo' AND v_pessoa.familia_id IS NOT NULL AND f.familia_id = v_pessoa.familia_id) THEN
      RAISE EXCEPTION 'Você só pode pedir para você ou para a sua família.';
    END IF;
    INSERT INTO public.loja_pedido_itens (pedido_id, item_id, para_pessoa_id, nome, quantidade, preco_centavos, baixou_estoque)
    VALUES (v_pedido, v_item.id, COALESCE(v_para, v_pessoa.id), v_item.nome, v_qtd, v_item.preco_centavos, v_item.estoque IS NOT NULL);
    IF v_item.estoque IS NOT NULL THEN
      UPDATE public.loja_itens SET estoque = estoque - v_qtd, updated_at = now() WHERE id = v_item.id;
    END IF;
    v_total := v_total + v_qtd::bigint * v_item.preco_centavos;
  END LOOP;

  IF v_total > 10000000 THEN RAISE EXCEPTION 'Pedido acima do limite.'; END IF;
  UPDATE public.loja_pedidos SET total_centavos = v_total,
    -- Pedido sem valor já fica pago.
    status = CASE WHEN v_total = 0 THEN 'pago' ELSE status END, pago_em = CASE WHEN v_total = 0 THEN now() END,
    pago_via = CASE WHEN v_total = 0 THEN 'igreja' END
  WHERE id = v_pedido;

  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.auth_user_id, 'Novo pedido na Loja',
    v_pessoa.nome_completo || ' fez um pedido (' || CASE WHEN p_forma = 'pix' THEN 'Pix' ELSE 'pagamento na igreja' END || ').',
    'informativo', '/dashboard/loja', 'loja-pedido-' || v_pedido::text || '-' || u.auth_user_id::text
  FROM public.usuarios_com_permissao('loja.gerenciar', v_pessoa.congregacao_id) u
  ON CONFLICT (chave_unica) DO NOTHING;
  RETURN v_pedido;
END $$;

-- Pedido cancelado devolve o estoque; pedido reaberto volta a reservar.
CREATE OR REPLACE FUNCTION public.loja_estoque_pedido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'cancelado' AND OLD.status <> 'cancelado' THEN
    UPDATE public.loja_itens i SET estoque = LEAST(i.estoque + l.qtd, 100000), updated_at = now()
    FROM (SELECT item_id, sum(quantidade)::integer AS qtd FROM public.loja_pedido_itens
          WHERE pedido_id = NEW.id AND baixou_estoque GROUP BY item_id) l
    WHERE i.id = l.item_id AND i.estoque IS NOT NULL;
  ELSIF OLD.status = 'cancelado' AND NEW.status <> 'cancelado' THEN
    UPDATE public.loja_itens i SET estoque = GREATEST(i.estoque - l.qtd, 0), updated_at = now()
    FROM (SELECT item_id, sum(quantidade)::integer AS qtd FROM public.loja_pedido_itens
          WHERE pedido_id = NEW.id AND baixou_estoque GROUP BY item_id) l
    WHERE i.id = l.item_id AND i.estoque IS NOT NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS loja_estoque_pedido ON public.loja_pedidos;
CREATE TRIGGER loja_estoque_pedido AFTER UPDATE OF status ON public.loja_pedidos
  FOR EACH ROW EXECUTE FUNCTION public.loja_estoque_pedido();

REVOKE ALL ON FUNCTION public.loja_criar_pedido(jsonb, text, text), public.loja_estoque_pedido() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.loja_criar_pedido(jsonb, text, text) TO authenticated;

-- ============================================================
-- CARTÃO DE MEMBRO: CONFIGURAÇÃO DO CARTÃO IMPRESSO
-- ============================================================

CREATE OR REPLACE FUNCTION public.cartao_acesso(p_congregacao uuid, p_gerenciar boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_permission(CASE WHEN p_gerenciar THEN 'cartoes.gerenciar' ELSE 'cartoes.visualizar' END)
    AND (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao());
$$;
REVOKE ALL ON FUNCTION public.cartao_acesso(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cartao_acesso(uuid, boolean) TO authenticated;

CREATE TABLE IF NOT EXISTS public.cartao_config (
  congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id) ON DELETE CASCADE,
  aceita_pedidos boolean NOT NULL DEFAULT false,
  valor_centavos integer NOT NULL DEFAULT 0 CHECK (valor_centavos BETWEEN 0 AND 100000),
  pix_chave text CHECK (length(pix_chave) <= 120),
  pix_tipo text CHECK (pix_tipo IN ('cpf', 'cnpj', 'email', 'telefone', 'aleatoria')),
  pix_beneficiario text CHECK (length(pix_beneficiario) <= 120),
  pix_banco text CHECK (length(pix_banco) <= 80),
  pix_cidade text CHECK (length(pix_cidade) <= 60),
  instrucoes text CHECK (length(instrucoes) <= 500),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.cartao_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cartao_config FROM anon, authenticated;
GRANT SELECT ON public.cartao_config TO authenticated;
DROP POLICY IF EXISTS cartao_config_leitura ON public.cartao_config;
CREATE POLICY cartao_config_leitura ON public.cartao_config FOR SELECT TO authenticated
  USING (public.cartao_acesso(congregacao_id));

CREATE OR REPLACE FUNCTION public.salvar_config_cartao(p_congregacao uuid, p_dados jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_valor integer := COALESCE((p_dados->>'valor_centavos')::integer, 0);
  v_aceita boolean := COALESCE((p_dados->>'aceita_pedidos')::boolean, false);
  v_chave text := NULLIF(trim(p_dados->>'pix_chave'), '');
  v_tipo text := NULLIF(trim(p_dados->>'pix_tipo'), '');
  v_beneficiario text := NULLIF(trim(p_dados->>'pix_beneficiario'), '');
  v_cidade text := NULLIF(trim(p_dados->>'pix_cidade'), '');
BEGIN
  IF p_congregacao IS NULL OR NOT public.cartao_acesso(p_congregacao, true) THEN
    RAISE EXCEPTION 'Sem permissão para configurar os cartões.' USING ERRCODE = '42501';
  END IF;
  IF v_valor NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Informe um valor entre R$ 0,00 e R$ 1.000,00.'; END IF;
  IF v_chave IS NOT NULL AND (v_tipo IS NULL OR v_beneficiario IS NULL OR v_cidade IS NULL) THEN
    RAISE EXCEPTION 'Para o Pix, informe o tipo da chave, o beneficiário e a cidade.';
  END IF;
  INSERT INTO public.cartao_config (congregacao_id, aceita_pedidos, valor_centavos, pix_chave, pix_tipo, pix_beneficiario, pix_banco, pix_cidade, instrucoes, updated_at, updated_by)
  VALUES (p_congregacao, v_aceita, v_valor, v_chave, CASE WHEN v_chave IS NULL THEN NULL ELSE v_tipo END, v_beneficiario,
    NULLIF(trim(p_dados->>'pix_banco'), ''), v_cidade, NULLIF(left(trim(p_dados->>'instrucoes'), 500), ''), now(), auth.uid())
  ON CONFLICT (congregacao_id) DO UPDATE SET aceita_pedidos = EXCLUDED.aceita_pedidos, valor_centavos = EXCLUDED.valor_centavos,
    pix_chave = EXCLUDED.pix_chave, pix_tipo = EXCLUDED.pix_tipo, pix_beneficiario = EXCLUDED.pix_beneficiario,
    pix_banco = EXCLUDED.pix_banco, pix_cidade = EXCLUDED.pix_cidade, instrucoes = EXCLUDED.instrucoes,
    updated_at = now(), updated_by = auth.uid();
END $$;

-- ============================================================
-- CARTÃO DE MEMBRO: PEDIDOS DE CARTÃO IMPRESSO
-- ============================================================

CREATE TABLE IF NOT EXISTS public.cartao_pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'aguardando_pagamento'
    CHECK (status IN ('aguardando_pagamento', 'pago', 'impresso', 'entregue', 'cancelado')),
  forma_pagamento text NOT NULL CHECK (forma_pagamento IN ('pix', 'dinheiro')),
  valor_centavos integer NOT NULL CHECK (valor_centavos BETWEEN 0 AND 100000),
  informado_em timestamptz,
  pago_em timestamptz,
  pago_por uuid,
  impresso_em timestamptz,
  entregue_em timestamptz,
  cancelado_em timestamptz,
  cartao_id uuid REFERENCES public.cartoes_membro(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cartao_pedidos_fila ON public.cartao_pedidos (congregacao_id, status, created_at);
-- Um pedido em andamento por pessoa.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cartao_pedido_aberto ON public.cartao_pedidos (pessoa_id)
  WHERE status IN ('aguardando_pagamento', 'pago', 'impresso');
ALTER TABLE public.cartao_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cartao_pedidos FROM anon, authenticated;
GRANT SELECT ON public.cartao_pedidos TO authenticated;
DROP POLICY IF EXISTS cartao_pedidos_leitura ON public.cartao_pedidos;
CREATE POLICY cartao_pedidos_leitura ON public.cartao_pedidos FOR SELECT TO authenticated
  USING (pessoa_id = public.get_current_member_person_id() OR public.cartao_acesso(congregacao_id));

-- O que o membro vê na aba do cartão: se pode pedir, o valor, o Pix e o pedido em andamento.
CREATE OR REPLACE FUNCTION public.cartao_impresso_portal()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_config public.cartao_config%ROWTYPE;
  v_pedido public.cartao_pedidos%ROWTYPE;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status::text = 'ativo';
  IF NOT FOUND THEN RETURN jsonb_build_object('disponivel', false, 'pode_pedir', false, 'motivo', 'Seu acesso ao Portal do Membro não está ativo.'); END IF;
  SELECT * INTO v_config FROM public.cartao_config WHERE congregacao_id = v_pessoa.congregacao_id;
  SELECT * INTO v_pedido FROM public.cartao_pedidos WHERE pessoa_id = v_pessoa.id
    ORDER BY (status IN ('aguardando_pagamento', 'pago', 'impresso')) DESC, created_at DESC LIMIT 1;
  RETURN jsonb_build_object(
    'disponivel', COALESCE(v_config.aceita_pedidos, false),
    'batizado', COALESCE(v_pessoa.batizado_aguas, false),
    'pode_pedir', COALESCE(v_config.aceita_pedidos, false) AND COALESCE(v_pessoa.batizado_aguas, false)
      AND (v_pedido.id IS NULL OR v_pedido.status IN ('entregue', 'cancelado')),
    'motivo', CASE
      WHEN NOT COALESCE(v_config.aceita_pedidos, false) THEN 'A secretaria ainda não abriu os pedidos de cartão impresso.'
      WHEN NOT COALESCE(v_pessoa.batizado_aguas, false) THEN 'O cartão de membro é emitido para membros batizados. Procure a secretaria.'
      ELSE NULL END,
    'valor_centavos', COALESCE(v_config.valor_centavos, 0),
    'instrucoes', v_config.instrucoes,
    'pix', CASE WHEN v_config.pix_chave IS NULL THEN NULL ELSE jsonb_build_object(
      'congregacao_id', v_pessoa.congregacao_id, 'chave', v_config.pix_chave, 'tipo', v_config.pix_tipo,
      'beneficiario', v_config.pix_beneficiario, 'banco', COALESCE(v_config.pix_banco, ''), 'cidade', v_config.pix_cidade) END,
    'pedido', CASE WHEN v_pedido.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_pedido.id, 'numero', v_pedido.numero, 'status', v_pedido.status, 'forma_pagamento', v_pedido.forma_pagamento,
      'valor_centavos', v_pedido.valor_centavos, 'informado_em', v_pedido.informado_em, 'pago_em', v_pedido.pago_em,
      'impresso_em', v_pedido.impresso_em, 'entregue_em', v_pedido.entregue_em, 'created_at', v_pedido.created_at) END
  );
END $$;

CREATE OR REPLACE FUNCTION public.pedir_cartao_impresso(p_forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_config public.cartao_config%ROWTYPE;
  v_pedido uuid;
  v_gratis boolean;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status::text = 'ativo';
  IF NOT FOUND THEN RAISE EXCEPTION 'Seu acesso ao Portal do Membro não está ativo.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_config FROM public.cartao_config WHERE congregacao_id = v_pessoa.congregacao_id;
  IF NOT FOUND OR NOT v_config.aceita_pedidos THEN RAISE EXCEPTION 'A secretaria ainda não abriu os pedidos de cartão impresso.'; END IF;
  IF NOT COALESCE(v_pessoa.batizado_aguas, false) THEN
    RAISE EXCEPTION 'O cartão de membro é emitido para membros batizados. Procure a secretaria.';
  END IF;
  v_gratis := v_config.valor_centavos = 0;
  IF NOT v_gratis AND p_forma IS DISTINCT FROM 'pix' AND p_forma IS DISTINCT FROM 'dinheiro' THEN RAISE EXCEPTION 'Escolha como vai pagar.'; END IF;
  IF NOT v_gratis AND p_forma = 'pix' AND v_config.pix_chave IS NULL THEN
    RAISE EXCEPTION 'O Pix ainda não foi configurado pela secretaria. Escolha pagar em dinheiro.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.cartao_pedidos WHERE pessoa_id = v_pessoa.id AND status IN ('aguardando_pagamento', 'pago', 'impresso')) THEN
    RAISE EXCEPTION 'Você já tem um pedido de cartão impresso em andamento.';
  END IF;

  INSERT INTO public.cartao_pedidos (congregacao_id, pessoa_id, status, forma_pagamento, valor_centavos, pago_em)
  VALUES (v_pessoa.congregacao_id, v_pessoa.id, CASE WHEN v_gratis THEN 'pago' ELSE 'aguardando_pagamento' END,
    CASE WHEN p_forma = 'pix' THEN 'pix' ELSE 'dinheiro' END, v_config.valor_centavos, CASE WHEN v_gratis THEN now() END)
  RETURNING id INTO v_pedido;

  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.auth_user_id, 'Pedido de cartão impresso',
    v_pessoa.nome_completo || ' pediu o cartão de membro impresso' ||
      CASE WHEN v_gratis THEN '.' WHEN p_forma = 'pix' THEN ' (Pix).' ELSE ' (pagamento em dinheiro).' END,
    'informativo', '/dashboard/cartoes?aba=pedidos', 'cartao-pedido-' || v_pedido::text || '-' || u.auth_user_id::text
  FROM public.usuarios_com_permissao('cartoes.gerenciar', v_pessoa.congregacao_id) u
  ON CONFLICT (chave_unica) DO NOTHING;
  RETURN v_pedido;
END $$;

-- O membro avisa que já fez o Pix; a secretaria confere e confirma.
CREATE OR REPLACE FUNCTION public.informar_pagamento_cartao(p_pedido uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cartao_pedidos%ROWTYPE; v_nome text;
BEGIN
  UPDATE public.cartao_pedidos SET informado_em = now(), forma_pagamento = 'pix', updated_at = now()
  WHERE id = p_pedido AND pessoa_id = public.get_current_member_person_id() AND status = 'aguardando_pagamento'
  RETURNING * INTO v;
  IF NOT FOUND THEN RAISE EXCEPTION 'Este pedido não está aguardando pagamento.'; END IF;
  SELECT nome_completo INTO v_nome FROM public.pessoas WHERE id = v.pessoa_id;
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.auth_user_id, 'Pix do cartão informado', v_nome || ' informou que pagou o cartão impresso por Pix. Confira e confirme.',
    'aviso', '/dashboard/cartoes?aba=pedidos', 'cartao-informado-' || v.id::text || '-' || u.auth_user_id::text
  FROM public.usuarios_com_permissao('cartoes.gerenciar', v.congregacao_id) u
  ON CONFLICT (chave_unica) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.cancelar_meu_pedido_cartao(p_pedido uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.cartao_pedidos SET status = 'cancelado', cancelado_em = now(), updated_at = now()
  WHERE id = p_pedido AND pessoa_id = public.get_current_member_person_id() AND status = 'aguardando_pagamento';
  IF NOT FOUND THEN RAISE EXCEPTION 'Só é possível cancelar o pedido que ainda não foi pago.'; END IF;
END $$;

-- Atendimento pela secretaria: confirma o pagamento, marca impresso e entregue.
CREATE OR REPLACE FUNCTION public.atualizar_pedido_cartao(p_pedido uuid, p_acao text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.cartao_pedidos%ROWTYPE; v_titulo text; v_mensagem text;
BEGIN
  SELECT * INTO v FROM public.cartao_pedidos WHERE id = p_pedido FOR UPDATE;
  IF NOT FOUND OR NOT public.cartao_acesso(v.congregacao_id, true) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  IF p_acao = 'pago' THEN
    IF v.status <> 'aguardando_pagamento' THEN RAISE EXCEPTION 'O pedido não está aguardando pagamento.'; END IF;
    UPDATE public.cartao_pedidos SET status = 'pago', pago_em = now(), pago_por = auth.uid(), updated_at = now() WHERE id = v.id;
    v_titulo := 'Pagamento do cartão confirmado';
    v_mensagem := 'Recebemos o pagamento do seu cartão de membro impresso. Ele entra na próxima impressão da secretaria.';
  ELSIF p_acao = 'impresso' THEN
    IF v.status <> 'pago' THEN RAISE EXCEPTION 'Só pedidos com pagamento confirmado podem ser impressos.'; END IF;
    UPDATE public.cartao_pedidos SET status = 'impresso', impresso_em = now(), updated_at = now(),
      cartao_id = (SELECT c.id FROM public.cartoes_membro c WHERE c.pessoa_id = v.pessoa_id AND c.status = 'emitido' ORDER BY c.created_at DESC LIMIT 1)
    WHERE id = v.id;
    v_titulo := 'Seu cartão impresso está pronto';
    v_mensagem := 'O cartão de membro impresso já pode ser retirado com a secretaria.';
  ELSIF p_acao = 'entregue' THEN
    IF v.status <> 'impresso' THEN RAISE EXCEPTION 'Marque o cartão como impresso antes de entregar.'; END IF;
    UPDATE public.cartao_pedidos SET status = 'entregue', entregue_em = now(), updated_at = now() WHERE id = v.id;
  ELSIF p_acao = 'cancelar' THEN
    IF v.status = 'entregue' THEN RAISE EXCEPTION 'Pedido já entregue não pode ser cancelado.'; END IF;
    UPDATE public.cartao_pedidos SET status = 'cancelado', cancelado_em = now(), updated_at = now() WHERE id = v.id;
    v_titulo := 'Pedido de cartão cancelado';
    v_mensagem := 'A secretaria cancelou o seu pedido de cartão impresso. Procure a secretaria em caso de dúvida.';
  ELSIF p_acao = 'reabrir' THEN
    IF v.status <> 'cancelado' THEN RAISE EXCEPTION 'Só pedidos cancelados podem ser reabertos.'; END IF;
    IF EXISTS (SELECT 1 FROM public.cartao_pedidos o WHERE o.pessoa_id = v.pessoa_id AND o.id <> v.id AND o.status IN ('aguardando_pagamento', 'pago', 'impresso')) THEN
      RAISE EXCEPTION 'Esta pessoa já tem outro pedido em andamento.';
    END IF;
    UPDATE public.cartao_pedidos SET status = CASE WHEN pago_em IS NULL THEN 'aguardando_pagamento' ELSE 'pago' END,
      cancelado_em = NULL, updated_at = now() WHERE id = v.id;
  ELSE
    RAISE EXCEPTION 'Ação inválida';
  END IF;

  IF v_titulo IS NOT NULL THEN
    INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
    SELECT pm.auth_user_id, v_titulo, v_mensagem, 'informativo', '/membro?aba=cartao', 'cartao-pedido-' || v.id::text || '-' || p_acao
    FROM public.portal_membros pm WHERE pm.pessoa_id = v.pessoa_id AND pm.ativo LIMIT 1
    ON CONFLICT (chave_unica) DO NOTHING;
  END IF;
END $$;

-- ============================================================
-- CARTÃO DE MEMBRO: CONTROLE (BATIZADOS COM E SEM CARTÃO)
-- ============================================================

CREATE OR REPLACE FUNCTION public.controle_cartoes(p_congregacao uuid, p_busca text DEFAULT NULL, p_situacao text DEFAULT NULL, p_limite integer DEFAULT 20, p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_busca text := NULLIF(trim(p_busca), '');
  v_resultado jsonb;
BEGIN
  IF p_congregacao IS NULL OR NOT public.cartao_acesso(p_congregacao) THEN
    RAISE EXCEPTION 'Sem permissão para ver os cartões.' USING ERRCODE = '42501';
  END IF;
  WITH base AS (
    SELECT p.id AS pessoa_id, p.nome_completo, p.foto_url, p.data_batismo,
      c.id AS cartao_id, c.numero, c.valido_ate,
      CASE WHEN c.id IS NULL THEN 'sem_cartao'
           WHEN c.status = 'emitido' AND c.valido_ate >= current_date THEN 'valido'
           ELSE 'vencido' END AS situacao,
      o.status AS pedido_status
    FROM public.pessoas p
    LEFT JOIN LATERAL (
      SELECT x.id, x.numero, x.valido_ate, x.status FROM public.cartoes_membro x
      WHERE x.pessoa_id = p.id AND x.status <> 'cancelado' ORDER BY x.created_at DESC LIMIT 1) c ON true
    LEFT JOIN LATERAL (
      SELECT y.status FROM public.cartao_pedidos y
      WHERE y.pessoa_id = p.id AND y.status IN ('aguardando_pagamento', 'pago', 'impresso') LIMIT 1) o ON true
    WHERE p.congregacao_id = p_congregacao AND p.status::text = 'ativo' AND COALESCE(p.batizado_aguas, false)
  ), filtrado AS (
    SELECT * FROM base
    WHERE (v_busca IS NULL OR nome_completo ILIKE '%' || replace(replace(v_busca, '%', '\%'), '_', '\_') || '%')
      AND (p_situacao IS NULL OR p_situacao = '' OR situacao = p_situacao)
  )
  SELECT jsonb_build_object(
    'resumo', (SELECT jsonb_build_object(
      'batizados', count(*),
      'valido', count(*) FILTER (WHERE situacao = 'valido'),
      'vencido', count(*) FILTER (WHERE situacao = 'vencido'),
      'sem_cartao', count(*) FILTER (WHERE situacao = 'sem_cartao')) FROM base),
    'total', (SELECT count(*) FROM filtrado),
    'itens', COALESCE((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.nome_completo) FROM (
      SELECT * FROM filtrado ORDER BY nome_completo LIMIT LEAST(GREATEST(COALESCE(p_limite, 20), 1), 100) OFFSET GREATEST(COALESCE(p_offset, 0), 0)) f), '[]'::jsonb)
  ) INTO v_resultado;
  RETURN v_resultado;
END $$;

-- Só membros batizados recebem cartão de membro.
CREATE OR REPLACE FUNCTION public.emitir_cartao_membro(p_pessoa_id uuid)
RETURNS public.cartoes_membro
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_cartao public.cartoes_membro%ROWTYPE;
BEGIN
  IF NOT public.has_permission('cartoes.gerenciar') THEN RAISE EXCEPTION 'Sem permissão para emitir cartões.'; END IF;
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = p_pessoa_id;
  IF NOT FOUND OR v_pessoa.status::text <> 'ativo' THEN RAISE EXCEPTION 'Membro ativo não encontrado.'; END IF;
  IF NOT public.is_global_user() AND v_pessoa.congregacao_id <> public.get_current_user_congregacao() THEN RAISE EXCEPTION 'Membro fora do escopo permitido.'; END IF;
  IF NOT COALESCE(v_pessoa.batizado_aguas, false) THEN RAISE EXCEPTION 'Somente membros batizados podem ter cartão de membro.'; END IF;
  UPDATE public.cartoes_membro SET status = 'cancelado' WHERE pessoa_id = p_pessoa_id AND status = 'emitido';
  INSERT INTO public.cartoes_membro (pessoa_id, congregacao_id, emitido_em, valido_ate, emitido_por)
  VALUES (p_pessoa_id, v_pessoa.congregacao_id, current_date, current_date + interval '2 years', auth.uid())
  RETURNING * INTO v_cartao;
  RETURN v_cartao;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_config_cartao(uuid, jsonb), public.cartao_impresso_portal(), public.pedir_cartao_impresso(text),
  public.informar_pagamento_cartao(uuid), public.cancelar_meu_pedido_cartao(uuid), public.atualizar_pedido_cartao(uuid, text),
  public.controle_cartoes(uuid, text, text, integer, integer), public.emitir_cartao_membro(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_config_cartao(uuid, jsonb), public.cartao_impresso_portal(), public.pedir_cartao_impresso(text),
  public.informar_pagamento_cartao(uuid), public.cancelar_meu_pedido_cartao(uuid), public.atualizar_pedido_cartao(uuid, text),
  public.controle_cartoes(uuid, text, text, integer, integer), public.emitir_cartao_membro(uuid) TO authenticated;

COMMIT;

-- Atualiza o esquema da API para as novas funções e tabelas aparecerem na hora.
NOTIFY pgrst, 'reload schema';
