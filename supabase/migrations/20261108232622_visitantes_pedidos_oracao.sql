CREATE TABLE public.pre_cadastros_visitantes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
  nome text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 2 AND 160),
  telefone text NOT NULL CHECK (telefone ~ '^[0-9]{10,13}$'),
  endereco text NOT NULL CHECK (char_length(btrim(endereco)) BETWEEN 5 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pedidos_oracao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  pedido text NOT NULL CHECK (char_length(btrim(pedido)) BETWEEN 5 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON public.pre_cadastros_visitantes (congregacao_id, created_at DESC);
CREATE INDEX ON public.pedidos_oracao (congregacao_id, created_at DESC);
ALTER TABLE public.pre_cadastros_visitantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_oracao ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pre_cadastros_visitantes, public.pedidos_oracao FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pre_cadastros_visitantes, public.pedidos_oracao TO authenticated;

CREATE POLICY secretaria_le_visitantes ON public.pre_cadastros_visitantes FOR SELECT TO authenticated
  USING (
    public.has_permission('pre_cadastros.visualizar')
    AND public.get_current_user_role() IN ('secretaria_geral', 'secretaria_congregacao')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

CREATE POLICY secretaria_le_pedidos ON public.pedidos_oracao FOR SELECT TO authenticated
  USING (
    public.has_permission('pre_cadastros.visualizar')
    AND public.get_current_user_role() IN ('secretaria_geral', 'secretaria_congregacao')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

CREATE FUNCTION public.enviar_pre_cadastro_visitante(p_congregacao uuid, p_nome text, p_telefone text, p_endereco text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.congregacoes WHERE id = p_congregacao AND ativo) THEN
    RAISE EXCEPTION 'Link de visitantes inválido.';
  END IF;
  INSERT INTO public.pre_cadastros_visitantes (congregacao_id, nome, telefone, endereco)
  VALUES (p_congregacao, btrim(p_nome), regexp_replace(p_telefone, '[^0-9]', '', 'g'), btrim(p_endereco));
END;
$$;

CREATE FUNCTION public.enviar_pedido_oracao(p_pedido text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.pedidos_oracao (congregacao_id, pessoa_id, pedido)
  SELECT p.congregacao_id, p.id, btrim(p_pedido)
  FROM public.portal_membros pm
  JOIN public.pessoas p ON p.id = pm.pessoa_id
  WHERE pm.auth_user_id = auth.uid() AND pm.ativo AND p.status = 'ativo';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Acesso ativo ao Portal do Membro necessário.';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enviar_pre_cadastro_visitante(uuid, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enviar_pedido_oracao(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enviar_pre_cadastro_visitante(uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enviar_pedido_oracao(text) TO authenticated;
