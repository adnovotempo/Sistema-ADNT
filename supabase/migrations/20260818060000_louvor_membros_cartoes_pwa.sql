/*
# Louvor, cadastro ampliado, cartões de membro e notificações PWA

Migration incremental. Não recria estruturas anteriores e mantém o modelo de
permissões e escopo por congregação já utilizado no projeto.
*/

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('louvor.visualizar', 'Visualizar Louvor', 'Permite consultar repertório, ensaios e escalas', 'louvor'),
  ('louvor.gerenciar', 'Gerenciar Louvor', 'Permite administrar repertório, ensaios e escalas', 'louvor'),
  ('pre_cadastros.visualizar', 'Visualizar pré-cadastros', 'Permite consultar cadastros enviados pelo formulário público', 'pessoas'),
  ('pre_cadastros.aprovar', 'Aprovar pré-cadastros', 'Permite aprovar ou rejeitar pré-cadastros de membros', 'pessoas'),
  ('cartoes.visualizar', 'Visualizar cartões de membro', 'Permite consultar cartões e vencimentos', 'cartoes'),
  ('cartoes.gerenciar', 'Gerenciar cartões de membro', 'Permite emitir, renovar e cancelar cartões', 'cartoes')
ON CONFLICT (codigo) DO NOTHING;

-- Concessões iniciais coerentes com as funções já cadastradas. O líder só
-- recebe a gestão do Louvor quando estiver vinculado a um grupo de louvor.
INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT u.id, p.id, true
FROM public.usuarios_sistema u
JOIN public.permissoes p ON p.codigo IN (
  'pre_cadastros.visualizar', 'pre_cadastros.aprovar',
  'cartoes.visualizar', 'cartoes.gerenciar'
)
WHERE u.ativo = true AND u.role IN ('secretaria_geral', 'secretaria_congregacao')
ON CONFLICT (usuario_id, permissao_id) DO UPDATE SET permitido = EXCLUDED.permitido;

INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT u.id, p.id, true
FROM public.usuarios_sistema u
JOIN public.grupos g ON g.id = u.grupo_id AND g.ativo = true AND lower(g.nome) LIKE '%louvor%'
JOIN public.permissoes p ON p.codigo IN ('louvor.visualizar', 'louvor.gerenciar')
WHERE u.ativo = true AND u.role = 'lider'
ON CONFLICT (usuario_id, permissao_id) DO UPDATE SET permitido = EXCLUDED.permitido;

ALTER TABLE public.pessoas
  ADD COLUMN IF NOT EXISTS batizado_aguas boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS dons_musicais text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cargos_eclesiasticos text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cargos_administrativos text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_pessoas_dons_musicais ON public.pessoas USING gin(dons_musicais);

-- ============================================================
-- LOUVOR
-- ============================================================

CREATE TABLE IF NOT EXISTS public.louvor_repertorio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  titulo text NOT NULL,
  artista text,
  tom text,
  letra text,
  cifra text,
  video_url text,
  observacoes text,
  ativo boolean NOT NULL DEFAULT true,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (video_url IS NULL OR video_url ~* '^https?://')
);

CREATE TABLE IF NOT EXISTS public.louvor_ensaios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  titulo text NOT NULL DEFAULT 'Ensaio do Louvor',
  inicio timestamptz NOT NULL,
  fim timestamptz,
  local text,
  observacoes text,
  status text NOT NULL DEFAULT 'agendado',
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (fim IS NULL OR fim > inicio),
  CHECK (status IN ('agendado', 'realizado', 'cancelado'))
);

CREATE TABLE IF NOT EXISTS public.louvor_escalas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ensaio_id uuid NOT NULL REFERENCES public.louvor_ensaios(id) ON DELETE CASCADE,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  funcao text NOT NULL,
  observacoes text,
  confirmado boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ensaio_id, pessoa_id, funcao),
  CHECK (trim(funcao) <> '')
);

CREATE INDEX IF NOT EXISTS idx_louvor_repertorio_congregacao ON public.louvor_repertorio(congregacao_id, ativo, titulo);
CREATE INDEX IF NOT EXISTS idx_louvor_ensaios_congregacao_inicio ON public.louvor_ensaios(congregacao_id, inicio DESC);
CREATE INDEX IF NOT EXISTS idx_louvor_escalas_ensaio ON public.louvor_escalas(ensaio_id);

DROP TRIGGER IF EXISTS trg_louvor_repertorio_updated_at ON public.louvor_repertorio;
CREATE TRIGGER trg_louvor_repertorio_updated_at BEFORE UPDATE ON public.louvor_repertorio FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_louvor_ensaios_updated_at ON public.louvor_ensaios;
CREATE TRIGGER trg_louvor_ensaios_updated_at BEFORE UPDATE ON public.louvor_ensaios FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_louvor_escalas_updated_at ON public.louvor_escalas;
CREATE TRIGGER trg_louvor_escalas_updated_at BEFORE UPDATE ON public.louvor_escalas FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.louvor_repertorio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.louvor_ensaios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.louvor_escalas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.louvor_repertorio, public.louvor_ensaios, public.louvor_escalas FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.louvor_repertorio, public.louvor_ensaios, public.louvor_escalas TO authenticated;

DROP POLICY IF EXISTS "louvor_repertorio_select" ON public.louvor_repertorio;
CREATE POLICY "louvor_repertorio_select" ON public.louvor_repertorio FOR SELECT TO authenticated
  USING (public.has_permission('louvor.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));
DROP POLICY IF EXISTS "louvor_repertorio_manage" ON public.louvor_repertorio;
CREATE POLICY "louvor_repertorio_manage" ON public.louvor_repertorio FOR ALL TO authenticated
  USING (public.has_permission('louvor.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('louvor.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

DROP POLICY IF EXISTS "louvor_ensaios_select" ON public.louvor_ensaios;
CREATE POLICY "louvor_ensaios_select" ON public.louvor_ensaios FOR SELECT TO authenticated
  USING (public.has_permission('louvor.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));
DROP POLICY IF EXISTS "louvor_ensaios_manage" ON public.louvor_ensaios;
CREATE POLICY "louvor_ensaios_manage" ON public.louvor_ensaios FOR ALL TO authenticated
  USING (public.has_permission('louvor.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('louvor.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

DROP POLICY IF EXISTS "louvor_escalas_select" ON public.louvor_escalas;
CREATE POLICY "louvor_escalas_select" ON public.louvor_escalas FOR SELECT TO authenticated
  USING (public.has_permission('louvor.visualizar') AND EXISTS (
    SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
  ));
DROP POLICY IF EXISTS "louvor_escalas_manage" ON public.louvor_escalas;
CREATE POLICY "louvor_escalas_manage" ON public.louvor_escalas FOR ALL TO authenticated
  USING (public.has_permission('louvor.gerenciar') AND EXISTS (
    SELECT 1 FROM public.louvor_ensaios e WHERE e.id = ensaio_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
  ))
  WITH CHECK (public.has_permission('louvor.gerenciar') AND EXISTS (
    SELECT 1 FROM public.louvor_ensaios e JOIN public.pessoas p ON p.id = pessoa_id
    WHERE e.id = ensaio_id AND p.congregacao_id = e.congregacao_id
      AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())
  ));

-- ============================================================
-- PRÉ-CADASTRO PÚBLICO COM APROVAÇÃO DA SECRETARIA
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pre_cadastros_membros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocolo uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  nome_completo text NOT NULL,
  nome_preferencial text,
  data_nascimento date,
  sexo text,
  cpf text,
  rg text,
  telefone text,
  whatsapp text,
  email text,
  cep text,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  estado text,
  batizado_aguas boolean NOT NULL DEFAULT false,
  data_batismo date,
  dons_musicais text[] NOT NULL DEFAULT '{}',
  cargos_eclesiasticos text[] NOT NULL DEFAULT '{}',
  cargos_administrativos text[] NOT NULL DEFAULT '{}',
  observacoes text,
  status text NOT NULL DEFAULT 'pendente',
  pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  avaliado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL,
  avaliado_em timestamptz,
  motivo_rejeicao text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(nome_completo) <> ''),
  CHECK (status IN ('pendente', 'aprovado', 'rejeitado')),
  CHECK (email IS NULL OR email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);

CREATE INDEX IF NOT EXISTS idx_pre_cadastros_congregacao_status ON public.pre_cadastros_membros(congregacao_id, status, created_at DESC);
DROP TRIGGER IF EXISTS trg_pre_cadastros_updated_at ON public.pre_cadastros_membros;
CREATE TRIGGER trg_pre_cadastros_updated_at BEFORE UPDATE ON public.pre_cadastros_membros FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.pre_cadastros_membros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pre_cadastros_membros FROM anon;
GRANT SELECT ON public.pre_cadastros_membros TO authenticated;

DROP POLICY IF EXISTS "pre_cadastros_select_secretaria" ON public.pre_cadastros_membros;
CREATE POLICY "pre_cadastros_select_secretaria" ON public.pre_cadastros_membros FOR SELECT TO authenticated
  USING (
    public.has_permission('pre_cadastros.visualizar')
    AND public.get_current_user_role() IN ('secretaria_geral', 'secretaria_congregacao')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

CREATE OR REPLACE FUNCTION public.enviar_pre_cadastro_membro(p_dados jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_congregacao uuid;
  v_nome text;
  v_email text;
  v_cpf text;
BEGIN
  v_congregacao := NULLIF(p_dados->>'congregacao_id', '')::uuid;
  v_nome := trim(COALESCE(p_dados->>'nome_completo', ''));
  v_email := NULLIF(lower(trim(COALESCE(p_dados->>'email', ''))), '');
  v_cpf := NULLIF(regexp_replace(COALESCE(p_dados->>'cpf', ''), '[^0-9]', '', 'g'), '');

  IF length(v_nome) < 3 THEN RAISE EXCEPTION 'Informe o nome completo.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.congregacoes WHERE id = v_congregacao AND ativo = true) THEN
    RAISE EXCEPTION 'Selecione uma congregação válida.';
  END IF;
  IF v_email IS NOT NULL AND v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Informe um e-mail válido.';
  END IF;
  IF v_cpf IS NOT NULL AND length(v_cpf) <> 11 THEN RAISE EXCEPTION 'Informe um CPF válido.'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.pre_cadastros_membros
    WHERE status = 'pendente' AND created_at > now() - interval '24 hours'
      AND ((v_email IS NOT NULL AND lower(email) = v_email) OR (v_cpf IS NOT NULL AND regexp_replace(COALESCE(cpf, ''), '[^0-9]', '', 'g') = v_cpf))
  ) THEN RAISE EXCEPTION 'Já existe um cadastro recente aguardando análise.'; END IF;

  INSERT INTO public.pre_cadastros_membros (
    congregacao_id, nome_completo, nome_preferencial, data_nascimento, sexo,
    cpf, rg, telefone, whatsapp, email, cep, endereco, numero, complemento,
    bairro, cidade, estado, batizado_aguas, data_batismo, dons_musicais,
    cargos_eclesiasticos, cargos_administrativos, observacoes
  ) VALUES (
    v_congregacao, v_nome, NULLIF(trim(COALESCE(p_dados->>'nome_preferencial', '')), ''),
    NULLIF(p_dados->>'data_nascimento', '')::date, NULLIF(p_dados->>'sexo', ''),
    NULLIF(p_dados->>'cpf', ''), NULLIF(p_dados->>'rg', ''), NULLIF(p_dados->>'telefone', ''),
    NULLIF(p_dados->>'whatsapp', ''), v_email, NULLIF(p_dados->>'cep', ''),
    NULLIF(p_dados->>'endereco', ''), NULLIF(p_dados->>'numero', ''), NULLIF(p_dados->>'complemento', ''),
    NULLIF(p_dados->>'bairro', ''), NULLIF(p_dados->>'cidade', ''), upper(NULLIF(p_dados->>'estado', '')),
    COALESCE((p_dados->>'batizado_aguas')::boolean, false), NULLIF(p_dados->>'data_batismo', '')::date,
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_dados->'dons_musicais', '[]'::jsonb))), '{}'),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_dados->'cargos_eclesiasticos', '[]'::jsonb))), '{}'),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_dados->'cargos_administrativos', '[]'::jsonb))), '{}'),
    NULLIF(trim(COALESCE(p_dados->>'observacoes', '')), '')
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enviar_pre_cadastro_membro(jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.enviar_pre_cadastro_membro(jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.avaliar_pre_cadastro_membro(p_id uuid, p_acao text, p_observacao text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item public.pre_cadastros_membros%ROWTYPE;
  v_pessoa_id uuid;
BEGIN
  IF public.get_current_user_role() NOT IN ('secretaria_geral', 'secretaria_congregacao')
     OR NOT public.has_permission('pre_cadastros.aprovar') THEN
    RAISE EXCEPTION 'Apenas a secretaria autorizada pode avaliar este cadastro.';
  END IF;

  SELECT * INTO v_item FROM public.pre_cadastros_membros WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_item.status <> 'pendente' THEN RAISE EXCEPTION 'Cadastro pendente não encontrado.'; END IF;
  IF NOT public.is_global_user() AND v_item.congregacao_id <> public.get_current_user_congregacao() THEN
    RAISE EXCEPTION 'Cadastro fora do escopo permitido.';
  END IF;

  IF p_acao = 'rejeitar' THEN
    UPDATE public.pre_cadastros_membros SET status = 'rejeitado', motivo_rejeicao = NULLIF(trim(COALESCE(p_observacao, '')), ''), avaliado_por = auth.uid(), avaliado_em = now() WHERE id = p_id;
    RETURN NULL;
  ELSIF p_acao <> 'aprovar' THEN RAISE EXCEPTION 'Ação inválida.'; END IF;

  INSERT INTO public.pessoas (
    congregacao_id, nome_completo, nome_preferencial, data_nascimento, sexo,
    cpf, rg, telefone, whatsapp, email, cep, endereco, numero, complemento,
    bairro, cidade, estado, batizado_aguas, data_batismo, dons_musicais,
    cargos_eclesiasticos, cargos_administrativos, observacoes, status
  ) VALUES (
    v_item.congregacao_id, v_item.nome_completo, v_item.nome_preferencial, v_item.data_nascimento, v_item.sexo,
    v_item.cpf, v_item.rg, v_item.telefone, v_item.whatsapp, v_item.email, v_item.cep, v_item.endereco,
    v_item.numero, v_item.complemento, v_item.bairro, v_item.cidade, v_item.estado, v_item.batizado_aguas,
    v_item.data_batismo, v_item.dons_musicais, v_item.cargos_eclesiasticos, v_item.cargos_administrativos,
    v_item.observacoes, 'ativo'
  ) RETURNING id INTO v_pessoa_id;

  UPDATE public.pre_cadastros_membros SET status = 'aprovado', pessoa_id = v_pessoa_id, avaliado_por = auth.uid(), avaliado_em = now() WHERE id = p_id;
  RETURN v_pessoa_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.avaliar_pre_cadastro_membro(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.avaliar_pre_cadastro_membro(uuid, text, text) TO authenticated;

-- ============================================================
-- CARTÕES E NOTIFICAÇÕES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.cartoes_membro (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  emitido_em date NOT NULL DEFAULT current_date,
  valido_ate date NOT NULL,
  status text NOT NULL DEFAULT 'emitido',
  emitido_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (valido_ate > emitido_em),
  CHECK (status IN ('emitido', 'vencido', 'cancelado'))
);

CREATE INDEX IF NOT EXISTS idx_cartoes_pessoa_validade ON public.cartoes_membro(pessoa_id, valido_ate DESC);
CREATE INDEX IF NOT EXISTS idx_cartoes_congregacao_validade ON public.cartoes_membro(congregacao_id, status, valido_ate);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_cartao_emitido_pessoa ON public.cartoes_membro(pessoa_id) WHERE status = 'emitido';
DROP TRIGGER IF EXISTS trg_cartoes_updated_at ON public.cartoes_membro;
CREATE TRIGGER trg_cartoes_updated_at BEFORE UPDATE ON public.cartoes_membro FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.cartoes_membro ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cartoes_membro FROM anon;
GRANT SELECT ON public.cartoes_membro TO authenticated;

DROP POLICY IF EXISTS "cartoes_select" ON public.cartoes_membro;
CREATE POLICY "cartoes_select" ON public.cartoes_membro FOR SELECT TO authenticated
  USING (
    (public.has_permission('cartoes.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
    OR pessoa_id = public.get_current_member_person_id()
  );

CREATE TABLE IF NOT EXISTS public.notificacoes_usuario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  mensagem text NOT NULL,
  tipo text NOT NULL DEFAULT 'informativo',
  link_url text,
  chave_unica text UNIQUE,
  lida_em timestamptz,
  push_enviado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (tipo IN ('informativo', 'aviso', 'urgente'))
);

CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario_data ON public.notificacoes_usuario(auth_user_id, created_at DESC);
ALTER TABLE public.notificacoes_usuario ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notificacoes_usuario FROM anon;
GRANT SELECT, UPDATE ON public.notificacoes_usuario TO authenticated;
DROP POLICY IF EXISTS "notificacoes_select_own" ON public.notificacoes_usuario;
CREATE POLICY "notificacoes_select_own" ON public.notificacoes_usuario FOR SELECT TO authenticated USING (auth_user_id = auth.uid());
DROP POLICY IF EXISTS "notificacoes_update_own" ON public.notificacoes_usuario;
CREATE POLICY "notificacoes_update_own" ON public.notificacoes_usuario FOR UPDATE TO authenticated USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth_key text NOT NULL,
  user_agent text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at BEFORE UPDATE ON public.push_subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
DROP POLICY IF EXISTS "push_subscriptions_own" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_own" ON public.push_subscriptions FOR ALL TO authenticated USING (auth_user_id = auth.uid()) WITH CHECK (auth_user_id = auth.uid());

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
  IF NOT FOUND OR v_pessoa.status <> 'ativo' THEN RAISE EXCEPTION 'Membro ativo não encontrado.'; END IF;
  IF NOT public.is_global_user() AND v_pessoa.congregacao_id <> public.get_current_user_congregacao() THEN RAISE EXCEPTION 'Membro fora do escopo permitido.'; END IF;
  UPDATE public.cartoes_membro SET status = 'cancelado' WHERE pessoa_id = p_pessoa_id AND status = 'emitido';
  INSERT INTO public.cartoes_membro (pessoa_id, congregacao_id, emitido_em, valido_ate, emitido_por)
  VALUES (p_pessoa_id, v_pessoa.congregacao_id, current_date, current_date + interval '2 years', auth.uid())
  RETURNING * INTO v_cartao;
  RETURN v_cartao;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.emitir_cartao_membro(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.emitir_cartao_membro(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.processar_alertas_cartoes()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count integer := 0;
BEGIN
  UPDATE public.cartoes_membro SET status = 'vencido' WHERE status = 'emitido' AND valido_ate < current_date;

  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.id, 'Cartão de membro próximo do vencimento', p.nome_completo || ' possui cartão com validade até ' || to_char(c.valido_ate, 'DD/MM/YYYY') || '.',
    CASE WHEN c.valido_ate < current_date THEN 'urgente' ELSE 'aviso' END, '/dashboard/cartoes', 'cartao-secretaria-' || c.id::text || '-' || c.valido_ate::text
  FROM public.cartoes_membro c
  JOIN public.pessoas p ON p.id = c.pessoa_id
  JOIN public.usuarios_sistema u ON u.ativo = true AND u.role IN ('secretaria_geral', 'secretaria_congregacao')
    AND (u.role = 'secretaria_geral' OR u.congregacao_id = c.congregacao_id)
  WHERE c.status IN ('emitido', 'vencido') AND c.valido_ate <= current_date + 30
  ON CONFLICT (chave_unica) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id, 'Seu cartão de membro precisa ser renovado',
    'A validade do seu cartão é ' || to_char(c.valido_ate, 'DD/MM/YYYY') || '. Procure a secretaria da igreja para renovar.',
    CASE WHEN c.valido_ate < current_date THEN 'urgente' ELSE 'aviso' END, '/membro', 'cartao-membro-' || c.id::text || '-' || c.valido_ate::text
  FROM public.cartoes_membro c
  JOIN public.portal_membros pm ON pm.pessoa_id = c.pessoa_id AND pm.ativo = true
  WHERE c.status IN ('emitido', 'vencido') AND c.valido_ate <= current_date + 30
  ON CONFLICT (chave_unica) DO NOTHING;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.processar_alertas_cartoes() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.processar_alertas_cartoes() TO authenticated, service_role;
