/*
# Reparo idempotente do Administrador Geral principal

Corrige instalações nas quais a conta institucional foi criada depois das
migrations anteriores, ou nas quais a Secretaria Geral já existia com outro
UUID. A promoção continua protegida no PostgreSQL e somente aceita o UUID real
da conta adnovotempo019@gmail.com no Supabase Auth.
*/

CREATE OR REPLACE FUNCTION public.promover_conta_administrador_principal(
  p_auth_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pessoa_id uuid;
BEGIN
  IF p_auth_user_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM auth.users au
    WHERE au.id = p_auth_user_id
      AND lower(au.email) = 'adnovotempo019@gmail.com'
  ) THEN
    RAISE EXCEPTION 'A conta informada não é o Administrador Geral institucional.'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(
    (
      SELECT u.pessoa_id
      FROM public.usuarios_sistema u
      WHERE u.id = p_auth_user_id
    ),
    (
      SELECT pm.pessoa_id
      FROM public.portal_membros pm
      WHERE pm.auth_user_id = p_auth_user_id
      ORDER BY pm.ativo DESC, pm.created_at
      LIMIT 1
    )
  )
  INTO v_pessoa_id;

  -- O índice parcial do projeto permite somente uma Secretaria Geral ativa.
  -- A desativação ocorre na mesma transação da promoção da conta principal.
  UPDATE public.usuarios_sistema
  SET ativo = false
  WHERE role = 'secretaria_geral'
    AND ativo = true
    AND id <> p_auth_user_id;

  INSERT INTO public.usuarios_sistema AS current_admin (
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
    p_auth_user_id,
    v_pessoa_id,
    'AD Novo Tempo',
    'secretaria_geral',
    'global',
    NULL,
    NULL,
    NULL,
    true
  )
  ON CONFLICT (id) DO UPDATE SET
    pessoa_id = COALESCE(current_admin.pessoa_id, EXCLUDED.pessoa_id),
    nome_exibicao = COALESCE(
      NULLIF(trim(current_admin.nome_exibicao), ''),
      EXCLUDED.nome_exibicao
    ),
    role = 'secretaria_geral',
    scope = 'global',
    congregacao_id = NULL,
    departamento_id = NULL,
    grupo_id = NULL,
    ativo = true;

  INSERT INTO public.usuario_permissoes (
    usuario_id,
    permissao_id,
    permitido
  )
  SELECT p_auth_user_id, p.id, true
  FROM public.permissoes p
  ON CONFLICT (usuario_id, permissao_id)
  DO UPDATE SET permitido = true;
END;
$$;

-- Executada pelo aplicativo logo após autenticar. A função não confia no
-- e-mail enviado pelo navegador: consulta o UUID e o e-mail em auth.users.
CREATE OR REPLACE FUNCTION public.garantir_administrador_principal_atual()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_user_id uuid := auth.uid();
BEGIN
  IF v_current_user_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM auth.users au
    WHERE au.id = v_current_user_id
      AND lower(au.email) = 'adnovotempo019@gmail.com'
  ) THEN
    RETURN false;
  END IF;

  PERFORM public.promover_conta_administrador_principal(v_current_user_id);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_principal_administrator()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users au
    JOIN public.usuarios_sistema u ON u.id = au.id
    WHERE au.id = auth.uid()
      AND lower(au.email) = 'adnovotempo019@gmail.com'
      AND u.ativo = true
      AND u.role = 'secretaria_geral'
      AND u.scope = 'global'
  );
$$;

-- Além das relações gravadas em usuario_permissoes, o Administrador Geral
-- principal é reconhecido pelo banco para todo código existente no catálogo.
CREATE OR REPLACE FUNCTION public.has_permission(p_code text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    (
      public.is_principal_administrator()
      AND EXISTS (
        SELECT 1
        FROM public.permissoes p
        WHERE p.codigo = p_code
      )
    )
    OR EXISTS (
      SELECT 1
      FROM public.usuario_permissoes up
      JOIN public.permissoes p ON p.id = up.permissao_id
      JOIN public.usuarios_sistema u ON u.id = up.usuario_id
      WHERE u.id = auth.uid()
        AND u.ativo = true
        AND up.permitido = true
        AND p.codigo = p_code
    );
$$;

-- Garante que módulos acrescentados depois desta correção também apareçam
-- automaticamente para a Secretaria Geral principal.
CREATE OR REPLACE FUNCTION public.conceder_nova_permissao_ao_administrador_geral()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
  SELECT u.id, NEW.id, true
  FROM public.usuarios_sistema u
  WHERE u.ativo = true
    AND u.role = 'secretaria_geral'
    AND u.scope = 'global'
  ON CONFLICT (usuario_id, permissao_id)
  DO UPDATE SET permitido = true;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conceder_nova_permissao_administrador_geral
  ON public.permissoes;
CREATE TRIGGER trg_conceder_nova_permissao_administrador_geral
  AFTER INSERT ON public.permissoes
  FOR EACH ROW
  EXECUTE FUNCTION public.conceder_nova_permissao_ao_administrador_geral();

-- Se a conta já existe, o banco é reparado durante o db push. Se ela for
-- criada depois, o login chamará garantir_administrador_principal_atual().
DO $$
DECLARE
  v_admin_id uuid;
BEGIN
  SELECT au.id
  INTO v_admin_id
  FROM auth.users au
  WHERE lower(au.email) = 'adnovotempo019@gmail.com'
  ORDER BY au.created_at
  LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    PERFORM public.promover_conta_administrador_principal(v_admin_id);
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.promover_conta_administrador_principal(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.garantir_administrador_principal_atual()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_principal_administrator()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.conceder_nova_permissao_ao_administrador_geral()
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_permission(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.garantir_administrador_principal_atual()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_principal_administrator()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(text)
  TO authenticated;
