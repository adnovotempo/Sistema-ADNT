/*
# Cadastro, Famílias, Financeiro, Coral e Perfil do Membro

Migration incremental. Preserva todas as estruturas anteriores e acrescenta
somente os campos, funções e tabelas necessários às melhorias de agosto/2026.
*/

-- ============================================================
-- PESSOAS: ESTADO CIVIL, CÔNJUGE, FAMÍLIA E HABILIDADE
-- ============================================================

ALTER TABLE public.pessoas
  ADD COLUMN IF NOT EXISTS estado_civil text,
  ADD COLUMN IF NOT EXISTS conjuge_convertido boolean,
  ADD COLUMN IF NOT EXISTS conjuge_id uuid,
  ADD COLUMN IF NOT EXISTS instrumento_musical text,
  ADD COLUMN IF NOT EXISTS papel_familia text;

DO $$ BEGIN
  ALTER TABLE public.pessoas
    ADD CONSTRAINT pessoas_conjuge_id_fkey
    FOREIGN KEY (conjuge_id) REFERENCES public.pessoas(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.pessoas
    ADD CONSTRAINT chk_pessoas_estado_civil
    CHECK (estado_civil IS NULL OR estado_civil IN ('casado', 'nao_casado'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.pessoas
    ADD CONSTRAINT chk_pessoas_papel_familia
    CHECK (papel_familia IS NULL OR papel_familia IN ('pai', 'mae', 'filho'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.pessoas
    ADD CONSTRAINT chk_pessoas_conjuge_diferente
    CHECK (conjuge_id IS NULL OR conjuge_id <> id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_pessoas_conjuge ON public.pessoas(conjuge_id) WHERE conjuge_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_pessoas_familia_papel ON public.pessoas(familia_id, papel_familia) WHERE familia_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_familia_pai
  ON public.pessoas(familia_id) WHERE familia_id IS NOT NULL AND papel_familia = 'pai';
CREATE UNIQUE INDEX IF NOT EXISTS uniq_familia_mae
  ON public.pessoas(familia_id) WHERE familia_id IS NOT NULL AND papel_familia = 'mae';

-- Converte os instrumentos do seletor antigo para o novo formato de
-- habilidade principal + instrumento específico, sem perder a informação.
UPDATE public.pessoas
SET instrumento_musical = dons_musicais[1],
    dons_musicais = ARRAY['Instrumento Musical']::text[]
WHERE dons_musicais[1] IN (
  'Violão', 'Guitarra', 'Contrabaixo', 'Teclado', 'Piano', 'Bateria',
  'Percussão', 'Saxofone', 'Trompete', 'Trombone', 'Flauta', 'Violino',
  'Viola', 'Violoncelo'
);

UPDATE public.pessoas
SET dons_musicais = ARRAY[
  CASE dons_musicais[1]
    WHEN 'Canto' THEN 'Canto / Vocal'
    WHEN 'Técnica de som' THEN 'Sonoplastia / Operação de Áudio'
    ELSE dons_musicais[1]
  END
]::text[]
WHERE cardinality(dons_musicais) > 0
  AND dons_musicais[1] <> 'Instrumento Musical';

CREATE OR REPLACE FUNCTION public.normalizar_vinculos_pessoa()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.familia_id IS NULL THEN NEW.papel_familia := NULL; END IF;
  IF NEW.estado_civil IS DISTINCT FROM 'casado' THEN
    NEW.conjuge_id := NULL;
    NEW.conjuge_convertido := NULL;
  END IF;
  IF NEW.conjuge_id IS NOT NULL THEN
    NEW.estado_civil := 'casado';
  END IF;
  IF NOT (COALESCE(NEW.dons_musicais, '{}') @> ARRAY['Instrumento Musical']::text[]) THEN
    NEW.instrumento_musical := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalizar_vinculos_pessoa ON public.pessoas;
CREATE TRIGGER trg_normalizar_vinculos_pessoa
  BEFORE INSERT OR UPDATE ON public.pessoas
  FOR EACH ROW EXECUTE FUNCTION public.normalizar_vinculos_pessoa();

REVOKE ALL ON FUNCTION public.normalizar_vinculos_pessoa() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.salvar_vinculo_conjuge(
  p_pessoa_id uuid,
  p_estado_civil text,
  p_conjuge_convertido boolean,
  p_conjuge_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_conjuge public.pessoas%ROWTYPE;
  v_conjuge_anterior uuid;
  v_vinculo_anterior_do_conjuge uuid;
BEGIN
  IF NOT (public.has_permission('pessoas.editar') OR public.has_permission('pessoas.criar')) THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = p_pessoa_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pessoa não encontrada.' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_global_user() AND v_pessoa.congregacao_id <> public.get_current_user_congregacao() THEN
    RAISE EXCEPTION 'Pessoa fora do escopo permitido.' USING ERRCODE = '42501';
  END IF;
  IF p_estado_civil IS NOT NULL AND p_estado_civil NOT IN ('casado', 'nao_casado') THEN
    RAISE EXCEPTION 'Estado civil inválido.';
  END IF;
  IF p_conjuge_id = p_pessoa_id THEN RAISE EXCEPTION 'A pessoa não pode ser o próprio cônjuge.'; END IF;

  v_conjuge_anterior := v_pessoa.conjuge_id;
  IF p_conjuge_id IS NOT NULL THEN
    SELECT * INTO v_conjuge FROM public.pessoas WHERE id = p_conjuge_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Cônjuge não encontrado.' USING ERRCODE = 'P0002'; END IF;
    IF NOT public.is_global_user() AND v_conjuge.congregacao_id <> public.get_current_user_congregacao() THEN
      RAISE EXCEPTION 'Cônjuge fora do escopo permitido.' USING ERRCODE = '42501';
    END IF;
    v_vinculo_anterior_do_conjuge := v_conjuge.conjuge_id;
  END IF;

  UPDATE public.pessoas
  SET estado_civil = p_estado_civil,
      conjuge_convertido = CASE WHEN p_estado_civil = 'casado' THEN p_conjuge_convertido ELSE NULL END,
      conjuge_id = CASE WHEN p_estado_civil = 'casado' THEN p_conjuge_id ELSE NULL END
  WHERE id = p_pessoa_id;

  IF v_conjuge_anterior IS NOT NULL AND v_conjuge_anterior IS DISTINCT FROM p_conjuge_id THEN
    UPDATE public.pessoas SET conjuge_id = NULL
    WHERE id = v_conjuge_anterior AND conjuge_id = p_pessoa_id;
  END IF;

  IF p_estado_civil = 'casado' AND p_conjuge_id IS NOT NULL THEN
    UPDATE public.pessoas
    SET estado_civil = 'casado', conjuge_convertido = true, conjuge_id = p_pessoa_id
    WHERE id = p_conjuge_id;

    IF v_vinculo_anterior_do_conjuge IS NOT NULL
      AND v_vinculo_anterior_do_conjuge <> p_pessoa_id THEN
      UPDATE public.pessoas SET conjuge_id = NULL
      WHERE id = v_vinculo_anterior_do_conjuge AND conjuge_id = p_conjuge_id;
    END IF;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.salvar_vinculo_conjuge(uuid, text, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_vinculo_conjuge(uuid, text, boolean, uuid) TO authenticated;

-- ============================================================
-- FINANCEIRO: DESCRIÇÃO OPCIONAL
-- ============================================================

ALTER TABLE public.lancamentos_financeiros ALTER COLUMN descricao DROP NOT NULL;

-- ============================================================
-- PRÉ-CADASTRO: MESMAS REGRAS DE ESTADO CIVIL E SELEÇÕES ÚNICAS
-- ============================================================

ALTER TABLE public.pre_cadastros_membros
  ADD COLUMN IF NOT EXISTS estado_civil text,
  ADD COLUMN IF NOT EXISTS conjuge_convertido boolean,
  ADD COLUMN IF NOT EXISTS instrumento_musical text;

DO $$ BEGIN
  ALTER TABLE public.pre_cadastros_membros
    ADD CONSTRAINT chk_pre_cadastros_estado_civil
    CHECK (estado_civil IS NULL OR estado_civil IN ('casado', 'nao_casado'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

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
  v_estado_civil text;
  v_dom text;
  v_instrumento text;
  v_cargo_eclesiastico text;
BEGIN
  v_congregacao := NULLIF(p_dados->>'congregacao_id', '')::uuid;
  v_nome := trim(COALESCE(p_dados->>'nome_completo', ''));
  v_email := NULLIF(lower(trim(COALESCE(p_dados->>'email', ''))), '');
  v_cpf := NULLIF(regexp_replace(COALESCE(p_dados->>'cpf', ''), '[^0-9]', '', 'g'), '');
  v_estado_civil := NULLIF(p_dados->>'estado_civil', '');
  v_dom := NULLIF(trim(COALESCE(p_dados->'dons_musicais'->>0, '')), '');
  v_instrumento := NULLIF(trim(COALESCE(p_dados->>'instrumento_musical', '')), '');
  v_cargo_eclesiastico := NULLIF(trim(COALESCE(p_dados->'cargos_eclesiasticos'->>0, '')), '');

  IF length(v_nome) < 3 THEN RAISE EXCEPTION 'Informe o nome completo.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.congregacoes WHERE id = v_congregacao AND ativo = true) THEN
    RAISE EXCEPTION 'Selecione uma congregação válida.';
  END IF;
  IF v_email IS NOT NULL AND v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Informe um e-mail válido.';
  END IF;
  IF v_cpf IS NOT NULL AND length(v_cpf) <> 11 THEN RAISE EXCEPTION 'Informe um CPF válido.'; END IF;
  IF v_estado_civil IS NOT NULL AND v_estado_civil NOT IN ('casado', 'nao_casado') THEN
    RAISE EXCEPTION 'Estado civil inválido.';
  END IF;
  IF v_estado_civil = 'casado' AND NULLIF(p_dados->>'conjuge_convertido', '') IS NULL THEN
    RAISE EXCEPTION 'Informe se o cônjuge é convertido.';
  END IF;
  IF v_dom = 'Instrumento Musical' AND v_instrumento IS NULL THEN
    RAISE EXCEPTION 'Selecione o instrumento musical.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.pre_cadastros_membros
    WHERE status = 'pendente' AND created_at > now() - interval '24 hours'
      AND ((v_email IS NOT NULL AND lower(email) = v_email) OR (v_cpf IS NOT NULL AND regexp_replace(COALESCE(cpf, ''), '[^0-9]', '', 'g') = v_cpf))
  ) THEN RAISE EXCEPTION 'Já existe um cadastro recente aguardando análise.'; END IF;

  INSERT INTO public.pre_cadastros_membros (
    congregacao_id, nome_completo, nome_preferencial, data_nascimento, sexo,
    estado_civil, conjuge_convertido, cpf, rg, telefone, whatsapp, email, cep,
    endereco, numero, complemento, bairro, cidade, estado, batizado_aguas,
    data_batismo, dons_musicais, instrumento_musical, cargos_eclesiasticos,
    cargos_administrativos, observacoes
  ) VALUES (
    v_congregacao, v_nome, NULLIF(trim(COALESCE(p_dados->>'nome_preferencial', '')), ''),
    NULLIF(p_dados->>'data_nascimento', '')::date, NULLIF(p_dados->>'sexo', ''),
    v_estado_civil,
    CASE WHEN v_estado_civil = 'casado' THEN NULLIF(p_dados->>'conjuge_convertido', '')::boolean ELSE NULL END,
    NULLIF(p_dados->>'cpf', ''), NULLIF(p_dados->>'rg', ''), NULLIF(p_dados->>'telefone', ''),
    NULLIF(p_dados->>'whatsapp', ''), v_email, NULLIF(p_dados->>'cep', ''),
    NULLIF(p_dados->>'endereco', ''), NULLIF(p_dados->>'numero', ''), NULLIF(p_dados->>'complemento', ''),
    NULLIF(p_dados->>'bairro', ''), NULLIF(p_dados->>'cidade', ''), upper(NULLIF(p_dados->>'estado', '')),
    COALESCE((p_dados->>'batizado_aguas')::boolean, false), NULLIF(p_dados->>'data_batismo', '')::date,
    CASE WHEN v_dom IS NULL THEN '{}'::text[] ELSE ARRAY[v_dom]::text[] END,
    CASE WHEN v_dom = 'Instrumento Musical' THEN v_instrumento ELSE NULL END,
    CASE WHEN v_cargo_eclesiastico IS NULL THEN '{}'::text[] ELSE ARRAY[v_cargo_eclesiastico]::text[] END,
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_dados->'cargos_administrativos', '[]'::jsonb))), '{}'),
    NULLIF(trim(COALESCE(p_dados->>'observacoes', '')), '')
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enviar_pre_cadastro_membro(jsonb) FROM PUBLIC;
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
    estado_civil, conjuge_convertido, cpf, rg, telefone, whatsapp, email, cep,
    endereco, numero, complemento, bairro, cidade, estado, batizado_aguas,
    data_batismo, dons_musicais, instrumento_musical, cargos_eclesiasticos,
    cargos_administrativos, observacoes, status
  ) VALUES (
    v_item.congregacao_id, v_item.nome_completo, v_item.nome_preferencial,
    v_item.data_nascimento, v_item.sexo, v_item.estado_civil, v_item.conjuge_convertido,
    v_item.cpf, v_item.rg, v_item.telefone, v_item.whatsapp, v_item.email, v_item.cep,
    v_item.endereco, v_item.numero, v_item.complemento, v_item.bairro, v_item.cidade,
    v_item.estado, v_item.batizado_aguas, v_item.data_batismo, v_item.dons_musicais,
    v_item.instrumento_musical, v_item.cargos_eclesiasticos,
    v_item.cargos_administrativos, v_item.observacoes, 'ativo'
  ) RETURNING id INTO v_pessoa_id;

  UPDATE public.pre_cadastros_membros SET status = 'aprovado', pessoa_id = v_pessoa_id, avaliado_por = auth.uid(), avaliado_em = now() WHERE id = p_id;
  RETURN v_pessoa_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.avaliar_pre_cadastro_membro(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avaliar_pre_cadastro_membro(uuid, text, text) TO authenticated;

-- ============================================================
-- PERFIL DO MEMBRO: SOMENTE FOTO E NOME PREFERENCIAL
-- ============================================================

CREATE OR REPLACE FUNCTION public.atualizar_perfil_proprio_membro(
  p_nome_preferencial text,
  p_foto_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa_id uuid;
  v_foto_atual text;
  v_nova_foto text;
BEGIN
  v_pessoa_id := public.get_current_member_person_id();
  IF v_pessoa_id IS NULL THEN
    RAISE EXCEPTION 'Acesso de membro não encontrado.' USING ERRCODE = '42501';
  END IF;

  IF length(trim(COALESCE(p_nome_preferencial, ''))) > 80 THEN
    RAISE EXCEPTION 'O apelido deve ter no máximo 80 caracteres.';
  END IF;

  SELECT foto_url INTO v_foto_atual FROM public.pessoas WHERE id = v_pessoa_id FOR UPDATE;
  v_nova_foto := NULLIF(trim(COALESCE(p_foto_url, '')), '');

  IF v_nova_foto IS DISTINCT FROM v_foto_atual
    AND v_nova_foto IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'pessoas-fotos'
        AND o.name = v_nova_foto
        AND (storage.foldername(o.name))[2] = 'membros'
        AND (storage.foldername(o.name))[3] = v_pessoa_id::text
    ) THEN
    RAISE EXCEPTION 'A foto informada não pertence ao perfil atual.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.pessoas
  SET nome_preferencial = NULLIF(trim(COALESCE(p_nome_preferencial, '')), ''),
      foto_url = v_nova_foto
  WHERE id = v_pessoa_id;
END;
$$;

REVOKE ALL ON FUNCTION public.atualizar_perfil_proprio_membro(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.atualizar_perfil_proprio_membro(text, text) TO authenticated;

DROP POLICY IF EXISTS "pessoas_fotos_select_own_member" ON storage.objects;
CREATE POLICY "pessoas_fotos_select_own_member"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'pessoas-fotos'
    AND EXISTS (
      SELECT 1 FROM public.pessoas p
      WHERE p.id = public.get_current_member_person_id()
        AND p.foto_url = name
    )
  );

DROP POLICY IF EXISTS "pessoas_fotos_insert_own_member" ON storage.objects;
CREATE POLICY "pessoas_fotos_insert_own_member"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'pessoas-fotos'
    AND (storage.foldername(name))[2] = 'membros'
    AND EXISTS (
      SELECT 1 FROM public.pessoas p
      WHERE p.id = public.get_current_member_person_id()
        AND (storage.foldername(name))[1] = p.congregacao_id::text
        AND (storage.foldername(name))[3] = p.id::text
    )
  );

DROP POLICY IF EXISTS "pessoas_fotos_delete_own_member" ON storage.objects;
CREATE POLICY "pessoas_fotos_delete_own_member"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'pessoas-fotos'
    AND (storage.foldername(name))[2] = 'membros'
    AND EXISTS (
      SELECT 1 FROM public.pessoas p
      WHERE p.id = public.get_current_member_person_id()
        AND (storage.foldername(name))[1] = p.congregacao_id::text
        AND (storage.foldername(name))[3] = p.id::text
    )
  );

-- ============================================================
-- CORAL: PERMISSÕES E ESTRUTURA INDEPENDENTE
-- ============================================================

INSERT INTO public.permissoes (codigo, nome, descricao, modulo)
VALUES
  ('coral.visualizar', 'Visualizar Coral', 'Permite visualizar integrantes, hinos, partituras, ensaios e escalas do Coral', 'coral'),
  ('coral.gerenciar', 'Gerenciar Coral', 'Permite definir maestro, equipe, repertório, ensaios, escalas e comunicados do Coral', 'coral')
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.coral_configuracoes (
  congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id) ON DELETE CASCADE,
  maestro_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coral_integrantes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  funcao text NOT NULL DEFAULT 'Coralista',
  naipe text,
  instrumento text,
  observacoes text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, pessoa_id),
  CHECK (trim(funcao) <> '')
);

CREATE TABLE IF NOT EXISTS public.coral_hinos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  titulo text NOT NULL,
  autor text,
  tom text,
  letra text,
  partitura_url text,
  audio_url text,
  video_url text,
  observacoes text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (partitura_url IS NULL OR partitura_url ~* '^https?://'),
  CHECK (audio_url IS NULL OR audio_url ~* '^https?://'),
  CHECK (video_url IS NULL OR video_url ~* '^https?://')
);

CREATE TABLE IF NOT EXISTS public.coral_ensaios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  titulo text NOT NULL DEFAULT 'Ensaio do Coral',
  inicio timestamptz NOT NULL,
  fim timestamptz,
  local text,
  observacoes text,
  status text NOT NULL DEFAULT 'agendado',
  comunicado_enviado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (trim(titulo) <> ''),
  CHECK (status IN ('agendado', 'realizado', 'cancelado')),
  CHECK (fim IS NULL OR fim > inicio)
);

CREATE TABLE IF NOT EXISTS public.coral_ensaio_hinos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ensaio_id uuid NOT NULL REFERENCES public.coral_ensaios(id) ON DELETE CASCADE,
  hino_id uuid NOT NULL REFERENCES public.coral_hinos(id) ON DELETE CASCADE,
  ordem integer NOT NULL DEFAULT 0 CHECK (ordem >= 0),
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ensaio_id, hino_id)
);

CREATE TABLE IF NOT EXISTS public.coral_escalas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ensaio_id uuid NOT NULL REFERENCES public.coral_ensaios(id) ON DELETE CASCADE,
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  funcao text NOT NULL,
  instrumento text,
  observacoes text,
  confirmado boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ensaio_id, pessoa_id, funcao),
  CHECK (trim(funcao) <> '')
);

CREATE INDEX IF NOT EXISTS idx_coral_integrantes_congregacao ON public.coral_integrantes(congregacao_id, ativo, pessoa_id);
CREATE INDEX IF NOT EXISTS idx_coral_hinos_congregacao ON public.coral_hinos(congregacao_id, ativo, titulo);
CREATE INDEX IF NOT EXISTS idx_coral_ensaios_congregacao ON public.coral_ensaios(congregacao_id, inicio DESC);
CREATE INDEX IF NOT EXISTS idx_coral_ensaio_hinos_ensaio ON public.coral_ensaio_hinos(ensaio_id, ordem);
CREATE INDEX IF NOT EXISTS idx_coral_escalas_ensaio ON public.coral_escalas(ensaio_id, pessoa_id);

DROP TRIGGER IF EXISTS trg_coral_configuracoes_updated_at ON public.coral_configuracoes;
CREATE TRIGGER trg_coral_configuracoes_updated_at BEFORE UPDATE ON public.coral_configuracoes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_coral_integrantes_updated_at ON public.coral_integrantes;
CREATE TRIGGER trg_coral_integrantes_updated_at BEFORE UPDATE ON public.coral_integrantes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_coral_hinos_updated_at ON public.coral_hinos;
CREATE TRIGGER trg_coral_hinos_updated_at BEFORE UPDATE ON public.coral_hinos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_coral_ensaios_updated_at ON public.coral_ensaios;
CREATE TRIGGER trg_coral_ensaios_updated_at BEFORE UPDATE ON public.coral_ensaios FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.coral_configuracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coral_integrantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coral_hinos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coral_ensaios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coral_ensaio_hinos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coral_escalas ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.coral_configuracoes, public.coral_integrantes, public.coral_hinos,
  public.coral_ensaios, public.coral_ensaio_hinos, public.coral_escalas FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coral_configuracoes, public.coral_integrantes,
  public.coral_hinos, public.coral_ensaios, public.coral_ensaio_hinos, public.coral_escalas TO authenticated;

CREATE OR REPLACE FUNCTION public.is_current_member_in_coral(p_congregacao_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.coral_integrantes ci
    WHERE ci.pessoa_id = public.get_current_member_person_id()
      AND ci.congregacao_id = p_congregacao_id
      AND ci.ativo = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_member_in_coral(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_member_in_coral(uuid) TO authenticated;

DROP POLICY IF EXISTS "coral_configuracoes_select" ON public.coral_configuracoes;
CREATE POLICY "coral_configuracoes_select" ON public.coral_configuracoes FOR SELECT TO authenticated
  USING (
    (public.has_permission('coral.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
    OR public.is_current_member_in_coral(congregacao_id)
  );
DROP POLICY IF EXISTS "coral_configuracoes_manage" ON public.coral_configuracoes;
CREATE POLICY "coral_configuracoes_manage" ON public.coral_configuracoes FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

DROP POLICY IF EXISTS "coral_integrantes_select" ON public.coral_integrantes;
CREATE POLICY "coral_integrantes_select" ON public.coral_integrantes FOR SELECT TO authenticated
  USING (pessoa_id = public.get_current_member_person_id() OR (public.has_permission('coral.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())));
DROP POLICY IF EXISTS "coral_integrantes_manage" ON public.coral_integrantes;
CREATE POLICY "coral_integrantes_manage" ON public.coral_integrantes FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR coral_integrantes.congregacao_id = public.get_current_user_congregacao()) AND EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = coral_integrantes.pessoa_id AND p.congregacao_id = coral_integrantes.congregacao_id));

DROP POLICY IF EXISTS "coral_hinos_select" ON public.coral_hinos;
CREATE POLICY "coral_hinos_select" ON public.coral_hinos FOR SELECT TO authenticated
  USING ((public.has_permission('coral.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())) OR (ativo = true AND public.is_current_member_in_coral(congregacao_id)));
DROP POLICY IF EXISTS "coral_hinos_manage" ON public.coral_hinos;
CREATE POLICY "coral_hinos_manage" ON public.coral_hinos FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

DROP POLICY IF EXISTS "coral_ensaios_select" ON public.coral_ensaios;
CREATE POLICY "coral_ensaios_select" ON public.coral_ensaios FOR SELECT TO authenticated
  USING ((public.has_permission('coral.visualizar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())) OR (status <> 'cancelado' AND public.is_current_member_in_coral(congregacao_id)));
DROP POLICY IF EXISTS "coral_ensaios_manage" ON public.coral_ensaios;
CREATE POLICY "coral_ensaios_manage" ON public.coral_ensaios FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()))
  WITH CHECK (public.has_permission('coral.gerenciar') AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao()));

DROP POLICY IF EXISTS "coral_ensaio_hinos_select" ON public.coral_ensaio_hinos;
CREATE POLICY "coral_ensaio_hinos_select" ON public.coral_ensaio_hinos FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = coral_ensaio_hinos.ensaio_id AND ((public.has_permission('coral.visualizar') AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())) OR public.is_current_member_in_coral(e.congregacao_id))));
DROP POLICY IF EXISTS "coral_ensaio_hinos_manage" ON public.coral_ensaio_hinos;
CREATE POLICY "coral_ensaio_hinos_manage" ON public.coral_ensaio_hinos FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = coral_ensaio_hinos.ensaio_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())))
  WITH CHECK (public.has_permission('coral.gerenciar') AND EXISTS (SELECT 1 FROM public.coral_ensaios e JOIN public.coral_hinos h ON h.id = coral_ensaio_hinos.hino_id WHERE e.id = coral_ensaio_hinos.ensaio_id AND e.congregacao_id = h.congregacao_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())));

DROP POLICY IF EXISTS "coral_escalas_select" ON public.coral_escalas;
CREATE POLICY "coral_escalas_select" ON public.coral_escalas FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = coral_escalas.ensaio_id AND ((public.has_permission('coral.visualizar') AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())) OR public.is_current_member_in_coral(e.congregacao_id))));
DROP POLICY IF EXISTS "coral_escalas_manage" ON public.coral_escalas;
CREATE POLICY "coral_escalas_manage" ON public.coral_escalas FOR ALL TO authenticated
  USING (public.has_permission('coral.gerenciar') AND EXISTS (SELECT 1 FROM public.coral_ensaios e WHERE e.id = coral_escalas.ensaio_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())))
  WITH CHECK (public.has_permission('coral.gerenciar') AND EXISTS (SELECT 1 FROM public.coral_ensaios e JOIN public.pessoas p ON p.id = coral_escalas.pessoa_id WHERE e.id = coral_escalas.ensaio_id AND e.congregacao_id = p.congregacao_id AND (public.is_global_user() OR e.congregacao_id = public.get_current_user_congregacao())));

CREATE OR REPLACE FUNCTION public.definir_maestro_coral(p_congregacao_id uuid, p_pessoa_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_auth_user_id uuid;
  v_maestro_anterior uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios_sistema u
    WHERE u.id = auth.uid() AND u.ativo = true AND u.role = 'secretaria_geral' AND u.scope = 'global'
  ) THEN
    RAISE EXCEPTION 'Somente o Administrador Geral pode definir o maestro.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_pessoa FROM public.pessoas WHERE id = p_pessoa_id AND status = 'ativo';
  IF NOT FOUND OR v_pessoa.congregacao_id <> p_congregacao_id THEN
    RAISE EXCEPTION 'Selecione uma pessoa ativa da mesma congregação.';
  END IF;

  SELECT maestro_id INTO v_maestro_anterior FROM public.coral_configuracoes WHERE congregacao_id = p_congregacao_id;
  INSERT INTO public.coral_configuracoes (congregacao_id, maestro_id)
  VALUES (p_congregacao_id, p_pessoa_id)
  ON CONFLICT (congregacao_id) DO UPDATE SET maestro_id = EXCLUDED.maestro_id;

  INSERT INTO public.coral_integrantes (congregacao_id, pessoa_id, funcao, ativo)
  VALUES (p_congregacao_id, p_pessoa_id, 'Maestro', true)
  ON CONFLICT (congregacao_id, pessoa_id) DO UPDATE
    SET funcao = 'Maestro', ativo = true;

  SELECT pm.auth_user_id INTO v_auth_user_id
  FROM public.portal_membros pm
  WHERE pm.pessoa_id = p_pessoa_id AND pm.ativo = true
  LIMIT 1;

  IF v_auth_user_id IS NOT NULL THEN
    INSERT INTO public.usuarios_sistema (id, pessoa_id, nome_exibicao, role, scope, congregacao_id, ativo)
    VALUES (v_auth_user_id, p_pessoa_id, COALESCE(v_pessoa.nome_preferencial, v_pessoa.nome_completo), 'lider', 'congregation', p_congregacao_id, true)
    ON CONFLICT (id) DO UPDATE
      SET pessoa_id = EXCLUDED.pessoa_id,
          nome_exibicao = COALESCE(EXCLUDED.nome_exibicao, public.usuarios_sistema.nome_exibicao),
          congregacao_id = CASE WHEN public.usuarios_sistema.scope = 'global' THEN public.usuarios_sistema.congregacao_id ELSE EXCLUDED.congregacao_id END,
          ativo = true;

    INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
    SELECT v_auth_user_id, p.id, true FROM public.permissoes p WHERE p.codigo IN ('coral.visualizar', 'coral.gerenciar')
    ON CONFLICT (usuario_id, permissao_id) DO UPDATE SET permitido = true;
  END IF;

  IF v_maestro_anterior IS NOT NULL AND v_maestro_anterior <> p_pessoa_id THEN
    DELETE FROM public.usuario_permissoes up
    USING public.usuarios_sistema u, public.permissoes p
    WHERE u.pessoa_id = v_maestro_anterior
      AND up.usuario_id = u.id
      AND up.permissao_id = p.id
      AND p.codigo IN ('coral.visualizar', 'coral.gerenciar')
      AND u.role <> 'secretaria_geral';
  END IF;

  RETURN jsonb_build_object('maestro_id', p_pessoa_id, 'conta_configurada', v_auth_user_id IS NOT NULL);
END;
$$;

REVOKE ALL ON FUNCTION public.definir_maestro_coral(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_maestro_coral(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.enfileirar_notificacoes_ensaio_coral(p_ensaio_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ensaio public.coral_ensaios%ROWTYPE;
  v_count integer := 0;
BEGIN
  IF NOT public.has_permission('coral.gerenciar') THEN
    RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_ensaio FROM public.coral_ensaios WHERE id = p_ensaio_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ensaio não encontrado.' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_global_user() AND v_ensaio.congregacao_id <> public.get_current_user_congregacao() THEN
    RAISE EXCEPTION 'Ensaio fora do escopo permitido.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id,
    'Novo ensaio do Coral',
    v_ensaio.titulo || ' — ' || to_char(v_ensaio.inicio AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') || COALESCE(' · ' || v_ensaio.local, ''),
    'aviso', '/membro',
    'coral-ensaio-' || v_ensaio.id::text || '-' || pm.auth_user_id::text
  FROM public.coral_integrantes ci
  JOIN public.portal_membros pm ON pm.pessoa_id = ci.pessoa_id AND pm.ativo = true
  WHERE ci.congregacao_id = v_ensaio.congregacao_id AND ci.ativo = true
  ON CONFLICT (chave_unica) DO UPDATE
    SET titulo = EXCLUDED.titulo,
        mensagem = EXCLUDED.mensagem,
        lida_em = NULL,
        push_enviado_em = NULL,
        created_at = now();
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.coral_ensaios SET comunicado_enviado_em = now() WHERE id = p_ensaio_id;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.enfileirar_notificacoes_ensaio_coral(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_notificacoes_ensaio_coral(uuid) TO authenticated;
