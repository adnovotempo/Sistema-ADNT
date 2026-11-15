/*
# Portal do Membro, Contribuições Pix e Controle Financeiro

Migration incremental. Preserva integralmente o esquema existente e acrescenta:
- vínculo seguro entre auth.users e pessoas;
- cobranças Pix de dízimo, oferta e contribuição;
- histórico individual do membro;
- controle financeiro com lançamento automático e idempotente;
- RLS para membro, tesouraria e escopo de congregação.

IMPORTANTE: nenhuma cobrança é marcada como paga pelo cliente. Somente a função
de confirmação, restrita ao service_role, pode confirmar o Pix e gerar o
lançamento financeiro correspondente.
*/

-- ============================================================
-- ENUMS
-- ============================================================

DO $$ BEGIN
  CREATE TYPE public.contribution_kind AS ENUM ('dizimo', 'oferta', 'contribuicao');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pix_contribution_status AS ENUM (
    'criando',
    'aguardando_pagamento',
    'pago',
    'expirado',
    'cancelado',
    'erro'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.financial_entry_kind AS ENUM ('entrada', 'saida');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.financial_entry_status AS ENUM ('confirmado', 'cancelado');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- PORTAL_MEMBROS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.portal_membros (
  auth_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pessoa_id uuid NOT NULL UNIQUE REFERENCES public.pessoas(id) ON DELETE CASCADE,
  ativo boolean NOT NULL DEFAULT true,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.portal_membros ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_portal_membros_updated_at ON public.portal_membros;
CREATE TRIGGER trg_portal_membros_updated_at
  BEFORE UPDATE ON public.portal_membros
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Retorna a pessoa vinculada ao usuário autenticado, somente quando o acesso
-- do portal está ativo. SECURITY DEFINER evita recursão nas policies.
CREATE OR REPLACE FUNCTION public.get_current_member_person_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT pessoa_id
  FROM public.portal_membros
  WHERE auth_user_id = auth.uid() AND ativo = true;
$$;

REVOKE EXECUTE ON FUNCTION public.get_current_member_person_id() FROM public;
GRANT EXECUTE ON FUNCTION public.get_current_member_person_id() TO authenticated;

DROP POLICY IF EXISTS "portal_membros_select_own_or_admin" ON public.portal_membros;
CREATE POLICY "portal_membros_select_own_or_admin"
  ON public.portal_membros FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR (
      public.has_permission('pessoas.visualizar')
      AND (
        public.is_global_user()
        OR EXISTS (
          SELECT 1
          FROM public.pessoas p
          WHERE p.id = portal_membros.pessoa_id
            AND p.congregacao_id = public.get_current_user_congregacao()
        )
      )
    )
  );

DROP POLICY IF EXISTS "portal_membros_update_by_admin" ON public.portal_membros;
CREATE POLICY "portal_membros_update_by_admin"
  ON public.portal_membros FOR UPDATE
  TO authenticated
  USING (
    public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR EXISTS (
        SELECT 1 FROM public.pessoas p
        WHERE p.id = portal_membros.pessoa_id
          AND p.congregacao_id = public.get_current_user_congregacao()
      )
    )
  )
  WITH CHECK (
    public.has_permission('pessoas.editar')
    AND (
      public.is_global_user()
      OR EXISTS (
        SELECT 1 FROM public.pessoas p
        WHERE p.id = portal_membros.pessoa_id
          AND p.congregacao_id = public.get_current_user_congregacao()
      )
    )
  );

-- O membro pode ler somente o próprio cadastro de pessoa. As policies
-- administrativas existentes continuam válidas e independentes.
DROP POLICY IF EXISTS "pessoas_select_own_portal_profile" ON public.pessoas;
CREATE POLICY "pessoas_select_own_portal_profile"
  ON public.pessoas FOR SELECT
  TO authenticated
  USING (id = public.get_current_member_person_id());

-- ============================================================
-- CONTRIBUICOES_PIX
-- ============================================================

CREATE TABLE IF NOT EXISTS public.contribuicoes_pix (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membro_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  pessoa_nome text NOT NULL,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  tipo public.contribution_kind NOT NULL,
  valor_solicitado numeric(12,2) NOT NULL CHECK (valor_solicitado > 0),
  valor_recebido numeric(12,2),
  txid text NOT NULL UNIQUE CHECK (txid ~ '^[A-Za-z0-9]{26,35}$'),
  status public.pix_contribution_status NOT NULL DEFAULT 'criando',
  pix_copia_cola text,
  location text,
  expira_em timestamptz,
  pago_em timestamptz,
  end_to_end_id text UNIQUE,
  erro_codigo text,
  erro_mensagem text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contribuicoes_pix ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_contribuicoes_pix_updated_at ON public.contribuicoes_pix;
CREATE TRIGGER trg_contribuicoes_pix_updated_at
  BEFORE UPDATE ON public.contribuicoes_pix
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_contribuicoes_pix_membro ON public.contribuicoes_pix(membro_auth_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contribuicoes_pix_pessoa ON public.contribuicoes_pix(pessoa_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contribuicoes_pix_congregacao ON public.contribuicoes_pix(congregacao_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contribuicoes_pix_status ON public.contribuicoes_pix(status, created_at DESC);

DROP POLICY IF EXISTS "contribuicoes_pix_select_own_or_finance" ON public.contribuicoes_pix;
CREATE POLICY "contribuicoes_pix_select_own_or_finance"
  ON public.contribuicoes_pix FOR SELECT
  TO authenticated
  USING (
    membro_auth_user_id = auth.uid()
    OR (
      public.has_permission('financeiro.visualizar')
      AND (
        public.is_global_user()
        OR congregacao_id = public.get_current_user_congregacao()
      )
    )
  );

-- ============================================================
-- LANCAMENTOS_FINANCEIROS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.lancamentos_financeiros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  tipo public.financial_entry_kind NOT NULL,
  categoria text NOT NULL,
  descricao text NOT NULL,
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  data_lancamento date NOT NULL DEFAULT current_date,
  status public.financial_entry_status NOT NULL DEFAULT 'confirmado',
  origem text NOT NULL,
  contribuicao_pix_id uuid UNIQUE REFERENCES public.contribuicoes_pix(id) ON DELETE RESTRICT,
  pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  pessoa_nome text,
  referencia_externa text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.lancamentos_financeiros ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_lancamentos_financeiros_updated_at ON public.lancamentos_financeiros;
CREATE TRIGGER trg_lancamentos_financeiros_updated_at
  BEFORE UPDATE ON public.lancamentos_financeiros
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_lancamentos_financeiros_congregacao_data
  ON public.lancamentos_financeiros(congregacao_id, data_lancamento DESC);
CREATE INDEX IF NOT EXISTS idx_lancamentos_financeiros_categoria
  ON public.lancamentos_financeiros(categoria, data_lancamento DESC);

DROP POLICY IF EXISTS "lancamentos_financeiros_select_by_permission_and_scope" ON public.lancamentos_financeiros;
CREATE POLICY "lancamentos_financeiros_select_by_permission_and_scope"
  ON public.lancamentos_financeiros FOR SELECT
  TO authenticated
  USING (
    public.has_permission('financeiro.visualizar')
    AND (
      public.is_global_user()
      OR congregacao_id = public.get_current_user_congregacao()
    )
  );

-- ============================================================
-- EVENTOS PIX (auditoria bancária privada)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pix_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contribuicao_pix_id uuid REFERENCES public.contribuicoes_pix(id) ON DELETE SET NULL,
  txid text,
  tipo text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pix_eventos ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_pix_eventos_txid ON public.pix_eventos(txid, created_at DESC);

-- ============================================================
-- CONFIRMAÇÃO ATÔMICA: PIX PAGO + CONTROLE FINANCEIRO
-- ============================================================

CREATE OR REPLACE FUNCTION public.registrar_contribuicao_pix_confirmada(
  p_txid text,
  p_end_to_end_id text,
  p_valor_recebido numeric,
  p_horario timestamptz,
  p_payload jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_contribuicao public.contribuicoes_pix%ROWTYPE;
  v_lancamento_id uuid;
  v_categoria text;
BEGIN
  SELECT * INTO v_contribuicao
  FROM public.contribuicoes_pix
  WHERE txid = p_txid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cobrança Pix não encontrada para o txid informado.';
  END IF;

  IF round(p_valor_recebido, 2) <> round(v_contribuicao.valor_solicitado, 2) THEN
    RAISE EXCEPTION 'O valor recebido não corresponde ao valor da cobrança.';
  END IF;

  IF v_contribuicao.status = 'pago' THEN
    IF v_contribuicao.end_to_end_id IS DISTINCT FROM p_end_to_end_id THEN
      RAISE EXCEPTION 'Cobrança já confirmada com outro EndToEndId.';
    END IF;

    SELECT id INTO v_lancamento_id
    FROM public.lancamentos_financeiros
    WHERE contribuicao_pix_id = v_contribuicao.id;

    RETURN v_lancamento_id;
  END IF;

  UPDATE public.contribuicoes_pix
  SET
    status = 'pago',
    valor_recebido = round(p_valor_recebido, 2),
    pago_em = p_horario,
    end_to_end_id = p_end_to_end_id,
    erro_codigo = NULL,
    erro_mensagem = NULL
  WHERE id = v_contribuicao.id;

  v_categoria := CASE v_contribuicao.tipo
    WHEN 'dizimo' THEN 'Dízimo'
    WHEN 'oferta' THEN 'Oferta'
    ELSE 'Contribuição'
  END;

  INSERT INTO public.lancamentos_financeiros (
    congregacao_id,
    tipo,
    categoria,
    descricao,
    valor,
    data_lancamento,
    status,
    origem,
    contribuicao_pix_id,
    pessoa_id,
    pessoa_nome,
    referencia_externa
  )
  VALUES (
    v_contribuicao.congregacao_id,
    'entrada',
    v_categoria,
    v_categoria || ' recebido(a) via Portal do Membro',
    round(p_valor_recebido, 2),
    (p_horario AT TIME ZONE 'America/Sao_Paulo')::date,
    'confirmado',
    'pix_portal_membro',
    v_contribuicao.id,
    v_contribuicao.pessoa_id,
    v_contribuicao.pessoa_nome,
    p_end_to_end_id
  )
  ON CONFLICT (contribuicao_pix_id) DO NOTHING
  RETURNING id INTO v_lancamento_id;

  IF v_lancamento_id IS NULL THEN
    SELECT id INTO v_lancamento_id
    FROM public.lancamentos_financeiros
    WHERE contribuicao_pix_id = v_contribuicao.id;
  END IF;

  INSERT INTO public.pix_eventos (contribuicao_pix_id, txid, tipo, payload)
  VALUES (v_contribuicao.id, p_txid, 'pagamento_confirmado', p_payload);

  RETURN v_lancamento_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.registrar_contribuicao_pix_confirmada(text, text, numeric, timestamptz, jsonb) FROM public;
REVOKE EXECUTE ON FUNCTION public.registrar_contribuicao_pix_confirmada(text, text, numeric, timestamptz, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.registrar_contribuicao_pix_confirmada(text, text, numeric, timestamptz, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_contribuicao_pix_confirmada(text, text, numeric, timestamptz, jsonb) TO service_role;

-- ============================================================
-- GRANTS
-- ============================================================

REVOKE ALL ON TABLE public.portal_membros FROM anon;
REVOKE ALL ON TABLE public.contribuicoes_pix FROM anon;
REVOKE ALL ON TABLE public.lancamentos_financeiros FROM anon;
REVOKE ALL ON TABLE public.pix_eventos FROM anon, authenticated;

GRANT SELECT, UPDATE ON TABLE public.portal_membros TO authenticated;
GRANT SELECT ON TABLE public.contribuicoes_pix TO authenticated;
GRANT SELECT ON TABLE public.lancamentos_financeiros TO authenticated;

GRANT ALL ON TABLE public.portal_membros TO service_role;
GRANT ALL ON TABLE public.contribuicoes_pix TO service_role;
GRANT ALL ON TABLE public.lancamentos_financeiros TO service_role;
GRANT ALL ON TABLE public.pix_eventos TO service_role;

-- O catálogo já possui as permissões básicas do módulo financeiro. Este
-- INSERT apenas garante compatibilidade caso a migration core seja antiga.
INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('financeiro.visualizar', 'Visualizar financeiro', 'Permite visualizar dados financeiros', 'financeiro'),
  ('financeiro.criar', 'Criar lançamentos financeiros', 'Permite criar lançamentos financeiros', 'financeiro'),
  ('financeiro.editar', 'Editar lançamentos financeiros', 'Permite editar lançamentos financeiros', 'financeiro'),
  ('financeiro.excluir', 'Excluir lançamentos financeiros', 'Permite excluir lançamentos financeiros', 'financeiro')
ON CONFLICT (codigo) DO NOTHING;
