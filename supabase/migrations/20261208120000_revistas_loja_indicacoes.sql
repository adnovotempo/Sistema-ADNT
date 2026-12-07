/*
# Revistas da EBD no catálogo da Loja e indicações de alunos pelo departamento

1. Catálogo de revistas (Loja)
   - Cada revista é cadastrada uma vez: nome, faixa etária, tipo (Aluno,
     Professor, Aluno Ampliada...), classes responsáveis (uma ou várias),
     valor de compra (CPAD) e valor de venda.
   - Só o superintendente (ensino.gerenciar) cadastra; quem vê a Loja ou a EBD
     consulta.
   - Todo trimestre aberto recebe as revistas do catálogo sozinho: preço de
     venda, classes e público (aluno/professor). Pedidos já confirmados
     mantêm o preço com que foram feitos.
   - O relatório da CPAD passa a trazer o valor de compra.
2. Indicações de alunos da classe
   - Classe ligada a um departamento (ex.: UMADENOT): indica quem participa do
     departamento e quem cumpre as regras dele (idade, sexo, estado civil).
   - Classe sem departamento: continua pela faixa de idade da própria classe.
*/

BEGIN;

-- ============================================================
-- 1. CATÁLOGO DE REVISTAS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.loja_revistas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  nome text NOT NULL CHECK (length(trim(nome)) BETWEEN 1 AND 120),
  faixa_etaria text NOT NULL CHECK (faixa_etaria IN ('adulto', 'jovens', 'juvenil', 'adolescente', 'pre_adolescente', 'primarios', 'maternal', 'jardim_infancia')),
  tipo text NOT NULL CHECK (length(trim(tipo)) BETWEEN 1 AND 40),
  valor_compra_centavos integer NOT NULL DEFAULT 0 CHECK (valor_compra_centavos BETWEEN 0 AND 10000000),
  valor_venda_centavos integer NOT NULL CHECK (valor_venda_centavos BETWEEN 0 AND 10000000),
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, nome, tipo)
);
CREATE INDEX IF NOT EXISTS idx_loja_revistas_congregacao ON public.loja_revistas (congregacao_id, ativo);

CREATE TABLE IF NOT EXISTS public.loja_revista_turmas (
  revista_id uuid NOT NULL REFERENCES public.loja_revistas(id) ON DELETE CASCADE,
  turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id) ON DELETE CASCADE,
  PRIMARY KEY (revista_id, turma_id)
);
CREATE INDEX IF NOT EXISTS idx_loja_revista_turmas_turma ON public.loja_revista_turmas (turma_id);

-- Cada tipo do trimestre lembra de qual revista do catálogo veio.
ALTER TABLE public.ebd_revista_tipos
  ADD COLUMN IF NOT EXISTS revista_id uuid REFERENCES public.loja_revistas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS valor_compra_centavos integer CHECK (valor_compra_centavos IS NULL OR valor_compra_centavos >= 0);
CREATE UNIQUE INDEX IF NOT EXISTS ebd_revista_tipos_periodo_revista ON public.ebd_revista_tipos (periodo_id, revista_id) WHERE revista_id IS NOT NULL;

-- Ver: quem acessa a Loja ou a EBD da congregação. Editar: superintendente.
CREATE OR REPLACE FUNCTION public.revistas_loja_acesso(p_congregacao uuid, p_editar boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()) THEN RETURN false; END IF;
  IF p_editar THEN RETURN public.has_permission('ensino.gerenciar'); END IF;
  RETURN public.has_permission('ensino.visualizar') OR public.has_permission('loja.visualizar');
END $$;
REVOKE ALL ON FUNCTION public.revistas_loja_acesso(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revistas_loja_acesso(uuid, boolean) TO authenticated;

ALTER TABLE public.loja_revistas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loja_revista_turmas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loja_revistas, public.loja_revista_turmas FROM anon, authenticated;
GRANT SELECT ON public.loja_revistas, public.loja_revista_turmas TO authenticated;
DROP POLICY IF EXISTS leitura ON public.loja_revistas;
CREATE POLICY leitura ON public.loja_revistas FOR SELECT TO authenticated USING (public.revistas_loja_acesso(congregacao_id));
DROP POLICY IF EXISTS leitura ON public.loja_revista_turmas;
CREATE POLICY leitura ON public.loja_revista_turmas FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.loja_revistas r WHERE r.id = revista_id AND public.revistas_loja_acesso(r.congregacao_id)));

-- Leva o catálogo para um trimestre aberto (interno).
CREATE OR REPLACE FUNCTION public.ebd_sincronizar_revistas(p_periodo uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_periodo public.ebd_revista_periodos%ROWTYPE;
  r public.loja_revistas%ROWTYPE;
  v_tipo uuid;
  v_nome text;
  v_categoria text;
  v_publico text;
BEGIN
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos WHERE id = p_periodo;
  IF NOT FOUND OR v_periodo.encerrado THEN RETURN; END IF;

  FOR r IN SELECT * FROM public.loja_revistas WHERE congregacao_id = v_periodo.congregacao_id ORDER BY nome, tipo LOOP
    v_nome := left(trim(r.nome) || ' · ' || trim(r.tipo), 170);
    v_categoria := CASE WHEN r.tipo ILIKE '%livro%' THEN 'livro_apoio' ELSE 'revista' END;
    v_publico := CASE WHEN r.tipo ILIKE '%professor%' THEN 'professor' ELSE 'aluno' END;

    SELECT id INTO v_tipo FROM public.ebd_revista_tipos WHERE periodo_id = p_periodo AND revista_id = r.id;
    IF v_tipo IS NULL THEN
      IF NOT r.ativo THEN CONTINUE; END IF;
      -- Aproveita um tipo cadastrado à mão com o mesmo nome.
      SELECT id INTO v_tipo FROM public.ebd_revista_tipos
      WHERE periodo_id = p_periodo AND revista_id IS NULL AND lower(nome) = lower(v_nome) LIMIT 1;
      IF v_tipo IS NULL THEN
        INSERT INTO public.ebd_revista_tipos (periodo_id, nome, preco_centavos, categoria, revista_id, valor_compra_centavos)
        VALUES (p_periodo, v_nome, r.valor_venda_centavos, v_categoria, r.id, r.valor_compra_centavos)
        ON CONFLICT (periodo_id, nome) DO NOTHING
        RETURNING id INTO v_tipo;
        IF v_tipo IS NULL THEN CONTINUE; END IF;
      ELSE
        UPDATE public.ebd_revista_tipos SET revista_id = r.id WHERE id = v_tipo;
      END IF;
    END IF;

    DELETE FROM public.ebd_revista_tipo_turmas WHERE tipo_id = v_tipo;
    IF NOT r.ativo THEN
      -- Revista desativada: sai do trimestre se ninguém pediu.
      IF NOT EXISTS (SELECT 1 FROM public.ebd_revista_pedidos o WHERE o.tipo_id = v_tipo) THEN
        DELETE FROM public.ebd_revista_tipos WHERE id = v_tipo;
      END IF;
      CONTINUE;
    END IF;

    UPDATE public.ebd_revista_tipos t SET
      nome = CASE WHEN EXISTS (SELECT 1 FROM public.ebd_revista_tipos x WHERE x.periodo_id = p_periodo AND x.nome = v_nome AND x.id <> v_tipo) THEN t.nome ELSE v_nome END,
      categoria = v_categoria,
      preco_centavos = r.valor_venda_centavos,
      valor_compra_centavos = r.valor_compra_centavos
    WHERE t.id = v_tipo;
    -- Pedidos ainda não confirmados seguem o preço novo; os confirmados mantêm o deles.
    UPDATE public.ebd_revista_pedidos SET preco_centavos = r.valor_venda_centavos
    WHERE tipo_id = v_tipo AND NOT confirmado AND preco_centavos <> r.valor_venda_centavos;

    INSERT INTO public.ebd_revista_tipo_turmas (tipo_id, turma_id, publico)
    SELECT v_tipo, lt.turma_id, v_publico FROM public.loja_revista_turmas lt WHERE lt.revista_id = r.id
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.ebd_sincronizar_revistas(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ebd_periodo_recebe_catalogo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.ebd_sincronizar_revistas(NEW.id);
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.ebd_periodo_recebe_catalogo() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS ebd_periodo_recebe_catalogo ON public.ebd_revista_periodos;
CREATE TRIGGER ebd_periodo_recebe_catalogo AFTER INSERT ON public.ebd_revista_periodos
  FOR EACH ROW EXECUTE FUNCTION public.ebd_periodo_recebe_catalogo();

CREATE OR REPLACE FUNCTION public.ebd_sincronizar_congregacao(p_congregacao uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  FOR v_id IN SELECT id FROM public.ebd_revista_periodos WHERE congregacao_id = p_congregacao AND NOT encerrado LOOP
    PERFORM public.ebd_sincronizar_revistas(v_id);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.ebd_sincronizar_congregacao(uuid) FROM PUBLIC, anon, authenticated;

-- Lista o catálogo com as classes de cada revista.
CREATE OR REPLACE FUNCTION public.listar_revistas_loja(p_congregacao uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.revistas_loja_acesso(p_congregacao) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'pode_editar', public.revistas_loja_acesso(p_congregacao, true),
    'revistas', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', r.id, 'nome', r.nome, 'faixa_etaria', r.faixa_etaria, 'tipo', r.tipo,
        'valor_compra_centavos', r.valor_compra_centavos, 'valor_venda_centavos', r.valor_venda_centavos, 'ativo', r.ativo,
        'turmas', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome) ORDER BY t.ordem NULLS LAST, t.nome)
          FROM public.loja_revista_turmas lt JOIN public.ensino_turmas t ON t.id = lt.turma_id WHERE lt.revista_id = r.id), '[]'::jsonb))
      ORDER BY r.ativo DESC, array_position(ARRAY['adulto', 'jovens', 'juvenil', 'adolescente', 'pre_adolescente', 'primarios', 'jardim_infancia', 'maternal'], r.faixa_etaria), r.nome, r.tipo)
      FROM public.loja_revistas r WHERE r.congregacao_id = p_congregacao), '[]'::jsonb),
    'turmas', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome) ORDER BY t.ordem NULLS LAST, t.nome)
      FROM public.ensino_turmas t WHERE t.congregacao_id = p_congregacao AND t.tipo = 'ebd' AND t.status = 'ativa'), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.listar_revistas_loja(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_revistas_loja(uuid) TO authenticated;

-- Cria ou altera uma revista e atualiza os trimestres abertos.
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
    RAISE EXCEPTION 'Só o superintendente da EBD cadastra revistas.' USING ERRCODE = '42501';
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

-- Exclui a revista; se já houve pedido dela, só desativa (mantém o histórico).
CREATE OR REPLACE FUNCTION public.excluir_revista_loja(p_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_congregacao uuid;
BEGIN
  SELECT congregacao_id INTO v_congregacao FROM public.loja_revistas WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revista não encontrada.'; END IF;
  IF NOT public.revistas_loja_acesso(v_congregacao, true) THEN
    RAISE EXCEPTION 'Só o superintendente da EBD cadastra revistas.' USING ERRCODE = '42501';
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

-- Relatório da CPAD com valor de compra e faixa etária.
CREATE OR REPLACE FUNCTION public.relatorio_cpad_revistas(p_periodo uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_periodo public.ebd_revista_periodos%ROWTYPE;
BEGIN
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos WHERE id = p_periodo;
  IF NOT FOUND OR NOT public.ebd_revistas_acesso(p_periodo, false) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'periodo', jsonb_build_object('id', v_periodo.id, 'ano', v_periodo.ano, 'trimestre', v_periodo.trimestre, 'encerrado', v_periodo.encerrado,
      'pedidos_inicio', v_periodo.pedidos_inicio, 'pedidos_fim', v_periodo.pedidos_fim,
      'congregacao', (SELECT COALESCE(c.nome_curto, c.nome) FROM public.congregacoes c WHERE c.id = v_periodo.congregacao_id)),
    'tipos', COALESCE((SELECT jsonb_agg(jsonb_build_object('tipo_id', t.id, 'nome', t.nome, 'categoria', t.categoria, 'preco_centavos', t.preco_centavos,
        'valor_compra_centavos', t.valor_compra_centavos,
        'faixa_etaria', (SELECT r.faixa_etaria FROM public.loja_revistas r WHERE r.id = t.revista_id),
        'quantidade', COALESCE(s.total, 0), 'professor', COALESCE(s.professor, 0), 'aluno', COALESCE(s.total, 0) - COALESCE(s.professor, 0),
        'portal', COALESCE(s.portal, 0), 'recebido', t.recebido) ORDER BY t.categoria DESC, t.nome)
      FROM public.ebd_revista_tipos t
      LEFT JOIN (SELECT o.tipo_id, sum(o.quantidade) AS total,
          sum(o.quantidade) FILTER (WHERE tu.professor_pessoa_id = o.pessoa_id) AS professor,
          sum(o.quantidade) FILTER (WHERE o.origem = 'portal') AS portal
        FROM public.ebd_revista_pedidos o JOIN public.ensino_turmas tu ON tu.id = o.turma_id
        WHERE o.periodo_id = p_periodo AND o.confirmado GROUP BY o.tipo_id) s ON s.tipo_id = t.id
      WHERE t.periodo_id = p_periodo), '[]'::jsonb),
    'por_classe', COALESCE((SELECT jsonb_agg(jsonb_build_object('turma', x.turma, 'tipo', x.tipo, 'quantidade', x.qtd) ORDER BY x.ordem, x.turma, x.tipo) FROM (
        SELECT tu.nome AS turma, COALESCE(tu.ordem, 2147483647) AS ordem, t.nome AS tipo, sum(o.quantidade) AS qtd
        FROM public.ebd_revista_pedidos o JOIN public.ensino_turmas tu ON tu.id = o.turma_id JOIN public.ebd_revista_tipos t ON t.id = o.tipo_id
        WHERE o.periodo_id = p_periodo AND o.confirmado GROUP BY tu.nome, tu.ordem, t.nome) x), '[]'::jsonb),
    'fila', COALESCE((SELECT jsonb_agg(jsonb_build_object('grupo_id', g.grupo_id, 'nome', g.nome, 'total_centavos', g.total, 'pago_centavos', g.pago,
        'quitado_em', g.quitado_em, 'informado_em', g.informado_em, 'quantidade', g.qtd)
        ORDER BY (g.pago >= g.total) DESC, g.quitado_em NULLS LAST, g.informado_em NULLS LAST, g.primeiro_pedido) FROM (
        SELECT b.grupo_id, b.total, b.qtd, b.primeiro_pedido,
          COALESCE((SELECT f.nome FROM public.familias f WHERE f.id = b.grupo_id), (SELECT p.nome_completo FROM public.pessoas p WHERE p.id = b.grupo_id), 'Pedido') AS nome,
          COALESCE((SELECT sum(pg.valor_centavos) FROM public.ebd_revista_pagamentos pg WHERE pg.periodo_id = p_periodo AND pg.grupo_id = b.grupo_id), 0) AS pago,
          (SELECT max(pg.created_at) FROM public.ebd_revista_pagamentos pg WHERE pg.periodo_id = p_periodo AND pg.grupo_id = b.grupo_id) AS quitado_em,
          (SELECT i.informado_em FROM public.ebd_revista_pagamento_informado i WHERE i.periodo_id = p_periodo AND i.grupo_id = b.grupo_id) AS informado_em
        FROM (SELECT COALESCE(o.familia_id, o.pessoa_id) AS grupo_id, sum(o.quantidade::bigint * o.preco_centavos) AS total,
            sum(o.quantidade) AS qtd, min(o.created_at) AS primeiro_pedido
          FROM public.ebd_revista_pedidos o WHERE o.periodo_id = p_periodo AND o.confirmado GROUP BY 1) b) g), '[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.relatorio_cpad_revistas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.relatorio_cpad_revistas(uuid) TO authenticated;

-- ============================================================
-- 2. INDICAÇÕES DE ALUNOS PELA REGRA DO DEPARTAMENTO
-- ============================================================

CREATE OR REPLACE FUNCTION public.recomendacoes_turma(p_turma uuid)
RETURNS TABLE (pessoa_id uuid, nome_completo text, idade integer, turma_atual text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_turma public.ensino_turmas%ROWTYPE;
  v_dep public.departamentos%ROWTYPE;
  v_regra boolean;
BEGIN
  SELECT * INTO v_turma FROM public.ensino_turmas WHERE id = p_turma;
  IF NOT FOUND THEN RAISE EXCEPTION 'Turma não encontrada.'; END IF;
  IF NOT (public.lidera_turma(p_turma) OR (public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR v_turma.congregacao_id = public.get_current_user_congregacao()))) THEN
    RAISE EXCEPTION 'Sem permissão para esta turma' USING ERRCODE = '42501';
  END IF;

  IF v_turma.departamento_id IS NOT NULL THEN
    SELECT * INTO v_dep FROM public.departamentos WHERE id = v_turma.departamento_id AND ativo;
  END IF;

  IF v_dep.id IS NOT NULL THEN
    -- Classe ligada a departamento: quem participa dele ou cumpre as regras dele.
    v_regra := v_dep.idade_minima IS NOT NULL OR v_dep.idade_maxima IS NOT NULL
      OR COALESCE(v_dep.criterio_sexo, 'todos') <> 'todos' OR COALESCE(v_dep.criterio_estado_civil, 'todos') <> 'todos';
    RETURN QUERY
    SELECT p.id, p.nome_completo,
      CASE WHEN p.data_nascimento IS NULL THEN NULL ELSE date_part('year', age(current_date, p.data_nascimento))::integer END,
      (SELECT string_agg(t.nome, ', ' ORDER BY t.nome) FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id = m.turma_id
        WHERE m.pessoa_id = p.id AND m.status = 'ativa' AND t.tipo = 'ebd' AND t.status = 'ativa' AND t.id <> p_turma)
    FROM public.pessoas p
    WHERE p.congregacao_id = v_turma.congregacao_id AND p.status = 'ativo'
      AND NOT EXISTS (SELECT 1 FROM public.ensino_matriculas m WHERE m.turma_id = p_turma AND m.pessoa_id = p.id AND m.status = 'ativa')
      AND (
        EXISTS (SELECT 1 FROM public.pessoa_departamentos pd WHERE pd.pessoa_id = p.id AND pd.departamento_id = v_dep.id AND pd.ativo)
        OR (v_regra
          AND (v_dep.idade_minima IS NULL OR (p.data_nascimento IS NOT NULL AND date_part('year', age(current_date, p.data_nascimento)) >= v_dep.idade_minima))
          AND (v_dep.idade_maxima IS NULL OR (p.data_nascimento IS NOT NULL AND date_part('year', age(current_date, p.data_nascimento)) <= v_dep.idade_maxima))
          AND (COALESCE(v_dep.criterio_sexo, 'todos') = 'todos' OR p.sexo = v_dep.criterio_sexo)
          AND (COALESCE(v_dep.criterio_estado_civil, 'todos') = 'todos'
            OR (v_dep.criterio_estado_civil = 'solteiro' AND p.estado_civil::text = 'nao_casado')
            OR (v_dep.criterio_estado_civil = 'casado_ou_viuvo' AND p.estado_civil::text = 'casado'))))
    ORDER BY p.nome_completo
    LIMIT 500;
    RETURN;
  END IF;

  -- Classe sem departamento: pela faixa de idade da classe.
  IF v_turma.idade_minima IS NULL AND v_turma.idade_maxima IS NULL THEN RETURN; END IF;
  RETURN QUERY
  SELECT p.id, p.nome_completo, date_part('year', age(current_date, p.data_nascimento))::integer,
    (SELECT string_agg(t.nome, ', ' ORDER BY t.nome) FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id = m.turma_id
      WHERE m.pessoa_id = p.id AND m.status = 'ativa' AND t.tipo = 'ebd' AND t.status = 'ativa' AND t.id <> p_turma)
  FROM public.pessoas p
  WHERE p.congregacao_id = v_turma.congregacao_id AND p.status = 'ativo' AND p.data_nascimento IS NOT NULL
    AND (v_turma.idade_minima IS NULL OR date_part('year', age(current_date, p.data_nascimento)) >= v_turma.idade_minima)
    AND (v_turma.idade_maxima IS NULL OR date_part('year', age(current_date, p.data_nascimento)) <= v_turma.idade_maxima)
    AND NOT EXISTS (SELECT 1 FROM public.ensino_matriculas m WHERE m.turma_id = p_turma AND m.pessoa_id = p.id AND m.status = 'ativa')
  ORDER BY p.nome_completo
  LIMIT 500;
END $$;
REVOKE ALL ON FUNCTION public.recomendacoes_turma(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recomendacoes_turma(uuid) TO authenticated;

COMMIT;
