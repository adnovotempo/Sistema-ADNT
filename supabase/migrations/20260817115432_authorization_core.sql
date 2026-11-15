/*
# Authorization Core — AD Novo Tempo

## Resumo
Cria as funções de segurança (SECURITY DEFINER) e as políticas de Row Level
Security (RLS) para todas as tabelas da fundação. Esta migration NÃO concede
permissões automaticamente a nenhum usuário — toda concessão é manual e
explícita via `usuario_permissoes`.

## Funções de segurança criadas (SECURITY DEFINER, search_path = public)
1. `get_current_user_role()` → retorna o `user_role` do usuário autenticado
   ativo, ou NULL.
2. `get_current_user_congregacao()` → retorna o `congregacao_id` do usuário
   autenticado ativo, ou NULL (global = NULL).
3. `is_global_user()` → booleano: o usuário autenticado ativo possui
   scope = 'global'. NÃO é autorização universal — representa apenas o escopo
   registrado.
4. `is_current_user_active()` → booleano: existe registro ativo em
   `usuarios_sistema` para o `auth.uid()` atual.
5. `has_permission(p_code text)` → booleano: usuário ativo + relação em
   `usuario_permissoes` com `permitido = true` + código existe.

## Políticas RLS criadas
- **congregacoes**: leitura pública (anon+authenticated) somente de ativas;
  sem escrita pública.
- **usuarios_sistema**: usuário autenticado lê apenas o próprio registro;
  pode atualizar apenas `nome_exibicao` (não role/scope/congregação/etc);
  sem INSERT/DELETE pelo cliente.
- **permissoes**: leitura por authenticated; sem escrita pelo cliente.
- **usuario_permissoes**: cada usuário lê apenas as próprias; sem escrita.
- **audit_logs**: sem INSERT/UPDATE/DELETE direto; leitura limitada aos
  próprios logs do usuário.
- **familias, pessoas, departamentos, pessoa_departamentos, grupos,
  pessoa_grupos**: RLS habilitada, SEM policies (bloqueadas por padrão —
  módulos futuros). Ausência de policy = acesso negado.

## Grants/Revokes
- `EXECUTE` revogado do `public` em todas as funções de segurança.
- `EXECUTE` concedido a `authenticated` nas funções de segurança.

## Notas importantes
1. Nenhuma permissão é concedida automaticamente.
2. `is_global_user()` NÃO deve ser usado isoladamente como autorização
   universal de módulos — permissão e escopo são avaliados em conjunto.
3. Tabelas de módulos futuros permanecem bloqueadas (sem policy).
4. Auditoria definitiva (triggers de log) será implementada em etapa futura.
5. Todas as funções consideram apenas `usuarios_sistema.ativo = true`.
*/

-- ============================================================
-- FUNÇÕES DE SEGURANÇA (SECURITY DEFINER)
-- ============================================================

-- Retorna o role do usuário autenticado ativo, ou NULL.
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.usuarios_sistema
  WHERE id = auth.uid() AND ativo = true;
$$;

-- Retorna o congregacao_id do usuário autenticado ativo, ou NULL (global).
CREATE OR REPLACE FUNCTION public.get_current_user_congregacao()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT congregacao_id FROM public.usuarios_sistema
  WHERE id = auth.uid() AND ativo = true;
$$;

-- Indica se o usuário autenticado ativo possui scope = 'global'.
-- NÃO é autorização universal — representa apenas o escopo registrado.
CREATE OR REPLACE FUNCTION public.is_global_user()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios_sistema
    WHERE id = auth.uid() AND ativo = true AND scope = 'global'
  );
$$;

-- Indica se existe registro ativo em usuarios_sistema para o auth.uid() atual.
CREATE OR REPLACE FUNCTION public.is_current_user_active()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.usuarios_sistema
    WHERE id = auth.uid() AND ativo = true
  );
$$;

-- Retorna verdadeiro somente quando: usuário ativo + relação em
-- usuario_permissoes com permitido = true + código solicitado existe.
CREATE OR REPLACE FUNCTION public.has_permission(p_code text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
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

-- Revoga EXECUTE do public e concede somente a authenticated.
REVOKE EXECUTE ON FUNCTION public.get_current_user_role() FROM public;
REVOKE EXECUTE ON FUNCTION public.get_current_user_congregacao() FROM public;
REVOKE EXECUTE ON FUNCTION public.is_global_user() FROM public;
REVOKE EXECUTE ON FUNCTION public.is_current_user_active() FROM public;
REVOKE EXECUTE ON FUNCTION public.has_permission(text) FROM public;

GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_current_user_congregacao() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_global_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_current_user_active() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated;

-- ============================================================
-- POLICIES: CONGREGACOES
-- ============================================================

-- Leitura pública (anon+authenticated) somente de ativas.
DROP POLICY IF EXISTS "public_read_active_congregacoes" ON public.congregacoes;
CREATE POLICY "public_read_active_congregacoes"
  ON public.congregacoes FOR SELECT
  TO anon, authenticated
  USING (ativo = true);

-- Sem policies de INSERT/UPDATE/DELETE — sem escrita pública pelo cliente.

-- ============================================================
-- POLICIES: USUARIOS_SISTEMA
-- ============================================================

-- Usuário autenticado lê apenas o próprio registro.
DROP POLICY IF EXISTS "select_own_usuario_sistema" ON public.usuarios_sistema;
CREATE POLICY "select_own_usuario_sistema"
  ON public.usuarios_sistema FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Usuário pode atualizar apenas nome_exibicao (não role/scope/etc).
-- A policy restringe a atualização ao próprio registro; a proteção de
-- colunas sensíveis é reforçada por grants a nível de coluna abaixo.
DROP POLICY IF EXISTS "update_own_usuario_sistema" ON public.usuarios_sistema;
CREATE POLICY "update_own_usuario_sistema"
  ON public.usuarios_sistema FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Sem INSERT/DELETE pelo cliente (perfil criado/gestionado via admin/SQL).

-- ============================================================
-- POLICIES: PERMISSOES (catálogo)
-- ============================================================

-- Usuários autenticados podem visualizar as definições.
DROP POLICY IF EXISTS "authenticated_read_permissoes" ON public.permissoes;
CREATE POLICY "authenticated_read_permissoes"
  ON public.permissoes FOR SELECT
  TO authenticated
  USING (true);

-- Sem escrita pelo cliente.

-- ============================================================
-- POLICIES: USUARIO_PERMISSOES
-- ============================================================

-- Cada usuário visualiza somente suas próprias permissões.
DROP POLICY IF EXISTS "select_own_usuario_permissoes" ON public.usuario_permissoes;
CREATE POLICY "select_own_usuario_permissoes"
  ON public.usuario_permissoes FOR SELECT
  TO authenticated
  USING (auth.uid() = usuario_id);

-- Sem INSERT/UPDATE/DELETE pelo cliente (não pode conceder/alterar próprias).

-- ============================================================
-- POLICIES: AUDIT_LOGS
-- ============================================================

-- Sem INSERT/UPDATE/DELETE direto pelo cliente nesta etapa.
-- Leitura limitada aos próprios logs do usuário (quando policy aplicada).
DROP POLICY IF EXISTS "select_own_audit_logs" ON public.audit_logs;
CREATE POLICY "select_own_audit_logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = usuario_id);

-- ============================================================
-- TABELAS DE MÓDULOS FUTUROS — BLOQUEADAS POR PADRÃO
-- familias, pessoas, departamentos, pessoa_departamentos, grupos,
-- pessoa_grupos: RLS habilitada, SEM policies. Ausência de policy = negado.
-- ============================================================
-- (Nenhuma policy criada — permanecem bloqueadas até etapa futura.)

-- ============================================================
-- GRANTS DE COLUNA: proteger campos sensíveis de usuarios_sistema
-- ============================================================
-- Garante que o cliente não possa alterar role, scope, congregacao_id,
-- departamento_id, grupo_id ou ativo via UPDATE. O grant de UPDATE é
-- concedido apenas na coluna nome_exibicao.

REVOKE UPDATE ON public.usuarios_sistema FROM authenticated;
GRANT UPDATE (nome_exibicao) ON public.usuarios_sistema TO authenticated;
