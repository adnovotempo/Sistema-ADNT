/*
# EBD no app de gestão, Loja do Portal e pedidos de revistas pelo Portal

1. EBD
   - Faixa etária nas classes, para recomendar alunos na matrícula.
   - Aulas criadas sozinhas (padrão: domingo às 8h, horário de Brasília),
     com aviso ao professor e ao secretário da classe. A Secretaria/EBD pode
     mudar o dia, a hora ou desligar por congregação.
   - aulas_ebd_painel(): aulas de hoje/da semana para a tela inicial do app.
2. Loja do Portal do Membro
   - Itens (Bíblias, Harpas, livros...), pedidos e linhas do pedido.
   - Pagamento por Pix da igreja (Sicredi, confirmado automaticamente) ou na
     igreja. Quem paga primeiro tem prioridade na entrega.
   - Permissões loja.visualizar e loja.gerenciar.
3. Revistas da EBD pelo Portal
   - O superintendente define o período de pedidos e liga cada revista ou
     livro de apoio às classes (aluno/professor).
   - O membro pede para si e para a família, só dentro do período.
   - Pagamento no Pix do superintendente (como hoje), com "já paguei".
   - Ao fim do período, aviso com o relatório para o pedido na CPAD.
*/

-- O valor novo do tipo precisa ser criado fora da transação.
ALTER TYPE public.contribution_kind ADD VALUE IF NOT EXISTS 'loja';

BEGIN;

-- ============================================================
-- PERMISSÕES DA LOJA
-- ============================================================

INSERT INTO public.permissoes (codigo, nome, descricao, modulo) VALUES
  ('loja.visualizar', 'Visualizar loja', 'Consultar itens e pedidos da Loja', 'loja'),
  ('loja.gerenciar', 'Gerenciar loja', 'Cadastrar itens e atender os pedidos da Loja', 'loja')
ON CONFLICT (codigo) DO NOTHING;

-- Secretaria Geral, Tesouraria e Pastor recebem a Loja; os demais pelo gerenciador de permissões.
INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT u.id, p.id, true FROM public.usuarios_sistema u CROSS JOIN public.permissoes p
WHERE u.ativo AND u.role::text IN ('secretaria_geral', 'tesouraria_geral', 'tesouraria_congregacao', 'pastor')
  AND p.codigo IN ('loja.visualizar', 'loja.gerenciar')
ON CONFLICT (usuario_id, permissao_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.loja_acesso(p_congregacao uuid, p_editar boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN public.has_permission(CASE WHEN p_editar THEN 'loja.gerenciar' ELSE 'loja.visualizar' END)
    AND (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao());
END $$;

-- Usuários administrativos com uma permissão na congregação (para avisos).
CREATE OR REPLACE FUNCTION public.usuarios_com_permissao(p_codigo text, p_congregacao uuid)
RETURNS TABLE (auth_user_id uuid) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT u.id FROM public.usuarios_sistema u
  JOIN public.usuario_permissoes up ON up.usuario_id = u.id AND up.permitido
  JOIN public.permissoes p ON p.id = up.permissao_id AND p.codigo = p_codigo
  WHERE u.ativo AND (u.scope::text = 'global' OR u.congregacao_id = p_congregacao);
END $$;

REVOKE ALL ON FUNCTION public.loja_acesso(uuid, boolean), public.usuarios_com_permissao(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.loja_acesso(uuid, boolean) TO authenticated;

-- ============================================================
-- 1. EBD: FAIXA ETÁRIA E AULAS AUTOMÁTICAS
-- ============================================================

ALTER TABLE public.ensino_turmas
  ADD COLUMN IF NOT EXISTS idade_minima smallint CHECK (idade_minima BETWEEN 0 AND 120),
  ADD COLUMN IF NOT EXISTS idade_maxima smallint CHECK (idade_maxima BETWEEN 0 AND 120);
DO $$ BEGIN
  ALTER TABLE public.ensino_turmas ADD CONSTRAINT ensino_turmas_faixa_etaria
    CHECK (idade_minima IS NULL OR idade_maxima IS NULL OR idade_minima <= idade_maxima);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.ebd_configuracoes (
  congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id) ON DELETE CASCADE,
  aulas_automaticas boolean NOT NULL DEFAULT true,
  dia_semana smallint NOT NULL DEFAULT 0 CHECK (dia_semana BETWEEN 0 AND 6),
  hora smallint NOT NULL DEFAULT 8 CHECK (hora BETWEEN 0 AND 23),
  atualizado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ebd_configuracoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_configuracoes FROM anon, authenticated;
GRANT SELECT ON public.ebd_configuracoes TO authenticated;
DROP POLICY IF EXISTS leitura ON public.ebd_configuracoes;
CREATE POLICY leitura ON public.ebd_configuracoes FOR SELECT TO authenticated
  USING (public.has_permission('ensino.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

-- Registro interno: cada turma recebe a aula automática uma única vez por data,
-- mesmo que alguém a exclua depois.
CREATE TABLE IF NOT EXISTS public.ebd_aulas_geradas (
  turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id) ON DELETE CASCADE,
  data_aula date NOT NULL,
  aula_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (turma_id, data_aula)
);
ALTER TABLE public.ebd_aulas_geradas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_aulas_geradas FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.salvar_configuracao_aulas_ebd(p_congregacao uuid, p_automaticas boolean, p_dia smallint, p_hora smallint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_permission('ensino.gerenciar') OR NOT (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  IF p_dia NOT BETWEEN 0 AND 6 OR p_hora NOT BETWEEN 0 AND 23 THEN RAISE EXCEPTION 'Dia ou hora inválidos'; END IF;
  INSERT INTO public.ebd_configuracoes (congregacao_id, aulas_automaticas, dia_semana, hora, atualizado_por, updated_at)
  VALUES (p_congregacao, p_automaticas, p_dia, p_hora, auth.uid(), now())
  ON CONFLICT (congregacao_id) DO UPDATE SET aulas_automaticas = excluded.aulas_automaticas, dia_semana = excluded.dia_semana,
    hora = excluded.hora, atualizado_por = excluded.atualizado_por, updated_at = now();
END $$;
REVOKE ALL ON FUNCTION public.salvar_configuracao_aulas_ebd(uuid, boolean, smallint, smallint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_configuracao_aulas_ebd(uuid, boolean, smallint, smallint) TO authenticated;

-- Roda de hora em hora: cria a aula do dia configurado a partir da hora
-- configurada (e nas horas seguintes, se a anterior falhar), sem repetir.
CREATE OR REPLACE FUNCTION public.gerar_aulas_ebd(p_agora timestamptz DEFAULT now())
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_local timestamp := p_agora AT TIME ZONE 'America/Sao_Paulo';
  v_dia date := (p_agora AT TIME ZONE 'America/Sao_Paulo')::date;
  v_total integer := 0;
  r record;
  v_aula uuid;
BEGIN
  FOR r IN
    SELECT t.id, t.nome, t.professor_pessoa_id, t.secretario_pessoa_id
    FROM public.ensino_turmas t
    JOIN public.congregacoes c ON c.id = t.congregacao_id AND c.ativo
    LEFT JOIN public.ebd_configuracoes e ON e.congregacao_id = t.congregacao_id
    WHERE t.tipo = 'ebd' AND t.status = 'ativa'
      AND COALESCE(e.aulas_automaticas, true)
      AND COALESCE(e.dia_semana, 0) = extract(dow FROM v_local)::int
      AND COALESCE(e.hora, 8) <= extract(hour FROM v_local)::int
      AND (t.data_inicio IS NULL OR t.data_inicio <= v_dia)
      AND (t.data_fim IS NULL OR t.data_fim >= v_dia)
      AND NOT EXISTS (SELECT 1 FROM public.ebd_aulas_geradas g WHERE g.turma_id = t.id AND g.data_aula = v_dia)
  LOOP
    v_aula := NULL;
    -- Se a classe já cadastrou a aula do dia, só registra e não duplica.
    IF NOT EXISTS (SELECT 1 FROM public.ensino_aulas a WHERE a.turma_id = r.id AND a.data_aula = v_dia) THEN
      INSERT INTO public.ensino_aulas (turma_id, titulo, data_aula, status)
      VALUES (r.id, 'Aula de ' || to_char(v_dia, 'DD/MM/YYYY'), v_dia, 'planejada')
      RETURNING id INTO v_aula;
      v_total := v_total + 1;
    END IF;
    INSERT INTO public.ebd_aulas_geradas (turma_id, data_aula, aula_id) VALUES (r.id, v_dia, v_aula) ON CONFLICT DO NOTHING;

    IF v_aula IS NOT NULL THEN
      -- Professor e secretário, um aviso por pessoa: pelo app de gestão, se tiverem acesso; senão pelo Portal.
      INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
      SELECT DISTINCT ON (d.pessoa_id) d.auth_user_id, 'Aula da EBD pronta',
        'A aula de hoje da classe ' || r.nome || ' já está no sistema. Abra para fazer a chamada.', 'informativo', d.link,
        'aula-ebd-' || v_aula::text || '-' || d.auth_user_id::text
      FROM (
        SELECT u.pessoa_id, u.id AS auth_user_id, '/dashboard/lideranca/turmas/' || r.id::text || '/aulas/' || v_aula::text || '/presenca' AS link, 1 AS ordem
        FROM public.usuarios_sistema u WHERE u.ativo AND u.pessoa_id IN (r.professor_pessoa_id, r.secretario_pessoa_id)
        UNION ALL
        SELECT pm.pessoa_id, pm.auth_user_id, '/membro/lideranca/turmas/' || r.id::text || '/aulas/' || v_aula::text || '/presenca', 2
        FROM public.portal_membros pm WHERE pm.ativo AND pm.pessoa_id IN (r.professor_pessoa_id, r.secretario_pessoa_id)
      ) d
      ORDER BY d.pessoa_id, d.ordem
      ON CONFLICT (chave_unica) DO NOTHING;
    END IF;
  END LOOP;
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.gerar_aulas_ebd(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gerar_aulas_ebd(timestamptz) TO service_role;

-- Quem combina com a faixa etária da classe (só com faixa definida).
CREATE OR REPLACE FUNCTION public.recomendacoes_turma(p_turma uuid)
RETURNS TABLE (pessoa_id uuid, nome_completo text, idade integer, turma_atual text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_turma public.ensino_turmas%ROWTYPE;
BEGIN
  SELECT * INTO v_turma FROM public.ensino_turmas WHERE id = p_turma;
  IF NOT FOUND THEN RAISE EXCEPTION 'Turma não encontrada.'; END IF;
  IF NOT (public.lidera_turma(p_turma) OR (public.has_permission('ensino.gerenciar')
    AND (public.is_global_user() OR v_turma.congregacao_id = public.get_current_user_congregacao()))) THEN
    RAISE EXCEPTION 'Sem permissão para esta turma' USING ERRCODE = '42501';
  END IF;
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

-- Tela inicial do app: a aula mais próxima de hoje de cada classe que a pessoa
-- acompanha (EBD da congregação ou classes em que é professor/secretário).
CREATE OR REPLACE FUNCTION public.aulas_ebd_painel()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_geral boolean := public.has_permission('ensino.visualizar');
  v_resultado jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(x ORDER BY x->>'ordem_classe', x->>'turma_nome'), '[]'::jsonb) INTO v_resultado FROM (
    SELECT DISTINCT ON (t.id) jsonb_build_object(
      'turma_id', t.id, 'turma_nome', t.nome, 'ordem_classe', lpad(COALESCE(t.ordem, 2147483647)::text, 10, '0'),
      'lider', public.lidera_turma(t.id),
      'aula_id', a.id, 'titulo', a.titulo, 'data_aula', a.data_aula, 'status', a.status,
      'alunos', (SELECT count(*) FROM public.ensino_matriculas m WHERE m.turma_id = t.id AND m.status = 'ativa'),
      'presentes', (SELECT count(*) FROM public.ensino_presencas pr WHERE pr.aula_id = a.id AND pr.status = 'presente'),
      'ofertas', a.ofertas, 'visitantes', a.visitantes) AS x
    FROM public.ensino_turmas t
    LEFT JOIN public.ensino_aulas a ON a.turma_id = t.id AND a.data_aula BETWEEN v_hoje - 6 AND v_hoje + 6
    WHERE t.tipo = 'ebd' AND t.status = 'ativa'
      AND (public.lidera_turma(t.id) OR (v_geral AND (public.is_global_user() OR t.congregacao_id = public.get_current_user_congregacao())))
    ORDER BY t.id, abs(a.data_aula - v_hoje) NULLS LAST, a.data_aula DESC
  ) s;
  RETURN v_resultado;
END $$;
REVOKE ALL ON FUNCTION public.aulas_ebd_painel() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aulas_ebd_painel() TO authenticated;

-- ============================================================
-- 2. LOJA
-- ============================================================

CREATE TABLE IF NOT EXISTS public.loja_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  categoria text NOT NULL DEFAULT 'outro' CHECK (categoria IN ('biblia', 'harpa', 'livro', 'outro')),
  nome text NOT NULL CHECK (length(trim(nome)) BETWEEN 1 AND 120),
  descricao text CHECK (length(descricao) <= 1000),
  preco_centavos integer NOT NULL CHECK (preco_centavos BETWEEN 0 AND 10000000),
  foto_path text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_loja_itens_congregacao ON public.loja_itens (congregacao_id, ativo);

CREATE TABLE IF NOT EXISTS public.loja_pedidos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero bigint GENERATED ALWAYS AS IDENTITY,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'aguardando_pagamento' CHECK (status IN ('aguardando_pagamento', 'pago', 'entregue', 'cancelado')),
  forma_pagamento text NOT NULL CHECK (forma_pagamento IN ('pix', 'na_igreja')),
  total_centavos integer NOT NULL CHECK (total_centavos >= 0),
  pago_em timestamptz,
  pago_via text CHECK (pago_via IN ('pix', 'igreja')),
  entregue_em timestamptz,
  cancelado_em timestamptz,
  observacoes text CHECK (length(observacoes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_loja_pedidos_congregacao ON public.loja_pedidos (congregacao_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loja_pedidos_pessoa ON public.loja_pedidos (pessoa_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.loja_pedido_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL REFERENCES public.loja_pedidos(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.loja_itens(id) ON DELETE RESTRICT,
  para_pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  nome text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade BETWEEN 1 AND 50),
  preco_centavos integer NOT NULL CHECK (preco_centavos >= 0)
);
CREATE INDEX IF NOT EXISTS idx_loja_pedido_itens_pedido ON public.loja_pedido_itens (pedido_id);

ALTER TABLE public.loja_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loja_pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loja_pedido_itens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.loja_itens, public.loja_pedidos, public.loja_pedido_itens FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.loja_itens TO authenticated;
GRANT SELECT ON public.loja_pedidos, public.loja_pedido_itens TO authenticated;

DROP POLICY IF EXISTS loja_itens_leitura ON public.loja_itens;
CREATE POLICY loja_itens_leitura ON public.loja_itens FOR SELECT TO authenticated USING (
  public.loja_acesso(congregacao_id)
  OR (ativo AND congregacao_id = (SELECT p.congregacao_id FROM public.pessoas p WHERE p.id = public.get_current_member_person_id())));
DROP POLICY IF EXISTS loja_itens_insercao ON public.loja_itens;
CREATE POLICY loja_itens_insercao ON public.loja_itens FOR INSERT TO authenticated WITH CHECK (public.loja_acesso(congregacao_id, true));
DROP POLICY IF EXISTS loja_itens_edicao ON public.loja_itens;
CREATE POLICY loja_itens_edicao ON public.loja_itens FOR UPDATE TO authenticated USING (public.loja_acesso(congregacao_id, true)) WITH CHECK (public.loja_acesso(congregacao_id, true));
DROP POLICY IF EXISTS loja_itens_exclusao ON public.loja_itens;
CREATE POLICY loja_itens_exclusao ON public.loja_itens FOR DELETE TO authenticated USING (public.loja_acesso(congregacao_id, true));

DROP POLICY IF EXISTS loja_pedidos_leitura ON public.loja_pedidos;
CREATE POLICY loja_pedidos_leitura ON public.loja_pedidos FOR SELECT TO authenticated USING (
  pessoa_id = public.get_current_member_person_id() OR public.loja_acesso(congregacao_id));
DROP POLICY IF EXISTS loja_pedido_itens_leitura ON public.loja_pedido_itens;
CREATE POLICY loja_pedido_itens_leitura ON public.loja_pedido_itens FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.loja_pedidos o WHERE o.id = pedido_id
    AND (o.pessoa_id = public.get_current_member_person_id() OR public.loja_acesso(o.congregacao_id))));

-- Fotos dos itens: leitura pública (são fotos de produtos); envio só por quem gerencia a Loja.
DO $$ BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('loja-itens', 'loja-itens', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
DROP POLICY IF EXISTS loja_itens_fotos_envio ON storage.objects;
CREATE POLICY loja_itens_fotos_envio ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'loja-itens' AND public.has_permission('loja.gerenciar'));
DROP POLICY IF EXISTS loja_itens_fotos_exclusao ON storage.objects;
CREATE POLICY loja_itens_fotos_exclusao ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'loja-itens' AND public.has_permission('loja.gerenciar'));

-- O membro faz o pedido para si ou para pessoas da família.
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
    SELECT * INTO v_item FROM public.loja_itens WHERE id = (v_linha->>'item_id')::uuid AND ativo AND congregacao_id = v_pessoa.congregacao_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Um dos itens não está mais disponível.'; END IF;
    v_qtd := (v_linha->>'quantidade')::integer;
    IF v_qtd IS NULL OR v_qtd NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
    v_para := NULLIF(v_linha->>'para_pessoa_id', '')::uuid;
    IF v_para IS NOT NULL AND v_para <> v_pessoa.id AND NOT EXISTS (
      SELECT 1 FROM public.pessoas f WHERE f.id = v_para AND f.status = 'ativo' AND v_pessoa.familia_id IS NOT NULL AND f.familia_id = v_pessoa.familia_id) THEN
      RAISE EXCEPTION 'Você só pode pedir para você ou para a sua família.';
    END IF;
    INSERT INTO public.loja_pedido_itens (pedido_id, item_id, para_pessoa_id, nome, quantidade, preco_centavos)
    VALUES (v_pedido, v_item.id, COALESCE(v_para, v_pessoa.id), v_item.nome, v_qtd, v_item.preco_centavos);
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

CREATE OR REPLACE FUNCTION public.loja_cancelar_meu_pedido(p_pedido uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.loja_pedidos SET status = 'cancelado', cancelado_em = now(), updated_at = now()
  WHERE id = p_pedido AND pessoa_id = public.get_current_member_person_id() AND status = 'aguardando_pagamento';
  IF NOT FOUND THEN RAISE EXCEPTION 'Só é possível cancelar pedido que ainda não foi pago.'; END IF;
END $$;

-- Atendimento pela Secretaria/Tesouraria.
CREATE OR REPLACE FUNCTION public.loja_atualizar_pedido(p_pedido uuid, p_acao text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.loja_pedidos%ROWTYPE;
BEGIN
  SELECT * INTO v FROM public.loja_pedidos WHERE id = p_pedido FOR UPDATE;
  IF NOT FOUND OR NOT public.loja_acesso(v.congregacao_id, true) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;
  IF p_acao = 'pago' THEN
    IF v.status <> 'aguardando_pagamento' THEN RAISE EXCEPTION 'O pedido não está aguardando pagamento.'; END IF;
    UPDATE public.loja_pedidos SET status = 'pago', pago_em = now(), pago_via = 'igreja', updated_at = now() WHERE id = v.id;
  ELSIF p_acao = 'entregue' THEN
    IF v.status NOT IN ('pago', 'aguardando_pagamento') THEN RAISE EXCEPTION 'Este pedido não pode ser entregue.'; END IF;
    -- Entregar um pedido ainda não pago registra o pagamento na igreja.
    UPDATE public.loja_pedidos SET status = 'entregue', entregue_em = now(), pago_em = COALESCE(pago_em, now()),
      pago_via = COALESCE(pago_via, 'igreja'), updated_at = now() WHERE id = v.id;
  ELSIF p_acao = 'cancelar' THEN
    IF v.status = 'entregue' OR v.pago_via = 'pix' THEN RAISE EXCEPTION 'Pedido entregue ou pago por Pix não pode ser cancelado aqui.'; END IF;
    UPDATE public.loja_pedidos SET status = 'cancelado', cancelado_em = now(), updated_at = now() WHERE id = v.id;
  ELSIF p_acao = 'reabrir' THEN
    IF v.status <> 'cancelado' THEN RAISE EXCEPTION 'Só pedidos cancelados podem ser reabertos.'; END IF;
    UPDATE public.loja_pedidos SET status = CASE WHEN pago_em IS NULL THEN 'aguardando_pagamento' ELSE 'pago' END,
      cancelado_em = NULL, updated_at = now() WHERE id = v.id;
  ELSE
    RAISE EXCEPTION 'Ação inválida';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.loja_criar_pedido(jsonb, text, text), public.loja_cancelar_meu_pedido(uuid), public.loja_atualizar_pedido(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.loja_criar_pedido(jsonb, text, text), public.loja_cancelar_meu_pedido(uuid), public.loja_atualizar_pedido(uuid, text) TO authenticated;

-- Aviso ao membro quando o pagamento é confirmado (Pix ou na igreja).
CREATE OR REPLACE FUNCTION public.loja_avisar_pagamento()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago' THEN
    INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
    SELECT pm.auth_user_id, 'Pagamento confirmado', 'Recebemos o pagamento do seu pedido nº ' || NEW.numero || ' da Loja.',
      'informativo', '/membro?aba=loja', 'loja-pago-' || NEW.id::text
    FROM public.portal_membros pm WHERE pm.pessoa_id = NEW.pessoa_id AND pm.ativo LIMIT 1
    ON CONFLICT (chave_unica) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS loja_avisar_pagamento ON public.loja_pedidos;
CREATE TRIGGER loja_avisar_pagamento AFTER UPDATE OF status ON public.loja_pedidos FOR EACH ROW EXECUTE FUNCTION public.loja_avisar_pagamento();

-- Pix da igreja: a cobrança do pedido usa a mesma fila de contribuições.
ALTER TABLE public.contribuicoes_pix ADD COLUMN IF NOT EXISTS loja_pedido_id uuid REFERENCES public.loja_pedidos(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_contribuicoes_pix_loja ON public.contribuicoes_pix (loja_pedido_id) WHERE loja_pedido_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.loja_pix_confirmado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status::text = 'pago' AND OLD.status::text IS DISTINCT FROM 'pago' AND NEW.loja_pedido_id IS NOT NULL THEN
    UPDATE public.loja_pedidos SET status = CASE WHEN status = 'entregue' THEN status ELSE 'pago' END,
      pago_em = COALESCE(pago_em, NEW.pago_em, now()), pago_via = 'pix', forma_pagamento = 'pix', cancelado_em = NULL, updated_at = now()
    WHERE id = NEW.loja_pedido_id AND pago_em IS NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS loja_pix_confirmado ON public.contribuicoes_pix;
CREATE TRIGGER loja_pix_confirmado AFTER UPDATE OF status ON public.contribuicoes_pix FOR EACH ROW EXECUTE FUNCTION public.loja_pix_confirmado();

-- No financeiro, o recebimento entra como "Loja", não como contribuição.
CREATE OR REPLACE FUNCTION public.loja_categoria_lancamento()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_numero bigint;
BEGIN
  IF NEW.contribuicao_pix_id IS NOT NULL THEN
    SELECT o.numero INTO v_numero FROM public.contribuicoes_pix c JOIN public.loja_pedidos o ON o.id = c.loja_pedido_id
    WHERE c.id = NEW.contribuicao_pix_id AND c.tipo::text = 'loja';
    IF FOUND THEN
      NEW.categoria := 'Loja';
      NEW.descricao := 'Pedido nº ' || v_numero || ' da Loja pago via Portal do Membro';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS loja_categoria_lancamento ON public.lancamentos_financeiros;
CREATE TRIGGER loja_categoria_lancamento BEFORE INSERT ON public.lancamentos_financeiros FOR EACH ROW EXECUTE FUNCTION public.loja_categoria_lancamento();
REVOKE ALL ON FUNCTION public.loja_avisar_pagamento(), public.loja_pix_confirmado(), public.loja_categoria_lancamento() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- 3. REVISTAS DA EBD PELO PORTAL
-- ============================================================

ALTER TABLE public.ebd_revista_periodos
  ADD COLUMN IF NOT EXISTS pedidos_inicio date,
  ADD COLUMN IF NOT EXISTS pedidos_fim date,
  ADD COLUMN IF NOT EXISTS configurado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS relatorio_avisado_em timestamptz;
DO $$ BEGIN
  ALTER TABLE public.ebd_revista_periodos ADD CONSTRAINT ebd_revista_periodos_janela
    CHECK (pedidos_inicio IS NULL OR pedidos_fim IS NULL OR pedidos_inicio <= pedidos_fim);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.ebd_revista_tipos
  ADD COLUMN IF NOT EXISTS categoria text NOT NULL DEFAULT 'revista' CHECK (categoria IN ('revista', 'livro_apoio'));
ALTER TABLE public.ebd_revista_pedidos
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'secretaria' CHECK (origem IN ('secretaria', 'portal'));

CREATE TABLE IF NOT EXISTS public.ebd_revista_tipo_turmas (
  tipo_id uuid NOT NULL REFERENCES public.ebd_revista_tipos(id) ON DELETE CASCADE,
  turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id) ON DELETE CASCADE,
  publico text NOT NULL CHECK (publico IN ('aluno', 'professor')),
  PRIMARY KEY (tipo_id, turma_id, publico)
);
CREATE TABLE IF NOT EXISTS public.ebd_revista_pagamento_informado (
  periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id) ON DELETE CASCADE,
  grupo_id uuid NOT NULL,
  pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  informado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (periodo_id, grupo_id)
);
ALTER TABLE public.ebd_revista_tipo_turmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ebd_revista_pagamento_informado ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_tipo_turmas, public.ebd_revista_pagamento_informado FROM anon, authenticated;
GRANT SELECT ON public.ebd_revista_tipo_turmas, public.ebd_revista_pagamento_informado TO authenticated;
DROP POLICY IF EXISTS leitura ON public.ebd_revista_tipo_turmas;
CREATE POLICY leitura ON public.ebd_revista_tipo_turmas FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.ebd_revista_tipos t WHERE t.id = tipo_id AND public.ebd_revistas_acesso(t.periodo_id, false)));
DROP POLICY IF EXISTS leitura ON public.ebd_revista_pagamento_informado;
CREATE POLICY leitura ON public.ebd_revista_pagamento_informado FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id, false));

-- Período de pedidos e ligação revista ↔ classe (superintendente: ensino.gerenciar).
CREATE OR REPLACE FUNCTION public.configurar_revistas_ebd(p_acao text, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_periodo public.ebd_revista_periodos%ROWTYPE;
  v_tipo uuid;
  v_inicio date;
  v_fim date;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos WHERE id = (p_dados->>'periodo_id')::uuid FOR UPDATE;
  IF NOT FOUND OR NOT public.ebd_revistas_acesso(v_periodo.id, true) THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501'; END IF;

  IF p_acao = 'janela' THEN
    v_inicio := NULLIF(p_dados->>'inicio', '')::date;
    v_fim := NULLIF(p_dados->>'fim', '')::date;
    IF (v_inicio IS NULL) <> (v_fim IS NULL) OR v_inicio > v_fim THEN RAISE EXCEPTION 'Informe o início e o fim do período de pedidos.'; END IF;
    IF v_periodo.encerrado AND v_inicio IS NOT NULL THEN RAISE EXCEPTION 'Trimestre encerrado'; END IF;
    UPDATE public.ebd_revista_periodos SET pedidos_inicio = v_inicio, pedidos_fim = v_fim, configurado_por = auth.uid(),
      relatorio_avisado_em = NULL WHERE id = v_periodo.id;
    -- Avisa os membros quando os pedidos já estão abertos.
    IF v_inicio IS NOT NULL AND v_inicio <= v_hoje AND v_fim >= v_hoje THEN
      INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
      SELECT pm.auth_user_id, 'Pedidos de revistas da EBD abertos',
        'Faça o pedido das revistas do ' || v_periodo.trimestre || 'º trimestre para você e sua família até ' || to_char(v_fim, 'DD/MM') || '.',
        'informativo', '/membro?aba=loja', 'revistas-abertas-' || v_periodo.id::text || '-' || v_inicio::text || '-' || pm.auth_user_id::text
      FROM public.portal_membros pm JOIN public.pessoas p ON p.id = pm.pessoa_id AND p.status = 'ativo' AND p.congregacao_id = v_periodo.congregacao_id
      WHERE pm.ativo
      ON CONFLICT (chave_unica) DO NOTHING;
    END IF;
  ELSIF p_acao = 'vincular' THEN
    SELECT id INTO v_tipo FROM public.ebd_revista_tipos WHERE id = (p_dados->>'tipo_id')::uuid AND periodo_id = v_periodo.id;
    IF v_tipo IS NULL THEN RAISE EXCEPTION 'Revista inválida'; END IF;
    IF p_dados ? 'categoria' THEN
      UPDATE public.ebd_revista_tipos SET categoria = p_dados->>'categoria' WHERE id = v_tipo;
    END IF;
    DELETE FROM public.ebd_revista_tipo_turmas WHERE tipo_id = v_tipo;
    INSERT INTO public.ebd_revista_tipo_turmas (tipo_id, turma_id, publico)
    SELECT v_tipo, t.id, x->>'publico' FROM jsonb_array_elements(COALESCE(p_dados->'turmas', '[]')) x
    JOIN public.ensino_turmas t ON t.id = (x->>'turma_id')::uuid AND t.congregacao_id = v_periodo.congregacao_id AND t.tipo = 'ebd'
    WHERE x->>'publico' IN ('aluno', 'professor')
    ON CONFLICT DO NOTHING;
  ELSE
    RAISE EXCEPTION 'Ação inválida';
  END IF;
  RETURN v_periodo.id;
END $$;
REVOKE ALL ON FUNCTION public.configurar_revistas_ebd(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.configurar_revistas_ebd(text, jsonb) TO authenticated;

-- Pessoas pelas quais o membro pode pedir: ele e a família ativa.
CREATE OR REPLACE FUNCTION public.ebd_familia_do_membro()
RETURNS TABLE (pessoa_id uuid) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_pessoa public.pessoas%ROWTYPE;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status = 'ativo';
  IF NOT FOUND THEN RETURN; END IF;
  RETURN QUERY SELECT p.id FROM public.pessoas p
  WHERE p.status = 'ativo' AND p.congregacao_id = v_pessoa.congregacao_id
    AND (p.id = v_pessoa.id OR (v_pessoa.familia_id IS NOT NULL AND p.familia_id = v_pessoa.familia_id));
END $$;
REVOKE ALL ON FUNCTION public.ebd_familia_do_membro() FROM PUBLIC, anon, authenticated;

-- Para quem o membro pode pedir na Loja: ele e a família ativa.
CREATE OR REPLACE FUNCTION public.minha_familia_portal()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', p.id, 'nome', COALESCE(p.nome_preferencial, p.nome_completo), 'eu', p.id = public.get_current_member_person_id())
    ORDER BY p.id <> public.get_current_member_person_id(), p.nome_completo), '[]'::jsonb)
  FROM public.pessoas p WHERE p.id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f);
$$;
REVOKE ALL ON FUNCTION public.minha_familia_portal() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.minha_familia_portal() TO authenticated;

CREATE OR REPLACE FUNCTION public.ebd_revistas_portal()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_periodo public.ebd_revista_periodos%ROWTYPE;
  v_grupo uuid;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status = 'ativo';
  IF NOT FOUND THEN RETURN jsonb_build_object('periodo', NULL); END IF;
  v_grupo := COALESCE(v_pessoa.familia_id, v_pessoa.id);

  -- Período aberto agora; senão, o último em que a família tem pedido.
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos q
  WHERE q.congregacao_id = v_pessoa.congregacao_id AND NOT q.encerrado AND q.pedidos_inicio <= v_hoje AND q.pedidos_fim >= v_hoje
  ORDER BY q.ano DESC, q.trimestre DESC LIMIT 1;
  IF NOT FOUND THEN
    SELECT q.* INTO v_periodo FROM public.ebd_revista_periodos q
    WHERE q.congregacao_id = v_pessoa.congregacao_id AND EXISTS (
      SELECT 1 FROM public.ebd_revista_pedidos o WHERE o.periodo_id = q.id AND o.pessoa_id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f))
    ORDER BY q.ano DESC, q.trimestre DESC LIMIT 1;
  END IF;
  IF v_periodo.id IS NULL THEN RETURN jsonb_build_object('periodo', NULL); END IF;

  RETURN jsonb_build_object(
    'periodo', jsonb_build_object('id', v_periodo.id, 'ano', v_periodo.ano, 'trimestre', v_periodo.trimestre,
      'pedidos_inicio', v_periodo.pedidos_inicio, 'pedidos_fim', v_periodo.pedidos_fim, 'encerrado', v_periodo.encerrado,
      'aberto', NOT v_periodo.encerrado AND v_periodo.pedidos_inicio <= v_hoje AND v_periodo.pedidos_fim >= v_hoje),
    'congregacao', (SELECT COALESCE(c.nome_curto, c.nome) FROM public.congregacoes c WHERE c.id = v_pessoa.congregacao_id),
    'familia_nome', COALESCE((SELECT f.nome FROM public.familias f WHERE f.id = v_pessoa.familia_id), v_pessoa.nome_completo),
    'grupo_id', v_grupo,
    'familia', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'nome', COALESCE(p.nome_preferencial, p.nome_completo), 'eu', p.id = v_pessoa.id,
      'classes', COALESCE((SELECT jsonb_agg(jsonb_build_object('turma_id', c.turma_id, 'turma_nome', c.nome, 'publico', c.publico)) FROM (
          SELECT t.id AS turma_id, t.nome, 'aluno'::text AS publico FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id = m.turma_id
          WHERE m.pessoa_id = p.id AND m.status = 'ativa' AND t.tipo = 'ebd' AND t.status = 'ativa'
          UNION SELECT t.id, t.nome, 'professor' FROM public.ensino_turmas t WHERE t.professor_pessoa_id = p.id AND t.tipo = 'ebd' AND t.status = 'ativa') c), '[]'::jsonb))
      ORDER BY p.id <> v_pessoa.id, p.nome_completo)
      FROM public.pessoas p WHERE p.id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f)), '[]'::jsonb),
    'tipos', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'preco_centavos', t.preco_centavos, 'categoria', t.categoria,
      'turmas', COALESCE((SELECT jsonb_agg(jsonb_build_object('turma_id', l.turma_id, 'publico', l.publico)) FROM public.ebd_revista_tipo_turmas l WHERE l.tipo_id = t.id), '[]'::jsonb))
      ORDER BY t.categoria DESC, t.nome) FROM public.ebd_revista_tipos t WHERE t.periodo_id = v_periodo.id), '[]'::jsonb),
    'pedidos', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'pessoa_id', o.pessoa_id, 'tipo_id', o.tipo_id, 'quantidade', o.quantidade,
      'entregue', o.entregue, 'preco_centavos', o.preco_centavos, 'turma_nome', t.nome, 'origem', o.origem))
      FROM public.ebd_revista_pedidos o JOIN public.ensino_turmas t ON t.id = o.turma_id
      WHERE o.periodo_id = v_periodo.id AND o.pessoa_id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f)), '[]'::jsonb),
    'pago_centavos', COALESCE((SELECT sum(valor_centavos) FROM public.ebd_revista_pagamentos WHERE periodo_id = v_periodo.id AND grupo_id = v_grupo), 0),
    'informado_em', (SELECT informado_em FROM public.ebd_revista_pagamento_informado WHERE periodo_id = v_periodo.id AND grupo_id = v_grupo),
    'pix', (SELECT jsonb_build_object('congregacao_id', x.congregacao_id, 'chave', x.chave, 'tipo', x.tipo, 'beneficiario', x.beneficiario, 'banco', x.banco, 'cidade', x.cidade)
      FROM public.ebd_revista_pix x WHERE x.congregacao_id = v_pessoa.congregacao_id));
END $$;

-- Salva o pedido da família inteiro (o que não vier na lista sai do pedido).
CREATE OR REPLACE FUNCTION public.ebd_salvar_pedido_revistas(p_periodo uuid, p_itens jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_periodo public.ebd_revista_periodos%ROWTYPE;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_grupo uuid;
  v_pago boolean;
  v_linha jsonb;
  v_alvo public.pessoas%ROWTYPE;
  v_tipo public.ebd_revista_tipos%ROWTYPE;
  v_qtd integer;
  v_turma uuid;
  v_total integer := 0;
  v_desejados jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status = 'ativo';
  IF NOT FOUND THEN RAISE EXCEPTION 'Seu acesso ao Portal do Membro não está ativo.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos WHERE id = p_periodo AND congregacao_id = v_pessoa.congregacao_id FOR UPDATE;
  IF NOT FOUND OR v_periodo.encerrado OR v_periodo.pedidos_inicio IS NULL OR v_hoje NOT BETWEEN v_periodo.pedidos_inicio AND v_periodo.pedidos_fim THEN
    RAISE EXCEPTION 'O período de pedidos de revistas não está aberto.';
  END IF;
  IF jsonb_typeof(p_itens) IS DISTINCT FROM 'array' OR jsonb_array_length(p_itens) > 80 THEN RAISE EXCEPTION 'Pedido inválido.'; END IF;
  v_grupo := COALESCE(v_pessoa.familia_id, v_pessoa.id);
  v_pago := EXISTS (SELECT 1 FROM public.ebd_revista_pagamentos WHERE periodo_id = p_periodo AND grupo_id = v_grupo);

  FOR v_linha IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_qtd := COALESCE((v_linha->>'quantidade')::integer, 0);
    IF v_qtd NOT BETWEEN 0 AND 20 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
    CONTINUE WHEN v_qtd = 0;
    SELECT * INTO v_alvo FROM public.pessoas WHERE id = (v_linha->>'pessoa_id')::uuid
      AND id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f);
    IF NOT FOUND THEN RAISE EXCEPTION 'Você só pode pedir para você ou para a sua família.'; END IF;
    SELECT * INTO v_tipo FROM public.ebd_revista_tipos WHERE id = (v_linha->>'tipo_id')::uuid AND periodo_id = p_periodo;
    IF NOT FOUND THEN RAISE EXCEPTION 'Revista inválida.'; END IF;

    -- Classe do pedido: a classe da pessoa ligada à revista; senão uma classe
    -- da revista; senão a classe em que a pessoa estuda ou ensina.
    SELECT l.turma_id INTO v_turma FROM public.ebd_revista_tipo_turmas l
    WHERE l.tipo_id = v_tipo.id AND (
      (l.publico = 'aluno' AND EXISTS (SELECT 1 FROM public.ensino_matriculas m WHERE m.turma_id = l.turma_id AND m.pessoa_id = v_alvo.id AND m.status = 'ativa'))
      OR (l.publico = 'professor' AND EXISTS (SELECT 1 FROM public.ensino_turmas t WHERE t.id = l.turma_id AND t.professor_pessoa_id = v_alvo.id)))
    LIMIT 1;
    IF v_turma IS NULL THEN
      SELECT m.turma_id INTO v_turma FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id = m.turma_id AND t.tipo = 'ebd'
      WHERE m.pessoa_id = v_alvo.id AND m.status = 'ativa' ORDER BY t.ordem NULLS LAST LIMIT 1;
    END IF;
    IF v_turma IS NULL THEN
      SELECT t.id INTO v_turma FROM public.ensino_turmas t WHERE t.professor_pessoa_id = v_alvo.id AND t.tipo = 'ebd' AND t.status = 'ativa' LIMIT 1;
    END IF;
    IF v_turma IS NULL THEN
      SELECT l.turma_id INTO v_turma FROM public.ebd_revista_tipo_turmas l WHERE l.tipo_id = v_tipo.id LIMIT 1;
    END IF;
    IF v_turma IS NULL THEN
      RAISE EXCEPTION 'Para pedir "%" para %, a pessoa precisa estar matriculada em uma classe da EBD.', v_tipo.nome, v_alvo.nome_completo;
    END IF;

    INSERT INTO public.ebd_revista_pedidos (periodo_id, tipo_id, pessoa_id, turma_id, familia_id, quantidade, preco_centavos, confirmado, origem)
    VALUES (p_periodo, v_tipo.id, v_alvo.id, v_turma, v_alvo.familia_id, v_qtd, v_tipo.preco_centavos, true, 'portal')
    ON CONFLICT (periodo_id, pessoa_id, tipo_id) DO UPDATE SET quantidade = GREATEST(excluded.quantidade, ebd_revista_pedidos.entregue), confirmado = true;
    v_desejados := v_desejados || jsonb_build_object('p', v_alvo.id, 't', v_tipo.id);
    v_total := v_total + 1;
    v_turma := NULL;
  END LOOP;

  -- Retira o que saiu da lista (só pedidos feitos pelo Portal, ainda não entregues).
  IF EXISTS (SELECT 1 FROM public.ebd_revista_pedidos o WHERE o.periodo_id = p_periodo AND o.origem = 'portal'
      AND o.pessoa_id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f)
      AND NOT v_desejados @> jsonb_build_array(jsonb_build_object('p', o.pessoa_id, 't', o.tipo_id))) THEN
    IF v_pago THEN RAISE EXCEPTION 'Já há pagamento registrado. Para retirar revistas, fale com o superintendente.'; END IF;
    DELETE FROM public.ebd_revista_pedidos o WHERE o.periodo_id = p_periodo AND o.entregue = 0 AND o.origem = 'portal'
      AND o.pessoa_id IN (SELECT f.pessoa_id FROM public.ebd_familia_do_membro() f)
      AND NOT v_desejados @> jsonb_build_array(jsonb_build_object('p', o.pessoa_id, 't', o.tipo_id));
  END IF;
  RETURN v_total;
END $$;

-- "Já paguei" no Pix do superintendente: vale como ordem de prioridade.
CREATE OR REPLACE FUNCTION public.ebd_informar_pagamento_revistas(p_periodo uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_grupo uuid;
  v_quando timestamptz;
  v_periodo public.ebd_revista_periodos%ROWTYPE;
BEGIN
  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = public.get_current_member_person_id() AND status = 'ativo';
  IF NOT FOUND THEN RAISE EXCEPTION 'Seu acesso ao Portal do Membro não está ativo.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO v_periodo FROM public.ebd_revista_periodos WHERE id = p_periodo AND congregacao_id = v_pessoa.congregacao_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Período inválido.'; END IF;
  v_grupo := COALESCE(v_pessoa.familia_id, v_pessoa.id);
  IF NOT EXISTS (SELECT 1 FROM public.ebd_revista_pedidos WHERE periodo_id = p_periodo AND COALESCE(familia_id, pessoa_id) = v_grupo AND confirmado) THEN
    RAISE EXCEPTION 'Faça o pedido antes de informar o pagamento.';
  END IF;
  INSERT INTO public.ebd_revista_pagamento_informado (periodo_id, grupo_id, pessoa_id) VALUES (p_periodo, v_grupo, v_pessoa.id)
  ON CONFLICT (periodo_id, grupo_id) DO NOTHING;
  SELECT informado_em INTO v_quando FROM public.ebd_revista_pagamento_informado WHERE periodo_id = p_periodo AND grupo_id = v_grupo;
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.auth_user_id, 'Pagamento de revistas informado', v_pessoa.nome_completo || ' informou o pagamento das revistas da EBD. Confira o Pix.',
    'informativo', '/dashboard/ensino/pedidos-revistas?periodo=' || p_periodo::text, 'revistas-pagas-' || p_periodo::text || '-' || v_grupo::text || '-' || u.auth_user_id::text
  FROM (SELECT v_periodo.configurado_por AS auth_user_id WHERE v_periodo.configurado_por IS NOT NULL
        UNION SELECT x.auth_user_id FROM public.usuarios_com_permissao('ensino.gerenciar', v_periodo.congregacao_id) x) u
  ON CONFLICT (chave_unica) DO NOTHING;
  RETURN v_quando;
END $$;

REVOKE ALL ON FUNCTION public.ebd_revistas_portal(), public.ebd_salvar_pedido_revistas(uuid, jsonb), public.ebd_informar_pagamento_revistas(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ebd_revistas_portal(), public.ebd_salvar_pedido_revistas(uuid, jsonb), public.ebd_informar_pagamento_revistas(uuid) TO authenticated;

-- Relatório para o pedido na CPAD e fila de entrega por ordem de pagamento.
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

-- Fim do período: avisa o superintendente com o link do relatório.
CREATE OR REPLACE FUNCTION public.avisar_fim_pedidos_revistas(p_dia date DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; v_total integer := 0;
BEGIN
  FOR r IN SELECT * FROM public.ebd_revista_periodos
    WHERE pedidos_fim IS NOT NULL AND pedidos_fim < p_dia AND relatorio_avisado_em IS NULL FOR UPDATE
  LOOP
    INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
    SELECT u.auth_user_id, 'Pedidos de revistas encerrados',
      'O período de pedidos do ' || r.trimestre || 'º trimestre terminou. O relatório para o pedido na CPAD está pronto.',
      'aviso', '/dashboard/ensino/pedidos-revistas?periodo=' || r.id::text, 'revistas-relatorio-' || r.id::text || '-' || r.pedidos_fim::text || '-' || u.auth_user_id::text
    FROM (SELECT r.configurado_por AS auth_user_id WHERE r.configurado_por IS NOT NULL
          UNION SELECT x.auth_user_id FROM public.usuarios_com_permissao('ensino.gerenciar', r.congregacao_id) x) u
    ON CONFLICT (chave_unica) DO NOTHING;
    UPDATE public.ebd_revista_periodos SET relatorio_avisado_em = now() WHERE id = r.id;
    v_total := v_total + 1;
  END LOOP;
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.avisar_fim_pedidos_revistas(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.avisar_fim_pedidos_revistas(date) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
-- Horários em UTC: aulas de hora em hora; aviso do relatório às 8h de Brasília.
SELECT cron.schedule('aulas-ebd-automaticas', '0 * * * *', 'SELECT public.gerar_aulas_ebd()');
SELECT cron.schedule('revistas-fim-pedidos', '0 11 * * *', 'SELECT public.avisar_fim_pedidos_revistas()');

NOTIFY pgrst, 'reload schema';
COMMIT;
