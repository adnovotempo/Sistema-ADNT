/*
# Notificação de aniversariantes do dia

Avisa a Secretaria Geral e os secretários dos departamentos e grupos de que a
pessoa participa. Cada destinatário recebe um único aviso por aniversariante e
ninguém é avisado do próprio aniversário. Usa a fila notificacoes_usuario, a
mesma do sino e do envio push já existente.
*/

BEGIN;

CREATE OR REPLACE FUNCTION public.processar_aniversariantes_do_dia(
  p_dia date DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer;
BEGIN
  WITH aniversariantes AS (
    SELECT p.id, p.nome_completo
    FROM public.pessoas p
    WHERE p.status = 'ativo' AND p.data_nascimento < p_dia
      AND (
        to_char(p.data_nascimento, 'MM-DD') = to_char(p_dia, 'MM-DD')
        -- Nascidos em 29/02 são lembrados em 28/02 nos anos não bissextos.
        OR (to_char(p.data_nascimento, 'MM-DD') = '02-29' AND to_char(p_dia, 'MM-DD') = '02-28'
            AND extract(month FROM p_dia + 1) = 3)
      )
  ),
  grupos_da_pessoa AS (
    SELECT a.id AS pessoa_id, g.id AS grupo_id, g.departamento_id
    FROM aniversariantes a
    JOIN public.pessoa_grupos pg ON pg.pessoa_id = a.id AND pg.ativo
    JOIN public.grupos g ON g.id = pg.grupo_id AND g.ativo
  ),
  departamentos_da_pessoa AS (
    SELECT v.pessoa_id, v.departamento_id
    FROM (
      SELECT pd.pessoa_id, pd.departamento_id FROM public.pessoa_departamentos pd WHERE pd.ativo
      UNION SELECT dl.pessoa_id, dl.departamento_id FROM public.departamento_lideranca dl WHERE dl.ativo
      UNION SELECT gp.pessoa_id, gp.departamento_id FROM grupos_da_pessoa gp
    ) v
    JOIN aniversariantes a ON a.id = v.pessoa_id
    JOIN public.departamentos d ON d.id = v.departamento_id AND d.ativo
  ),
  secretarios AS (
    SELECT dp.pessoa_id, dl.pessoa_id AS secretario_id
    FROM departamentos_da_pessoa dp
    JOIN public.departamento_lideranca dl ON dl.departamento_id = dp.departamento_id AND dl.ativo AND dl.funcao = 'Secretário(a)'
    UNION
    SELECT gp.pessoa_id, pg.pessoa_id
    FROM grupos_da_pessoa gp
    JOIN public.pessoa_grupos pg ON pg.grupo_id = gp.grupo_id AND pg.ativo AND lower(trim(pg.funcao)) ~ '^secret[aá]ri[oa]'
  ),
  destinatarios AS (
    SELECT a.id AS pessoa_id, u.id AS auth_user_id, '/dashboard'::text AS link
    FROM aniversariantes a
    JOIN public.usuarios_sistema u ON u.ativo AND u.role::text = 'secretaria_geral' AND u.pessoa_id IS DISTINCT FROM a.id
    UNION ALL
    SELECT s.pessoa_id, u.id, '/dashboard'
    FROM secretarios s
    JOIN public.pessoas p ON p.id = s.secretario_id AND p.status = 'ativo'
    JOIN public.usuarios_sistema u ON u.pessoa_id = s.secretario_id AND u.ativo
    WHERE s.secretario_id <> s.pessoa_id
    UNION ALL
    -- Secretário sem acesso administrativo recebe pelo Portal do Membro.
    SELECT s.pessoa_id, pm.auth_user_id, '/membro'
    FROM secretarios s
    JOIN public.pessoas p ON p.id = s.secretario_id AND p.status = 'ativo'
    JOIN public.portal_membros pm ON pm.pessoa_id = s.secretario_id AND pm.ativo
    WHERE s.secretario_id <> s.pessoa_id
      AND NOT EXISTS (SELECT 1 FROM public.usuarios_sistema u WHERE u.pessoa_id = s.secretario_id AND u.ativo)
  )
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT DISTINCT ON (d.auth_user_id, d.pessoa_id)
    d.auth_user_id, 'Aniversariante do dia',
    'Hoje é aniversário de ' || a.nome_completo || '. Que tal enviar uma mensagem de parabéns?',
    'informativo', d.link,
    'aniversario-' || a.id::text || '-' || p_dia::text || '-' || d.auth_user_id::text
  FROM destinatarios d
  JOIN aniversariantes a ON a.id = d.pessoa_id
  ORDER BY d.auth_user_id, d.pessoa_id, d.link
  ON CONFLICT (chave_unica) DO NOTHING;

  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.processar_aniversariantes_do_dia(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_aniversariantes_do_dia(date) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
-- Horário em UTC: de hora em hora, das 8h às 20h de Brasília. As repetições
-- alcançam cadastros feitos ao longo do dia, sem duplicar avisos.
SELECT cron.schedule('aniversariantes-do-dia', '0 11-23 * * *', 'SELECT public.processar_aniversariantes_do_dia()');

NOTIFY pgrst, 'reload schema';
COMMIT;
