/*
# Controle de Patrimônio

Migration incremental para cadastro e acompanhamento dos bens da igreja.
Preserva todos os módulos anteriores e acrescenta inventário, responsável,
localização, conservação, situação e histórico automático de movimentações.
*/

CREATE TABLE IF NOT EXISTS public.patrimonio_itens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id) ON DELETE RESTRICT,
  codigo text NOT NULL,
  nome text NOT NULL,
  categoria text NOT NULL,
  descricao text,
  marca text,
  modelo text,
  numero_serie text,
  data_aquisicao date,
  valor_aquisicao numeric(14,2),
  forma_aquisicao text NOT NULL DEFAULT 'compra',
  fornecedor text,
  nota_fiscal text,
  localizacao text,
  responsavel_pessoa_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  estado_conservacao text NOT NULL DEFAULT 'bom',
  status text NOT NULL DEFAULT 'ativo',
  data_baixa date,
  motivo_baixa text,
  observacoes text,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  atualizado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (congregacao_id, codigo),
  CHECK (trim(nome) <> ''),
  CHECK (trim(categoria) <> ''),
  CHECK (valor_aquisicao IS NULL OR valor_aquisicao >= 0),
  CHECK (forma_aquisicao IN ('compra', 'doacao', 'transferencia', 'outro')),
  CHECK (estado_conservacao IN ('excelente', 'bom', 'regular', 'ruim', 'inservivel')),
  CHECK (status IN ('ativo', 'manutencao', 'emprestado', 'baixado')),
  CHECK (
    (status = 'baixado' AND data_baixa IS NOT NULL AND NULLIF(trim(motivo_baixa), '') IS NOT NULL)
    OR (status <> 'baixado' AND data_baixa IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.patrimonio_movimentacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patrimonio_item_id uuid NOT NULL REFERENCES public.patrimonio_itens(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  data_movimentacao timestamptz NOT NULL DEFAULT now(),
  status_anterior text,
  status_novo text,
  estado_anterior text,
  estado_novo text,
  localizacao_anterior text,
  localizacao_nova text,
  responsavel_anterior_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  responsavel_novo_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
  observacoes text,
  criado_por uuid REFERENCES public.usuarios_sistema(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (tipo IN ('cadastro', 'atualizacao', 'transferencia', 'manutencao', 'retorno', 'emprestimo', 'baixa', 'reativacao'))
);

CREATE INDEX IF NOT EXISTS idx_patrimonio_itens_congregacao_status
  ON public.patrimonio_itens(congregacao_id, status, nome);
CREATE INDEX IF NOT EXISTS idx_patrimonio_itens_categoria
  ON public.patrimonio_itens(categoria);
CREATE INDEX IF NOT EXISTS idx_patrimonio_itens_responsavel
  ON public.patrimonio_itens(responsavel_pessoa_id);
CREATE INDEX IF NOT EXISTS idx_patrimonio_movimentacoes_item_data
  ON public.patrimonio_movimentacoes(patrimonio_item_id, data_movimentacao DESC);

DROP TRIGGER IF EXISTS trg_patrimonio_itens_updated_at ON public.patrimonio_itens;
CREATE TRIGGER trg_patrimonio_itens_updated_at
  BEFORE UPDATE ON public.patrimonio_itens
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.preparar_patrimonio_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_responsavel_congregacao uuid;
BEGIN
  NEW.nome := trim(NEW.nome);
  NEW.categoria := trim(NEW.categoria);
  NEW.codigo := upper(trim(COALESCE(NEW.codigo, '')));
  IF NEW.codigo = '' THEN
    NEW.codigo := 'PAT-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 8));
  END IF;

  IF NEW.responsavel_pessoa_id IS NOT NULL THEN
    SELECT congregacao_id INTO v_responsavel_congregacao
    FROM public.pessoas
    WHERE id = NEW.responsavel_pessoa_id;
    IF v_responsavel_congregacao IS NULL OR v_responsavel_congregacao <> NEW.congregacao_id THEN
      RAISE EXCEPTION 'O responsável deve pertencer à mesma congregação do patrimônio.';
    END IF;
  END IF;

  IF NEW.status = 'baixado' THEN
    NEW.data_baixa := COALESCE(NEW.data_baixa, current_date);
    IF NULLIF(trim(COALESCE(NEW.motivo_baixa, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Informe o motivo da baixa do patrimônio.';
    END IF;
  ELSE
    NEW.data_baixa := NULL;
    NEW.motivo_baixa := NULL;
  END IF;

  NEW.atualizado_por := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_preparar_patrimonio_item ON public.patrimonio_itens;
CREATE TRIGGER trg_preparar_patrimonio_item
  BEFORE INSERT OR UPDATE ON public.patrimonio_itens
  FOR EACH ROW EXECUTE FUNCTION public.preparar_patrimonio_item();

CREATE OR REPLACE FUNCTION public.registrar_historico_patrimonio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tipo text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.patrimonio_movimentacoes (
      patrimonio_item_id, tipo, status_novo, estado_novo,
      localizacao_nova, responsavel_novo_id, observacoes, criado_por
    ) VALUES (
      NEW.id, 'cadastro', NEW.status, NEW.estado_conservacao,
      NEW.localizacao, NEW.responsavel_pessoa_id, 'Cadastro inicial do patrimônio.', NEW.criado_por
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status
     AND OLD.estado_conservacao IS NOT DISTINCT FROM NEW.estado_conservacao
     AND OLD.localizacao IS NOT DISTINCT FROM NEW.localizacao
     AND OLD.responsavel_pessoa_id IS NOT DISTINCT FROM NEW.responsavel_pessoa_id THEN
    RETURN NEW;
  END IF;

  v_tipo := CASE
    WHEN NEW.status = 'baixado' AND OLD.status <> 'baixado' THEN 'baixa'
    WHEN OLD.status = 'baixado' AND NEW.status <> 'baixado' THEN 'reativacao'
    WHEN NEW.status = 'manutencao' AND OLD.status <> 'manutencao' THEN 'manutencao'
    WHEN OLD.status = 'manutencao' AND NEW.status = 'ativo' THEN 'retorno'
    WHEN NEW.status = 'emprestado' AND OLD.status <> 'emprestado' THEN 'emprestimo'
    WHEN OLD.localizacao IS DISTINCT FROM NEW.localizacao
      OR OLD.responsavel_pessoa_id IS DISTINCT FROM NEW.responsavel_pessoa_id THEN 'transferencia'
    ELSE 'atualizacao'
  END;

  INSERT INTO public.patrimonio_movimentacoes (
    patrimonio_item_id, tipo, status_anterior, status_novo,
    estado_anterior, estado_novo, localizacao_anterior, localizacao_nova,
    responsavel_anterior_id, responsavel_novo_id, observacoes, criado_por
  ) VALUES (
    NEW.id, v_tipo, OLD.status, NEW.status,
    OLD.estado_conservacao, NEW.estado_conservacao, OLD.localizacao, NEW.localizacao,
    OLD.responsavel_pessoa_id, NEW.responsavel_pessoa_id,
    CASE WHEN v_tipo = 'baixa' THEN NEW.motivo_baixa ELSE NEW.observacoes END,
    auth.uid()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_registrar_historico_patrimonio ON public.patrimonio_itens;
CREATE TRIGGER trg_registrar_historico_patrimonio
  AFTER INSERT OR UPDATE ON public.patrimonio_itens
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_patrimonio();

ALTER TABLE public.patrimonio_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patrimonio_movimentacoes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.patrimonio_itens FROM anon;
REVOKE ALL ON TABLE public.patrimonio_movimentacoes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.patrimonio_itens TO authenticated;
GRANT SELECT ON TABLE public.patrimonio_movimentacoes TO authenticated;

DROP POLICY IF EXISTS "patrimonio_itens_select_by_permission_and_scope" ON public.patrimonio_itens;
CREATE POLICY "patrimonio_itens_select_by_permission_and_scope"
  ON public.patrimonio_itens FOR SELECT TO authenticated
  USING (
    public.has_permission('patrimonio.visualizar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "patrimonio_itens_insert_by_permission_and_scope" ON public.patrimonio_itens;
CREATE POLICY "patrimonio_itens_insert_by_permission_and_scope"
  ON public.patrimonio_itens FOR INSERT TO authenticated
  WITH CHECK (
    public.has_permission('patrimonio.criar')
    AND criado_por = auth.uid()
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "patrimonio_itens_update_by_permission_and_scope" ON public.patrimonio_itens;
CREATE POLICY "patrimonio_itens_update_by_permission_and_scope"
  ON public.patrimonio_itens FOR UPDATE TO authenticated
  USING (
    public.has_permission('patrimonio.editar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  )
  WITH CHECK (
    public.has_permission('patrimonio.editar')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "patrimonio_itens_delete_by_permission_and_scope" ON public.patrimonio_itens;
CREATE POLICY "patrimonio_itens_delete_by_permission_and_scope"
  ON public.patrimonio_itens FOR DELETE TO authenticated
  USING (
    public.has_permission('patrimonio.excluir')
    AND (public.is_global_user() OR congregacao_id = public.get_current_user_congregacao())
  );

DROP POLICY IF EXISTS "patrimonio_movimentacoes_select_by_permission_and_scope" ON public.patrimonio_movimentacoes;
CREATE POLICY "patrimonio_movimentacoes_select_by_permission_and_scope"
  ON public.patrimonio_movimentacoes FOR SELECT TO authenticated
  USING (
    public.has_permission('patrimonio.visualizar')
    AND EXISTS (
      SELECT 1 FROM public.patrimonio_itens item
      WHERE item.id = patrimonio_movimentacoes.patrimonio_item_id
        AND (public.is_global_user() OR item.congregacao_id = public.get_current_user_congregacao())
    )
  );

REVOKE EXECUTE ON FUNCTION public.preparar_patrimonio_item() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.registrar_historico_patrimonio() FROM public, anon, authenticated;
