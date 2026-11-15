/*
# Push para comunicados

Enfileira uma notificação por comunicado e por membro com acesso ativo ao
Portal do Membro. A seleção de destinatários replica exatamente o escopo usado
por listar_comunicados_membro: congregação, departamento ou grupo.

A chave única torna o processamento idempotente: editar um comunicado já
notificado não envia uma segunda notificação para o mesmo usuário.
*/

CREATE OR REPLACE FUNCTION public.enfileirar_notificacoes_comunicados(
  p_comunicado_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  INSERT INTO public.notificacoes_usuario (
    auth_user_id,
    titulo,
    mensagem,
    tipo,
    link_url,
    chave_unica
  )
  SELECT DISTINCT
    pm.auth_user_id,
    c.titulo,
    left(c.mensagem, 220),
    CASE
      WHEN c.tipo IN ('aviso', 'urgente') THEN c.tipo
      ELSE 'informativo'
    END,
    '/membro',
    'comunicado-' || c.id::text || '-' || pm.auth_user_id::text
  FROM public.comunicados c
  JOIN public.pessoas p
    ON p.congregacao_id = c.congregacao_id
   AND p.status = 'ativo'
  JOIN public.portal_membros pm
    ON pm.pessoa_id = p.id
   AND pm.ativo = true
  WHERE (p_comunicado_id IS NULL OR c.id = p_comunicado_id)
    AND c.ativo = true
    AND c.publicado_em <= now()
    AND (c.expira_em IS NULL OR c.expira_em > now())
    AND EXISTS (
      SELECT 1
      FROM public.push_subscriptions ps
      WHERE ps.auth_user_id = pm.auth_user_id
        AND ps.ativo = true
    )
    AND (
      c.publico_alvo = 'todos'
      OR (
        c.publico_alvo = 'departamento'
        AND EXISTS (
          SELECT 1
          FROM public.pessoa_departamentos pd
          WHERE pd.pessoa_id = p.id
            AND pd.departamento_id = c.departamento_id
            AND pd.ativo = true
        )
      )
      OR (
        c.publico_alvo = 'grupo'
        AND EXISTS (
          SELECT 1
          FROM public.pessoa_grupos pg
          WHERE pg.pessoa_id = p.id
            AND pg.grupo_id = c.grupo_id
            AND pg.ativo = true
        )
      )
    )
  ON CONFLICT (chave_unica) DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enfileirar_notificacoes_comunicados(uuid)
  FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_notificacoes_comunicados(uuid)
  TO service_role;
