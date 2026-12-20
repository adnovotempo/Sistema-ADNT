/*
# Revistas e materiais da CPAD para 2027 e edição pela Secretaria Geral

1. A Secretaria Geral da igreja também cadastra e edita as revistas do
   catálogo (além do superintendente da EBD).
2. Nova faixa "Geral / Secretaria" para materiais sem classe (Livro de
   Relatório e Caderneta de Frequência). Eles entram em todo trimestre, como
   as revistas, mas não aparecem para os membros no Portal: a secretaria
   registra o pedido.
3. Catálogo CPAD 2027 em todas as congregações. Valor de compra = preço da
   CPAD; valor de venda = próximo real inteiro. Itens já cadastrados com o
   mesmo nome e tipo não são alterados.
4. Classes: Sara e Abraão → Adultos; Samuel → Jovens; Pré-Adolescentes;
   Primários; Maternal (pelo nome da classe).
*/

BEGIN;

ALTER TABLE public.loja_revistas DROP CONSTRAINT IF EXISTS loja_revistas_faixa_etaria_check;
ALTER TABLE public.loja_revistas ADD CONSTRAINT loja_revistas_faixa_etaria_check
  CHECK (faixa_etaria IN ('adulto', 'jovens', 'juvenil', 'adolescente', 'pre_adolescente', 'primarios', 'maternal', 'jardim_infancia', 'geral'));

-- Ver: quem acessa a Loja ou a EBD. Editar: superintendente ou Secretaria Geral.
CREATE OR REPLACE FUNCTION public.revistas_loja_acesso(p_congregacao uuid, p_editar boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()) THEN RETURN false; END IF;
  IF p_editar THEN
    RETURN public.has_permission('ensino.gerenciar') OR COALESCE(public.get_current_user_role()::text, '') = 'secretaria_geral';
  END IF;
  RETURN public.has_permission('ensino.visualizar') OR public.has_permission('loja.visualizar');
END $$;
REVOKE ALL ON FUNCTION public.revistas_loja_acesso(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revistas_loja_acesso(uuid, boolean) TO authenticated;

-- Mensagem de permissão atualizada.
CREATE OR REPLACE FUNCTION public.salvar_revista_loja(p_id uuid, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_congregacao uuid;
  v_id uuid := p_id;
  v_nome text := trim(COALESCE(p_dados->>'nome', ''));
  v_tipo text := trim(COALESCE(p_dados->>'tipo', ''));
  v_faixa text := p_dados->>'faixa_etaria';
  v_compra integer := COALESCE((p_dados->>'valor_compra_centavos')::integer, 0);
  v_venda integer := (p_dados->>'valor_venda_centavos')::integer;
  v_ativo boolean := COALESCE((p_dados->>'ativo')::boolean, true);
  v_turmas uuid[] := ARRAY(SELECT DISTINCT (x #>> '{}')::uuid FROM jsonb_array_elements(COALESCE(p_dados->'turmas', '[]'::jsonb)) x);
BEGIN
  IF p_id IS NULL THEN
    v_congregacao := (p_dados->>'congregacao_id')::uuid;
  ELSE
    SELECT congregacao_id INTO v_congregacao FROM public.loja_revistas WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Revista não encontrada.'; END IF;
  END IF;
  IF v_congregacao IS NULL OR NOT public.revistas_loja_acesso(v_congregacao, true) THEN
    RAISE EXCEPTION 'Só o superintendente da EBD ou a Secretaria Geral cadastram revistas.' USING ERRCODE = '42501';
  END IF;
  IF v_nome = '' THEN RAISE EXCEPTION 'Informe o nome da revista.'; END IF;
  IF v_tipo = '' THEN RAISE EXCEPTION 'Informe o tipo (Aluno, Professor...).'; END IF;
  IF v_venda IS NULL OR v_venda < 0 THEN RAISE EXCEPTION 'Informe o valor de venda.'; END IF;
  IF v_compra < 0 THEN RAISE EXCEPTION 'Valor de compra inválido.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_turmas) x WHERE NOT EXISTS (
    SELECT 1 FROM public.ensino_turmas t WHERE t.id = x AND t.congregacao_id = v_congregacao AND t.tipo = 'ebd')) THEN
    RAISE EXCEPTION 'Uma das classes não pertence a esta EBD.';
  END IF;

  BEGIN
    IF p_id IS NULL THEN
      INSERT INTO public.loja_revistas (congregacao_id, nome, faixa_etaria, tipo, valor_compra_centavos, valor_venda_centavos, ativo)
      VALUES (v_congregacao, v_nome, v_faixa, v_tipo, v_compra, v_venda, v_ativo) RETURNING id INTO v_id;
    ELSE
      UPDATE public.loja_revistas SET nome = v_nome, faixa_etaria = v_faixa, tipo = v_tipo, valor_compra_centavos = v_compra,
        valor_venda_centavos = v_venda, ativo = v_ativo, updated_at = now() WHERE id = p_id;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe a revista "%" do tipo "%".', v_nome, v_tipo;
  END;

  DELETE FROM public.loja_revista_turmas WHERE revista_id = v_id AND NOT (turma_id = ANY (v_turmas));
  INSERT INTO public.loja_revista_turmas (revista_id, turma_id) SELECT v_id, x FROM unnest(v_turmas) x ON CONFLICT DO NOTHING;

  PERFORM public.ebd_sincronizar_congregacao(v_congregacao);
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.salvar_revista_loja(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_revista_loja(uuid, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.excluir_revista_loja(p_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_congregacao uuid;
BEGIN
  SELECT congregacao_id INTO v_congregacao FROM public.loja_revistas WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revista não encontrada.'; END IF;
  IF NOT public.revistas_loja_acesso(v_congregacao, true) THEN
    RAISE EXCEPTION 'Só o superintendente da EBD ou a Secretaria Geral cadastram revistas.' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.ebd_revista_pedidos o JOIN public.ebd_revista_tipos t ON t.id = o.tipo_id WHERE t.revista_id = p_id) THEN
    UPDATE public.loja_revistas SET ativo = false, updated_at = now() WHERE id = p_id;
    PERFORM public.ebd_sincronizar_congregacao(v_congregacao);
    RETURN 'desativada';
  END IF;
  DELETE FROM public.ebd_revista_tipo_turmas WHERE tipo_id IN (SELECT id FROM public.ebd_revista_tipos WHERE revista_id = p_id);
  DELETE FROM public.ebd_revista_tipos WHERE revista_id = p_id;
  DELETE FROM public.loja_revistas WHERE id = p_id;
  RETURN 'excluida';
END $$;
REVOKE ALL ON FUNCTION public.excluir_revista_loja(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.excluir_revista_loja(uuid) TO authenticated;

-- ============================================================
-- CATÁLOGO CPAD 2027
-- ============================================================

-- Tudo num bloco só (o SQL Editor do Supabase não mantém tabela temporária entre comandos).
DO $$
DECLARE x record; v_id uuid;
BEGIN
  FOR x IN SELECT * FROM (VALUES
    ('Lições Bíblicas Adultos',                       'adulto',          'Professor',            1799, 1800, ARRAY['sara', 'abraao']),
    ('Lições Bíblicas Adultos',                       'adulto',          'Aluno',                1199, 1200, ARRAY['sara', 'abraao']),
    ('Tornai para Mim e eu Tornarei para Vós',        'adulto',          'Livro de apoio',       1699, 1700, ARRAY['sara', 'abraao']),
    ('Lições Bíblicas Jovens',                        'jovens',          'Professor',            1799, 1800, ARRAY['samuel']),
    ('Lições Bíblicas Jovens',                        'jovens',          'Aluno',                1199, 1200, ARRAY['samuel']),
    ('O Trono da Graça',                              'jovens',          'Livro de apoio',       1699, 1700, ARRAY['samuel']),
    ('Lições Bíblicas Pré-Adolescentes',              'pre_adolescente', 'Professor',            1799, 1800, ARRAY['pre-adolescente']),
    ('Lições Bíblicas Pré-Adolescentes',              'pre_adolescente', 'Aluno',                1199, 1200, ARRAY['pre-adolescente']),
    ('Lições Bíblicas Primários',                     'primarios',       'Professor',            1549, 1600, ARRAY['primario']),
    ('Lições Bíblicas Primários',                     'primarios',       'Aluno',                 949, 1000, ARRAY['primario']),
    ('Livro de Visuais Primários',                    'primarios',       'Visuais do Professor', 3999, 4000, ARRAY['primario']),
    ('Lições Bíblicas Maternal',                      'maternal',        'Professor',            1549, 1600, ARRAY['maternal']),
    ('Lições Bíblicas Maternal',                      'maternal',        'Aluno',                 949, 1000, ARRAY['maternal']),
    ('Livro de Visuais Maternal',                     'maternal',        'Visuais do Professor', 3999, 4000, ARRAY['maternal']),
    ('Livro de Relatório para Escola Dominical',      'geral',           'Secretaria',           2495, 2500, ARRAY[]::text[]),
    ('Caderneta de Frequência para Escola Dominical', 'geral',           'Secretaria',            699,  700, ARRAY[]::text[])
  ) AS v(nome, faixa, tipo, compra, venda, classes) LOOP
    INSERT INTO public.loja_revistas (congregacao_id, nome, faixa_etaria, tipo, valor_compra_centavos, valor_venda_centavos)
    SELECT c.id, x.nome, x.faixa, x.tipo, x.compra, x.venda FROM public.congregacoes c
    ON CONFLICT (congregacao_id, nome, tipo) DO NOTHING;

    -- Liga às classes pelo nome (sem acento e sem diferença de maiúsculas;
    -- "pre-adolescente" também casa "Pré Adolescentes"). Não mexe em revista
    -- que já tem classe marcada na tela.
    INSERT INTO public.loja_revista_turmas (revista_id, turma_id)
    SELECT r.id, t.id
    FROM public.loja_revistas r
    JOIN public.ensino_turmas t ON t.congregacao_id = r.congregacao_id AND t.tipo = 'ebd'
    WHERE r.nome = x.nome AND r.tipo = x.tipo
      AND EXISTS (SELECT 1 FROM unnest(x.classes) k WHERE
        replace(translate(lower(t.nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), ' ', '-') LIKE '%' || k || '%')
      AND NOT EXISTS (SELECT 1 FROM public.loja_revista_turmas lt WHERE lt.revista_id = r.id)
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Leva o catálogo aos trimestres abertos.
  FOR v_id IN SELECT id FROM public.congregacoes LOOP PERFORM public.ebd_sincronizar_congregacao(v_id); END LOOP;
END $$;

COMMIT;
