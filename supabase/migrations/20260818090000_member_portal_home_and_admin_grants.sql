/*
# Portal do Membro organizado e correção de permissões da Secretaria Geral

1. Expõe ao próprio membro, por RPC segura, somente as turmas ativas nas quais
   ele possui matrícula ativa e a próxima aula planejada de cada turma.
2. Garante à Secretaria Geral ativa as permissões administrativas dos módulos
   Louvor, Pré-cadastros e Cartões, adicionados depois da criação da conta.
*/

CREATE OR REPLACE FUNCTION public.listar_estudos_membro()
RETURNS TABLE (
  turma_id uuid,
  turma_nome text,
  turma_tipo text,
  turma_descricao text,
  local text,
  dia_semana integer,
  horario time,
  professor_nome text,
  proxima_aula_id uuid,
  proxima_aula_titulo text,
  proxima_aula_data date,
  proxima_aula_conteudo text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    t.id,
    t.nome,
    t.tipo,
    t.descricao,
    t.local,
    t.dia_semana::integer,
    t.horario,
    professor.nome_completo,
    proxima_aula.id,
    proxima_aula.titulo,
    proxima_aula.data_aula,
    proxima_aula.conteudo
  FROM public.portal_membros pm
  JOIN public.ensino_matriculas matricula
    ON matricula.pessoa_id = pm.pessoa_id
   AND matricula.status = 'ativa'
  JOIN public.ensino_turmas t
    ON t.id = matricula.turma_id
   AND t.status = 'ativa'
  LEFT JOIN public.pessoas professor
    ON professor.id = t.professor_pessoa_id
  LEFT JOIN LATERAL (
    SELECT aula.id, aula.titulo, aula.data_aula, aula.conteudo
    FROM public.ensino_aulas aula
    WHERE aula.turma_id = t.id
      AND aula.status = 'planejada'
      AND aula.data_aula >= current_date
    ORDER BY aula.data_aula, aula.created_at
    LIMIT 1
  ) proxima_aula ON true
  WHERE pm.auth_user_id = auth.uid()
    AND pm.ativo = true
  ORDER BY proxima_aula.data_aula NULLS LAST, t.nome;
$$;

REVOKE ALL ON FUNCTION public.listar_estudos_membro() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_estudos_membro() TO authenticated;

INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT u.id, p.id, true
FROM public.usuarios_sistema u
JOIN public.permissoes p ON p.codigo IN (
  'louvor.visualizar',
  'louvor.gerenciar',
  'pre_cadastros.visualizar',
  'pre_cadastros.aprovar',
  'cartoes.visualizar',
  'cartoes.gerenciar'
)
WHERE u.ativo = true
  AND u.role = 'secretaria_geral'
  AND u.scope = 'global'
ON CONFLICT (usuario_id, permissao_id)
DO UPDATE SET permitido = true;

-- Define explicitamente a conta institucional principal solicitada. A busca é
-- feita no schema auth para manter o vínculo com o UUID real do Supabase Auth.
DO $$
DECLARE
  v_admin_id uuid;
  v_pessoa_id uuid;
BEGIN
  SELECT au.id
  INTO v_admin_id
  FROM auth.users au
  WHERE lower(au.email) = 'adnovotempo019@gmail.com'
  ORDER BY au.created_at
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'A conta principal adnovotempo019@gmail.com não foi encontrada no Supabase Auth.';
  END IF;

  SELECT COALESCE(
    (SELECT u.pessoa_id FROM public.usuarios_sistema u WHERE u.id = v_admin_id),
    (SELECT pm.pessoa_id FROM public.portal_membros pm WHERE pm.auth_user_id = v_admin_id ORDER BY pm.ativo DESC LIMIT 1)
  )
  INTO v_pessoa_id;

  -- A regra institucional permite somente uma Secretaria Geral ativa.
  UPDATE public.usuarios_sistema
  SET ativo = false
  WHERE role = 'secretaria_geral'
    AND ativo = true
    AND id <> v_admin_id;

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
    v_admin_id,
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
    nome_exibicao = COALESCE(NULLIF(current_admin.nome_exibicao, ''), EXCLUDED.nome_exibicao),
    role = 'secretaria_geral',
    scope = 'global',
    congregacao_id = NULL,
    departamento_id = NULL,
    grupo_id = NULL,
    ativo = true;

  INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
  SELECT v_admin_id, p.id, true
  FROM public.permissoes p
  ON CONFLICT (usuario_id, permissao_id)
  DO UPDATE SET permitido = true;
END;
$$;

-- Mantém a conta principal completa quando novos módulos acrescentarem
-- permissões ao catálogo em migrations futuras.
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

REVOKE ALL ON FUNCTION public.conceder_nova_permissao_ao_administrador_geral()
  FROM PUBLIC, anon, authenticated;
