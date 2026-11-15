/*
# Reparo da gestão de acesso por cadastro pessoal

Atualiza as RPCs da tela "Gerenciar acesso" para:
- aceitar contas administrativas antigas que ainda estavam sem pessoa_id;
- reconciliar o vínculo pelo Portal do Membro;
- impedir vínculos ambíguos entre duas contas;
- restringir a gestão à conta institucional principal.
*/

CREATE OR REPLACE FUNCTION public.obter_acesso_administrativo_pessoa(
  p_pessoa_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usuario public.usuarios_sistema%ROWTYPE;
  v_usuario_encontrado boolean := false;
  v_portal_auth_user_id uuid;
  v_auth_user_id uuid;
  v_permissoes jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_principal_administrator() THEN
    RAISE EXCEPTION 'Somente o Administrador Geral principal pode gerenciar acessos.'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.pessoas p
    WHERE p.id = p_pessoa_id
  ) THEN
    RAISE EXCEPTION 'Pessoa não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  SELECT pm.auth_user_id
  INTO v_portal_auth_user_id
  FROM public.portal_membros pm
  WHERE pm.pessoa_id = p_pessoa_id
  ORDER BY pm.ativo DESC, pm.created_at
  LIMIT 1;

  SELECT u.*
  INTO v_usuario
  FROM public.usuarios_sistema u
  WHERE u.pessoa_id = p_pessoa_id
    OR (
      v_portal_auth_user_id IS NOT NULL
      AND u.id = v_portal_auth_user_id
    )
  ORDER BY
    (u.pessoa_id IS NOT DISTINCT FROM p_pessoa_id) DESC,
    (u.role = 'secretaria_geral') DESC,
    u.ativo DESC,
    u.created_at
  LIMIT 1;

  v_usuario_encontrado := FOUND;

  IF v_usuario_encontrado THEN
    IF v_portal_auth_user_id IS NOT NULL
      AND v_portal_auth_user_id <> v_usuario.id
    THEN
      RAISE EXCEPTION 'O cadastro possui vínculos de conta conflitantes. Revise o Portal do Membro antes de liberar o painel.'
        USING ERRCODE = '23505';
    END IF;

    v_auth_user_id := v_usuario.id;

    SELECT COALESCE(
      jsonb_agg(p.codigo ORDER BY p.modulo, p.nome),
      '[]'::jsonb
    )
    INTO v_permissoes
    FROM public.usuario_permissoes up
    JOIN public.permissoes p ON p.id = up.permissao_id
    WHERE up.usuario_id = v_usuario.id
      AND up.permitido = true;
  ELSE
    v_auth_user_id := v_portal_auth_user_id;
  END IF;

  RETURN jsonb_build_object(
    'possui_conta', v_auth_user_id IS NOT NULL,
    'usuario_id', v_auth_user_id,
    'acesso_configurado', v_usuario_encontrado,
    'ativo', CASE
      WHEN v_usuario_encontrado THEN v_usuario.ativo
      ELSE true
    END,
    'role', CASE
      WHEN v_usuario_encontrado THEN v_usuario.role::text
      ELSE 'secretaria_congregacao'
    END,
    'scope', CASE
      WHEN v_usuario_encontrado THEN v_usuario.scope::text
      ELSE 'congregation'
    END,
    'congregacao_id', CASE
      WHEN v_usuario_encontrado THEN v_usuario.congregacao_id
      ELSE NULL
    END,
    'protegido', v_usuario_encontrado AND (
      v_usuario.id = auth.uid()
      OR v_usuario.role = 'secretaria_geral'
    ),
    'permissoes', v_permissoes
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.configurar_acesso_administrativo_pessoa(
  p_pessoa_id uuid,
  p_permissoes text[],
  p_ativo boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa public.pessoas%ROWTYPE;
  v_usuario public.usuarios_sistema%ROWTYPE;
  v_usuario_encontrado boolean := false;
  v_portal_auth_user_id uuid;
  v_auth_user_id uuid;
  v_codigos text[];
  v_quantidade_valida integer;
  v_dados_anteriores jsonb;
BEGIN
  IF NOT public.is_principal_administrator() THEN
    RAISE EXCEPTION 'Somente o Administrador Geral principal pode gerenciar acessos.'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.*
  INTO v_pessoa
  FROM public.pessoas p
  WHERE p.id = p_pessoa_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pessoa não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF p_ativo AND v_pessoa.status <> 'ativo' THEN
    RAISE EXCEPTION 'Ative o cadastro da pessoa antes de liberar o painel administrativo.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT trim(codigo)
    FROM unnest(COALESCE(p_permissoes, ARRAY[]::text[])) AS codigo
    WHERE trim(codigo) <> ''
    ORDER BY trim(codigo)
  )
  INTO v_codigos;

  IF p_ativo AND cardinality(v_codigos) = 0 THEN
    RAISE EXCEPTION 'Selecione pelo menos uma permissão para ativar o acesso administrativo.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*)
  INTO v_quantidade_valida
  FROM public.permissoes p
  WHERE p.codigo = ANY(v_codigos);

  IF v_quantidade_valida <> cardinality(v_codigos) THEN
    RAISE EXCEPTION 'Uma ou mais permissões informadas não existem.'
      USING ERRCODE = '22023';
  END IF;

  SELECT pm.auth_user_id
  INTO v_portal_auth_user_id
  FROM public.portal_membros pm
  WHERE pm.pessoa_id = p_pessoa_id
  ORDER BY pm.ativo DESC, pm.created_at
  LIMIT 1;

  SELECT u.*
  INTO v_usuario
  FROM public.usuarios_sistema u
  WHERE u.pessoa_id = p_pessoa_id
    OR (
      v_portal_auth_user_id IS NOT NULL
      AND u.id = v_portal_auth_user_id
    )
  ORDER BY
    (u.pessoa_id IS NOT DISTINCT FROM p_pessoa_id) DESC,
    (u.role = 'secretaria_geral') DESC,
    u.ativo DESC,
    u.created_at
  LIMIT 1
  FOR UPDATE;

  v_usuario_encontrado := FOUND;

  IF v_usuario_encontrado THEN
    IF v_usuario.role = 'secretaria_geral'
      OR v_usuario.id = auth.uid()
    THEN
      RAISE EXCEPTION 'O acesso do Administrador Geral não pode ser alterado por esta tela.'
        USING ERRCODE = '42501';
    END IF;

    IF v_portal_auth_user_id IS NOT NULL
      AND v_portal_auth_user_id <> v_usuario.id
    THEN
      RAISE EXCEPTION 'O cadastro possui vínculos de conta conflitantes. Revise o Portal do Membro antes de liberar o painel.'
        USING ERRCODE = '23505';
    END IF;

    IF v_usuario.pessoa_id IS NOT NULL
      AND v_usuario.pessoa_id <> p_pessoa_id
    THEN
      RAISE EXCEPTION 'A conta autenticada já está vinculada a outra pessoa.'
        USING ERRCODE = '23505';
    END IF;

    v_auth_user_id := v_usuario.id;
    v_dados_anteriores := jsonb_build_object(
      'ativo', v_usuario.ativo,
      'role', v_usuario.role,
      'scope', v_usuario.scope,
      'congregacao_id', v_usuario.congregacao_id,
      'permissoes', (
        SELECT COALESCE(
          jsonb_agg(p.codigo ORDER BY p.codigo),
          '[]'::jsonb
        )
        FROM public.usuario_permissoes up
        JOIN public.permissoes p ON p.id = up.permissao_id
        WHERE up.usuario_id = v_usuario.id
          AND up.permitido = true
      )
    );
  ELSE
    v_auth_user_id := v_portal_auth_user_id;

    IF v_auth_user_id IS NULL THEN
      RAISE EXCEPTION 'Esta pessoa ainda não possui uma conta. Envie primeiro o convite do Portal do Membro.'
        USING ERRCODE = 'P0001';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.usuarios_sistema u
      WHERE u.id = v_auth_user_id
        AND u.pessoa_id IS NOT NULL
        AND u.pessoa_id <> p_pessoa_id
    ) THEN
      RAISE EXCEPTION 'A conta autenticada já está vinculada a outra pessoa.'
        USING ERRCODE = '23505';
    END IF;

    v_dados_anteriores := NULL;
  END IF;

  INSERT INTO public.usuarios_sistema (
    id,
    pessoa_id,
    nome_exibicao,
    role,
    scope,
    congregacao_id,
    departamento_id,
    grupo_id,
    ativo
  )
  VALUES (
    v_auth_user_id,
    v_pessoa.id,
    COALESCE(
      NULLIF(trim(v_pessoa.nome_preferencial), ''),
      v_pessoa.nome_completo
    ),
    'secretaria_congregacao',
    'congregation',
    v_pessoa.congregacao_id,
    NULL,
    NULL,
    p_ativo
  )
  ON CONFLICT (id) DO UPDATE SET
    pessoa_id = EXCLUDED.pessoa_id,
    nome_exibicao = EXCLUDED.nome_exibicao,
    role = 'secretaria_congregacao',
    scope = 'congregation',
    congregacao_id = EXCLUDED.congregacao_id,
    departamento_id = NULL,
    grupo_id = NULL,
    ativo = EXCLUDED.ativo;

  DELETE FROM public.usuario_permissoes up
  WHERE up.usuario_id = v_auth_user_id;

  INSERT INTO public.usuario_permissoes (
    usuario_id,
    permissao_id,
    permitido
  )
  SELECT v_auth_user_id, p.id, true
  FROM public.permissoes p
  WHERE p.codigo = ANY(v_codigos)
  ON CONFLICT (usuario_id, permissao_id)
  DO UPDATE SET permitido = true;

  INSERT INTO public.audit_logs (
    usuario_id,
    acao,
    tabela,
    registro_id,
    dados_anteriores,
    dados_novos
  )
  VALUES (
    auth.uid(),
    CASE
      WHEN v_usuario_encontrado THEN 'ATUALIZAR_ACESSO_ADMINISTRATIVO'
      ELSE 'CRIAR_ACESSO_ADMINISTRATIVO'
    END,
    'usuarios_sistema',
    v_auth_user_id,
    v_dados_anteriores,
    jsonb_build_object(
      'pessoa_id', v_pessoa.id,
      'ativo', p_ativo,
      'role', 'secretaria_congregacao',
      'scope', 'congregation',
      'congregacao_id', v_pessoa.congregacao_id,
      'permissoes', to_jsonb(v_codigos)
    )
  );

  RETURN public.obter_acesso_administrativo_pessoa(p_pessoa_id);
END;
$$;

REVOKE ALL ON FUNCTION public.obter_acesso_administrativo_pessoa(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.configurar_acesso_administrativo_pessoa(uuid, text[], boolean)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.obter_acesso_administrativo_pessoa(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.configurar_acesso_administrativo_pessoa(uuid, text[], boolean)
  TO authenticated;
