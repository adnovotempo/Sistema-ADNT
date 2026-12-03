-- Atualização do banco de 02/12/2026. Cole tudo no SQL Editor do Supabase e execute uma única vez.
-- Reúne as migrações que faltavam, na ordem segura. Cada bloco é independente.

-- ===== 20261202220000_notificacao_aniversariantes =====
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

-- ===== 20261202230000_escalas_louvor_coral =====
/*
# Escalas do Louvor e do Coral

Confirmação de presença, indisponibilidades, tom por escala, roteiro, séries de
datas, lembretes e avisos. Também restringe a definição do maestro à Secretaria
Geral: antes, quem gerenciava o Coral podia alterar coral_configuracoes direto.
*/

BEGIN;

-- ------------------------------------------------------------------ estrutura
ALTER TABLE public.louvor_ensaios ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'ensaio' CHECK (tipo IN ('ensaio', 'culto'));
ALTER TABLE public.louvor_ensaios ADD COLUMN IF NOT EXISTS serie_id uuid, ADD COLUMN IF NOT EXISTS roteiro jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(roteiro) = 'array');
ALTER TABLE public.coral_ensaios ADD COLUMN IF NOT EXISTS serie_id uuid, ADD COLUMN IF NOT EXISTS roteiro jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(roteiro) = 'array');

ALTER TABLE public.louvor_escalas
  ADD COLUMN IF NOT EXISTS resposta text NOT NULL DEFAULT 'pendente' CHECK (resposta IN ('pendente', 'confirmado', 'recusado')),
  ADD COLUMN IF NOT EXISTS motivo_recusa text CHECK (length(motivo_recusa) <= 300);
ALTER TABLE public.coral_escalas
  ADD COLUMN IF NOT EXISTS resposta text NOT NULL DEFAULT 'pendente' CHECK (resposta IN ('pendente', 'confirmado', 'recusado')),
  ADD COLUMN IF NOT EXISTS motivo_recusa text CHECK (length(motivo_recusa) <= 300);
UPDATE public.louvor_escalas SET resposta = 'confirmado' WHERE confirmado AND resposta = 'pendente';
UPDATE public.coral_escalas SET resposta = 'confirmado' WHERE confirmado AND resposta = 'pendente';

ALTER TABLE public.louvor_ensaio_repertorio ADD COLUMN IF NOT EXISTS tom text CHECK (length(tom) <= 12);
ALTER TABLE public.coral_ensaio_hinos ADD COLUMN IF NOT EXISTS tom text CHECK (length(tom) <= 12);

-- ------------------------------------------------------------ indisponibilidades
CREATE TABLE IF NOT EXISTS public.ministerio_indisponibilidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pessoa_id uuid NOT NULL REFERENCES public.pessoas(id) ON DELETE CASCADE,
  inicio date NOT NULL,
  fim date NOT NULL,
  motivo text CHECK (length(motivo) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (fim >= inicio)
);
CREATE INDEX IF NOT EXISTS idx_ministerio_indisponibilidades_pessoa ON public.ministerio_indisponibilidades(pessoa_id, fim);
ALTER TABLE public.ministerio_indisponibilidades ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ministerio_indisponibilidades FROM anon;
GRANT SELECT, INSERT, DELETE ON public.ministerio_indisponibilidades TO authenticated;

CREATE OR REPLACE FUNCTION public.ministerio_pode_gerir_pessoa(p_pessoa uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.louvor_integrantes i
    WHERE i.pessoa_id = p_pessoa AND i.ativo AND public.has_permission('louvor.gerenciar')
      AND (public.is_global_user() OR i.congregacao_id = public.get_current_user_congregacao())
  ) OR EXISTS (
    SELECT 1 FROM public.coral_integrantes i
    WHERE i.pessoa_id = p_pessoa AND i.ativo AND public.has_permission('coral.gerenciar')
      AND (public.is_global_user() OR i.congregacao_id = public.get_current_user_congregacao())
  );
$$;
REVOKE ALL ON FUNCTION public.ministerio_pode_gerir_pessoa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ministerio_pode_gerir_pessoa(uuid) TO authenticated;

DROP POLICY IF EXISTS ministerio_indisponibilidades_propria ON public.ministerio_indisponibilidades;
CREATE POLICY ministerio_indisponibilidades_propria ON public.ministerio_indisponibilidades FOR ALL TO authenticated
  USING (pessoa_id = public.get_current_member_person_id()) WITH CHECK (pessoa_id = public.get_current_member_person_id());
DROP POLICY IF EXISTS ministerio_indisponibilidades_gestao ON public.ministerio_indisponibilidades;
CREATE POLICY ministerio_indisponibilidades_gestao ON public.ministerio_indisponibilidades FOR ALL TO authenticated
  USING (public.ministerio_pode_gerir_pessoa(pessoa_id)) WITH CHECK (public.ministerio_pode_gerir_pessoa(pessoa_id));

-- ------------------------------------------------- maestro: só a Secretaria Geral
-- A alteração passa exclusivamente por definir_maestro_coral, que confere o papel.
DROP POLICY IF EXISTS "coral_configuracoes_manage" ON public.coral_configuracoes;
REVOKE INSERT, UPDATE, DELETE ON public.coral_configuracoes FROM authenticated;

-- -------------------------------------------------------------- salvar a escala
-- SECURITY INVOKER: valem as políticas já existentes de cada tabela.
CREATE OR REPLACE FUNCTION public.salvar_escala_ministerio(p_modulo text, p_dados jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_id uuid := NULLIF(p_dados->>'id', '')::uuid;
  v_congregacao uuid := (p_dados->>'congregacao_id')::uuid;
  v_inicio timestamptz := (p_dados->>'inicio')::timestamptz;
  v_fim timestamptz := NULLIF(p_dados->>'fim', '')::timestamptz;
  v_anterior timestamptz;
  v_datas jsonb := COALESCE(p_dados->'proximas', '[]'::jsonb);
  v_serie uuid;
  v_item text;
  v_ensaio_col text := 'ensaio_id';
  v_musicas_tabela text;
  v_musicas_col text;
BEGIN
  IF p_modulo = 'louvor' THEN v_musicas_tabela := 'louvor_ensaio_repertorio'; v_musicas_col := 'repertorio_id'; v_item := 'louvor_repertorio';
  ELSIF p_modulo = 'coral' THEN v_musicas_tabela := 'coral_ensaio_hinos'; v_musicas_col := 'hino_id'; v_item := 'coral_hinos';
  ELSE RAISE EXCEPTION 'Módulo inválido.'; END IF;
  IF NOT public.has_permission(p_modulo || '.gerenciar')
     OR NOT (public.is_global_user() OR v_congregacao = public.get_current_user_congregacao()) THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  IF v_inicio IS NULL OR v_fim <= v_inicio THEN RAISE EXCEPTION 'Confira o início e o término.'; END IF;
  IF jsonb_array_length(v_datas) > 26 THEN RAISE EXCEPTION 'Repita em no máximo 26 datas.'; END IF;

  IF v_id IS NULL THEN
    IF jsonb_array_length(v_datas) > 0 THEN v_serie := gen_random_uuid(); END IF;
    EXECUTE format('INSERT INTO public.%I (congregacao_id, tipo, titulo, inicio, fim, local, observacoes, roteiro, serie_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id', p_modulo || '_ensaios') INTO v_id
      USING v_congregacao, p_dados->>'tipo', trim(p_dados->>'titulo'), v_inicio, v_fim, NULLIF(trim(p_dados->>'local'), ''),
        NULLIF(trim(p_dados->>'observacoes'), ''), COALESCE(p_dados->'roteiro', '[]'::jsonb), v_serie;
    -- As próximas datas da série nascem sem equipe: o líder define cada uma.
    EXECUTE format('INSERT INTO public.%I (congregacao_id, tipo, titulo, inicio, fim, local, roteiro, serie_id)
      SELECT $1, $2, $3, d.inicio, d.fim, $4, $5, $6 FROM jsonb_to_recordset($7) AS d(inicio timestamptz, fim timestamptz)', p_modulo || '_ensaios')
      USING v_congregacao, p_dados->>'tipo', trim(p_dados->>'titulo'), NULLIF(trim(p_dados->>'local'), ''),
        COALESCE(p_dados->'roteiro', '[]'::jsonb), v_serie, v_datas;
  ELSE
    EXECUTE format('SELECT inicio FROM public.%I WHERE id = $1 AND congregacao_id = $2 FOR UPDATE', p_modulo || '_ensaios') INTO v_anterior USING v_id, v_congregacao;
    IF v_anterior IS NULL THEN RAISE EXCEPTION 'Escala não encontrada.'; END IF;
    EXECUTE format('UPDATE public.%I SET tipo = $2, titulo = $3, inicio = $4, fim = $5, local = $6, observacoes = $7, roteiro = $8 WHERE id = $1', p_modulo || '_ensaios')
      USING v_id, p_dados->>'tipo', trim(p_dados->>'titulo'), v_inicio, v_fim, NULLIF(trim(p_dados->>'local'), ''),
        NULLIF(trim(p_dados->>'observacoes'), ''), COALESCE(p_dados->'roteiro', '[]'::jsonb);
  END IF;

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(COALESCE(p_dados->'pessoas', '[]'::jsonb)) AS x(pessoa_id uuid)
    WHERE (p_modulo = 'louvor' AND NOT EXISTS (SELECT 1 FROM public.louvor_integrantes i WHERE i.pessoa_id = x.pessoa_id AND i.congregacao_id = v_congregacao))
       OR (p_modulo = 'coral' AND NOT EXISTS (SELECT 1 FROM public.coral_integrantes i WHERE i.pessoa_id = x.pessoa_id AND i.congregacao_id = v_congregacao))
  ) THEN RAISE EXCEPTION 'Há pessoas que não fazem parte da equipe.'; END IF;

  -- Mantém a resposta de quem continua na mesma função; mudou o horário, pergunta de novo.
  EXECUTE format('DELETE FROM public.%I e WHERE e.%I = $1 AND NOT EXISTS (
      SELECT 1 FROM jsonb_to_recordset($2) AS x(pessoa_id uuid, funcao text) WHERE x.pessoa_id = e.pessoa_id AND trim(x.funcao) = e.funcao)', p_modulo || '_escalas', v_ensaio_col)
    USING v_id, COALESCE(p_dados->'pessoas', '[]'::jsonb);
  EXECUTE format('INSERT INTO public.%I (ensaio_id, pessoa_id, funcao)
      SELECT DISTINCT $1, x.pessoa_id, trim(x.funcao) FROM jsonb_to_recordset($2) AS x(pessoa_id uuid, funcao text)
      ON CONFLICT (ensaio_id, pessoa_id, funcao) DO NOTHING', p_modulo || '_escalas')
    USING v_id, COALESCE(p_dados->'pessoas', '[]'::jsonb);
  IF v_anterior IS NOT NULL AND v_anterior <> v_inicio THEN
    EXECUTE format('UPDATE public.%I SET resposta = ''pendente'', motivo_recusa = NULL, confirmado = false WHERE ensaio_id = $1', p_modulo || '_escalas') USING v_id;
  END IF;

  EXECUTE format('DELETE FROM public.%I WHERE ensaio_id = $1', v_musicas_tabela) USING v_id;
  EXECUTE format('INSERT INTO public.%I (ensaio_id, %I, ordem, tom)
      SELECT $1, m.id, (x.n - 1)::integer, NULLIF(trim(x.item->>''tom''), '''')
      FROM jsonb_array_elements($2) WITH ORDINALITY AS x(item, n)
      JOIN public.%I m ON m.id = (x.item->>''id'')::uuid AND m.congregacao_id = $3', v_musicas_tabela, v_musicas_col, v_item)
    USING v_id, COALESCE(p_dados->'musicas', '[]'::jsonb), v_congregacao;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_escala_ministerio(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_escala_ministerio(text, jsonb) TO authenticated;

-- --------------------------------------------------- visão unificada (uso interno)
CREATE OR REPLACE VIEW public.ministerio_escalas_interna WITH (security_invoker = true) AS
  SELECT 'louvor'::text AS modulo, s.id AS escala_id, s.ensaio_id, s.pessoa_id, s.funcao, s.resposta, e.congregacao_id, e.titulo, e.inicio, e.local, e.status
  FROM public.louvor_escalas s JOIN public.louvor_ensaios e ON e.id = s.ensaio_id
  UNION ALL
  SELECT 'coral', s.id, s.ensaio_id, s.pessoa_id, s.funcao, s.resposta, e.congregacao_id, e.titulo, e.inicio, e.local, e.status
  FROM public.coral_escalas s JOIN public.coral_ensaios e ON e.id = s.ensaio_id;
REVOKE ALL ON public.ministerio_escalas_interna FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------- aviso aos escalados
CREATE OR REPLACE FUNCTION public.notificar_escala_ministerio(p_modulo text, p_ensaio uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  IF p_modulo NOT IN ('louvor', 'coral') OR NOT public.has_permission(p_modulo || '.gerenciar') THEN
    RAISE EXCEPTION 'Acesso não autorizado.' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id, 'Você está na escala ' || CASE p_modulo WHEN 'louvor' THEN 'do Louvor' ELSE 'do Coral' END,
    min(s.titulo) || ' — ' || to_char(min(s.inicio) AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || COALESCE(' · ' || min(s.local), '')
      || E'\nFunção: ' || string_agg(s.funcao, ', ' ORDER BY s.funcao) || E'\nConfirme sua presença no Portal do Membro.',
    'aviso', '/membro?aba=canal&canal=' || p_modulo, 'escala-' || p_modulo || '-' || p_ensaio::text || '-' || pm.auth_user_id::text
  FROM public.ministerio_escalas_interna s
  JOIN public.portal_membros pm ON pm.pessoa_id = s.pessoa_id AND pm.ativo
  WHERE s.modulo = p_modulo AND s.ensaio_id = p_ensaio AND s.status = 'agendado' AND s.resposta <> 'recusado'
    AND (public.is_global_user() OR s.congregacao_id = public.get_current_user_congregacao())
  GROUP BY pm.auth_user_id
  ON CONFLICT (chave_unica) DO UPDATE SET titulo = EXCLUDED.titulo, mensagem = EXCLUDED.mensagem, lida_em = NULL, push_enviado_em = NULL, created_at = now();
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.notificar_escala_ministerio(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notificar_escala_ministerio(text, uuid) TO authenticated;

-- ---------------------------------------------------------- resposta do integrante
CREATE OR REPLACE FUNCTION public.responder_escala_ministerio(p_modulo text, p_ensaio uuid, p_resposta text, p_motivo text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pessoa uuid := public.get_current_member_person_id();
  v_escala record;
BEGIN
  IF v_pessoa IS NULL OR p_modulo NOT IN ('louvor', 'coral') OR p_resposta NOT IN ('confirmado', 'recusado') THEN
    RAISE EXCEPTION 'Resposta inválida.' USING ERRCODE = '42501';
  END IF;
  SELECT s.*, p.nome_completo INTO v_escala
  FROM public.ministerio_escalas_interna s JOIN public.pessoas p ON p.id = s.pessoa_id
  WHERE s.modulo = p_modulo AND s.ensaio_id = p_ensaio AND s.pessoa_id = v_pessoa LIMIT 1;
  IF NOT FOUND OR v_escala.status <> 'agendado' OR v_escala.inicio < now() THEN
    RAISE EXCEPTION 'Esta escala não aceita mais respostas.';
  END IF;
  EXECUTE format('UPDATE public.%I SET resposta = $3, confirmado = ($3 = ''confirmado''), motivo_recusa = CASE WHEN $3 = ''recusado'' THEN NULLIF(left(trim($4), 300), '''') END
    WHERE ensaio_id = $1 AND pessoa_id = $2', p_modulo || '_escalas') USING p_ensaio, v_pessoa, p_resposta, p_motivo;
  IF p_resposta = 'recusado' AND v_escala.resposta <> 'recusado' THEN
    INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
    SELECT u.id, 'Ausência informada na escala',
      v_escala.nome_completo || ' não poderá participar de ' || v_escala.titulo || ' em ' || to_char(v_escala.inicio AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || '.',
      'aviso', '/dashboard/' || p_modulo, 'recusa-' || p_modulo || '-' || p_ensaio::text || '-' || v_pessoa::text || '-' || u.id::text
    FROM public.usuarios_sistema u
    JOIN public.usuario_permissoes up ON up.usuario_id = u.id AND up.permitido
    JOIN public.permissoes pr ON pr.id = up.permissao_id AND pr.codigo = p_modulo || '.gerenciar'
    WHERE u.ativo AND (u.scope::text = 'global' OR u.congregacao_id = v_escala.congregacao_id)
    ON CONFLICT (chave_unica) DO UPDATE SET lida_em = NULL, push_enviado_em = NULL, created_at = now();
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.responder_escala_ministerio(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.responder_escala_ministerio(text, uuid, text, text) TO authenticated;

-- Colegas de escala, sem expor contatos nem motivos de ausência.
CREATE OR REPLACE FUNCTION public.escalas_do_membro(p_modulo text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'ensaio_id', s.ensaio_id, 'funcao', s.funcao, 'resposta', s.resposta,
    'nome', COALESCE(NULLIF(trim(p.nome_preferencial), ''), p.nome_completo), 'minha', s.pessoa_id = public.get_current_member_person_id()
  ) ORDER BY s.funcao, p.nome_completo), '[]'::jsonb)
  FROM public.ministerio_escalas_interna s JOIN public.pessoas p ON p.id = s.pessoa_id
  WHERE s.modulo = p_modulo AND s.status = 'agendado' AND s.inicio > now() - interval '1 day'
    AND CASE p_modulo WHEN 'louvor' THEN public.is_current_member_in_praise(s.congregacao_id) WHEN 'coral' THEN public.is_current_member_in_coral(s.congregacao_id) ELSE false END;
$$;
REVOKE ALL ON FUNCTION public.escalas_do_membro(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.escalas_do_membro(text) TO authenticated;

-- ------------------------------------------- lembretes: 5 dias, 1 dia e 2 horas antes
CREATE OR REPLACE FUNCTION public.processar_lembretes_escalas()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer;
BEGIN
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT pm.auth_user_id, 'Lembrete: escala ' || CASE s.modulo WHEN 'louvor' THEN 'do Louvor' ELSE 'do Coral' END,
    min(s.titulo) || ' — ' || to_char(min(s.inicio) AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || COALESCE(' · ' || min(s.local), '')
      || CASE WHEN bool_or(s.resposta = 'pendente') THEN E'\nVocê ainda não confirmou presença.' ELSE '' END,
    'aviso', '/membro?aba=canal&canal=' || s.modulo,
    'lembrete-' || s.modulo || '-' || s.ensaio_id::text || '-' || pm.auth_user_id::text || '-' || f.faixa || '-' || extract(epoch FROM min(s.inicio))::bigint
  FROM public.ministerio_escalas_interna s
  JOIN public.portal_membros pm ON pm.pessoa_id = s.pessoa_id AND pm.ativo
  CROSS JOIN LATERAL (SELECT CASE
    WHEN s.inicio <= now() + interval '2 hours' THEN '2h'
    WHEN s.inicio <= now() + interval '1 day' THEN '1d'
    ELSE '5d' END AS faixa) f
  WHERE s.status = 'agendado' AND s.resposta <> 'recusado' AND s.inicio > now() AND s.inicio <= now() + interval '5 days'
  GROUP BY pm.auth_user_id, s.modulo, s.ensaio_id, f.faixa
  ON CONFLICT (chave_unica) DO NOTHING;
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION public.processar_lembretes_escalas() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_lembretes_escalas() TO service_role;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('lembretes-escalas-musica', '*/10 * * * *', 'SELECT public.processar_lembretes_escalas()');

NOTIFY pgrst, 'reload schema';
COMMIT;

-- ===== 20261007170000_comunicacao_missoes =====
-- Comunicação também publica conteúdo institucional público.
alter table public.site_conteudo
  add column if not exists missoes_fotos jsonb not null default '[]'::jsonb check (jsonb_typeof(missoes_fotos) = 'array'),
  add column if not exists missoes_videos jsonb not null default '[]'::jsonb check (jsonb_typeof(missoes_videos) = 'array');
drop policy if exists site_conteudo_editar on public.site_conteudo;
create policy site_conteudo_editar on public.site_conteudo for update to authenticated
using ((public.is_global_user() and public.has_permission('configuracoes.gerenciar')) or public.has_permission('comunicacao.gerenciar'))
with check ((public.is_global_user() and public.has_permission('configuracoes.gerenciar')) or public.has_permission('comunicacao.gerenciar'));

-- ===== 20261018233000_ebd_revistas_familias =====
-- Extensão incremental: não modifica migrations já aplicadas.
BEGIN;
ALTER TABLE public.familias ADD COLUMN codigo bigint;
CREATE SEQUENCE public.familias_codigo_seq;
WITH numbered AS (SELECT id,row_number() OVER (ORDER BY created_at,id) AS n FROM public.familias)
UPDATE public.familias f SET codigo=n.n FROM numbered n WHERE n.id=f.id;
SELECT setval('public.familias_codigo_seq',COALESCE((SELECT max(codigo) FROM public.familias),0)+1,false);
ALTER TABLE public.familias ALTER COLUMN codigo SET NOT NULL;
ALTER TABLE public.familias ADD CONSTRAINT familias_codigo_unique UNIQUE(codigo);
ALTER SEQUENCE public.familias_codigo_seq OWNED BY public.familias.codigo;
GRANT USAGE ON SEQUENCE public.familias_codigo_seq TO authenticated;
CREATE FUNCTION public.proteger_codigo_familia() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.codigo IS DISTINCT FROM OLD.codigo THEN RAISE EXCEPTION 'Código imutável'; END IF;
 IF TG_OP='INSERT' THEN NEW.codigo:=nextval('public.familias_codigo_seq'); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_codigo_familia() FROM public;
-- A sequência é atribuída no servidor e nunca reutiliza códigos excluídos.
CREATE TRIGGER proteger_codigo_familia BEFORE INSERT OR UPDATE ON public.familias FOR EACH ROW EXECUTE FUNCTION public.proteger_codigo_familia();

CREATE TABLE public.ebd_revista_periodos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), congregacao_id uuid NOT NULL REFERENCES public.congregacoes(id),
 ano int NOT NULL CHECK(ano BETWEEN 2020 AND 2200), trimestre int NOT NULL CHECK(trimestre BETWEEN 1 AND 4),
 encerrado boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(congregacao_id,ano,trimestre)
);
CREATE TABLE public.ebd_revista_pix (
 congregacao_id uuid PRIMARY KEY REFERENCES public.congregacoes(id), chave text NOT NULL, tipo text NOT NULL CHECK(tipo IN ('cpf','cnpj','telefone','email','aleatoria')),
 beneficiario text NOT NULL CHECK(length(beneficiario) BETWEEN 1 AND 25), banco text NOT NULL, cidade text NOT NULL CHECK(length(cidade) BETWEEN 1 AND 15)
);
CREATE TABLE public.ebd_revista_tipos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 nome text NOT NULL CHECK(length(trim(nome))>0), preco_centavos int NOT NULL CHECK(preco_centavos>=0),
 recebido int NOT NULL DEFAULT 0 CHECK(recebido>=0), UNIQUE(periodo_id,nome)
);
CREATE TABLE public.ebd_revista_pedidos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 tipo_id uuid NOT NULL REFERENCES public.ebd_revista_tipos(id), pessoa_id uuid NOT NULL REFERENCES public.pessoas(id),
 turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id), familia_id uuid REFERENCES public.familias(id),
 quantidade int NOT NULL CHECK(quantidade BETWEEN 1 AND 100), entregue int NOT NULL DEFAULT 0 CHECK(entregue>=0 AND entregue<=quantidade),
 preco_centavos int NOT NULL CHECK(preco_centavos>=0), confirmado boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(periodo_id,pessoa_id,tipo_id)
);
CREATE TABLE public.ebd_revista_responsaveis (
 periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id), grupo_id uuid NOT NULL,
 pessoa_id uuid NOT NULL REFERENCES public.pessoas(id), PRIMARY KEY(periodo_id,grupo_id)
);
CREATE TABLE public.ebd_revista_pagamentos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id),
 grupo_id uuid NOT NULL, valor_centavos int NOT NULL CHECK(valor_centavos>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.ebd_alunos_trimestre (
 periodo_id uuid NOT NULL REFERENCES public.ebd_revista_periodos(id), pessoa_id uuid NOT NULL REFERENCES public.pessoas(id),
 turma_id uuid NOT NULL REFERENCES public.ensino_turmas(id), PRIMARY KEY(periodo_id,pessoa_id,turma_id)
);
CREATE FUNCTION public.ebd_revistas_acesso(p_periodo uuid,p_editar boolean DEFAULT false) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_permission(CASE WHEN p_editar THEN 'ensino.gerenciar' ELSE 'ensino.visualizar' END)
 AND EXISTS(SELECT 1 FROM public.ebd_revista_periodos WHERE id=p_periodo AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao())) $$;
REVOKE ALL ON FUNCTION public.ebd_revistas_acesso(uuid,boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.ebd_revistas_acesso(uuid,boolean) TO authenticated;
ALTER TABLE public.ebd_revista_periodos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_periodos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_periodos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_periodos FOR SELECT TO authenticated USING (public.has_permission('ensino.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
ALTER TABLE public.ebd_revista_pix ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pix FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pix TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pix FOR SELECT TO authenticated USING (public.has_permission('ensino.visualizar') AND (public.is_global_user() OR congregacao_id=public.get_current_user_congregacao()));
ALTER TABLE public.ebd_revista_tipos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_tipos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_tipos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_tipos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_pedidos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pedidos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pedidos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pedidos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_responsaveis ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_responsaveis FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_responsaveis TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_responsaveis FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_revista_pagamentos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_revista_pagamentos FROM anon,authenticated;
GRANT SELECT ON public.ebd_revista_pagamentos TO authenticated;
CREATE POLICY leitura ON public.ebd_revista_pagamentos FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));
ALTER TABLE public.ebd_alunos_trimestre ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ebd_alunos_trimestre FROM anon,authenticated;
GRANT SELECT ON public.ebd_alunos_trimestre TO authenticated;
CREATE POLICY leitura ON public.ebd_alunos_trimestre FOR SELECT TO authenticated USING (public.ebd_revistas_acesso(periodo_id,false));

CREATE FUNCTION public.cadastro_revistas_ebd(p_congregacao uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.has_permission('ensino.visualizar') OR NOT(public.is_global_user() OR p_congregacao=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 RETURN jsonb_build_object(
 'people',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'nome_completo',nome_completo,'familia_id',familia_id,'papel_familia',papel_familia,'whatsapp',whatsapp,'telefone',telefone,'foto_url',foto_url) ORDER BY nome_completo,id) FROM public.pessoas WHERE congregacao_id=p_congregacao),'[]'::jsonb),
 'families',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'codigo',f.codigo) ORDER BY f.codigo) FROM public.familias f WHERE EXISTS(SELECT 1 FROM public.pessoas p WHERE p.familia_id=f.id AND p.congregacao_id=p_congregacao)),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.cadastro_revistas_ebd(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.cadastro_revistas_ebd(uuid) TO authenticated;

-- Todas as mutações passam por uma única transação, com lock do trimestre.
CREATE FUNCTION public.gerenciar_revistas_ebd(p_acao text,p_dados jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; cid uuid; rid uuid; tid uuid; person record; cls record; typ record; ord record;
 qty int; amount int; gid uuid; total bigint; paid bigint; oldp uuid;
BEGIN
 IF p_acao='abrir' THEN
  cid:=(p_dados->>'congregacao_id')::uuid;
  IF NOT public.has_permission('ensino.gerenciar') OR NOT(public.is_global_user() OR cid=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  INSERT INTO public.ebd_revista_periodos(congregacao_id,ano,trimestre) VALUES(cid,(p_dados->>'ano')::int,(p_dados->>'trimestre')::int) RETURNING id INTO pid;
  INSERT INTO public.ebd_alunos_trimestre SELECT pid,m.pessoa_id,m.turma_id FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id=m.turma_id WHERE t.congregacao_id=cid AND t.tipo='ebd' AND m.status='ativa';
  RETURN pid;
 END IF;
 IF p_acao='pix' THEN
  cid:=(p_dados->>'congregacao_id')::uuid;
  IF NOT public.has_permission('ensino.gerenciar') OR NOT(public.is_global_user() OR cid=public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  INSERT INTO public.ebd_revista_pix VALUES(cid,p_dados->>'chave',p_dados->>'tipo',p_dados->>'beneficiario',p_dados->>'banco',p_dados->>'cidade')
  ON CONFLICT(congregacao_id) DO UPDATE SET chave=excluded.chave,tipo=excluded.tipo,beneficiario=excluded.beneficiario,banco=excluded.banco,cidade=excluded.cidade;
  RETURN cid;
 END IF;
 pid:=(p_dados->>'periodo_id')::uuid;
 IF NOT public.ebd_revistas_acesso(pid,true) THEN RAISE EXCEPTION 'Sem permissão'; END IF;
 SELECT congregacao_id INTO cid FROM public.ebd_revista_periodos WHERE id=pid FOR UPDATE;
 IF p_acao='encerrar' THEN UPDATE public.ebd_revista_periodos SET encerrado=NOT encerrado WHERE id=pid; RETURN pid; END IF;
 IF (SELECT encerrado FROM public.ebd_revista_periodos WHERE id=pid) THEN RAISE EXCEPTION 'Trimestre encerrado'; END IF;
 IF p_acao='tipo' THEN
  INSERT INTO public.ebd_revista_tipos(periodo_id,nome,preco_centavos) VALUES(pid,trim(p_dados->>'nome'),(p_dados->>'preco_centavos')::int) RETURNING id INTO rid;
 ELSIF p_acao='preco' THEN
  IF EXISTS(SELECT 1 FROM public.ebd_revista_pedidos WHERE tipo_id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid AND confirmado) THEN RAISE EXCEPTION 'Preço já confirmado: mantenha o histórico e cadastre outro tipo'; END IF;
  UPDATE public.ebd_revista_tipos SET preco_centavos=(p_dados->>'preco_centavos')::int WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid RETURNING id INTO rid;
  UPDATE public.ebd_revista_pedidos SET preco_centavos=(p_dados->>'preco_centavos')::int WHERE tipo_id=rid AND periodo_id=pid;
 ELSIF p_acao='estoque' THEN
  UPDATE public.ebd_revista_tipos SET recebido=recebido+(p_dados->>'quantidade')::int WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid RETURNING id INTO rid;
  IF (p_dados->>'quantidade')::int<=0 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
 ELSIF p_acao='pedido' THEN
  SELECT * INTO person FROM public.pessoas WHERE id=(p_dados->>'pessoa_id')::uuid AND congregacao_id=cid;
  SELECT * INTO cls FROM public.ensino_turmas WHERE id=(p_dados->>'turma_id')::uuid AND congregacao_id=cid AND tipo='ebd';
  SELECT * INTO typ FROM public.ebd_revista_tipos WHERE id=(p_dados->>'tipo_id')::uuid AND periodo_id=pid;
  IF person.id IS NULL OR cls.id IS NULL OR typ.id IS NULL THEN RAISE EXCEPTION 'Pessoa, classe ou revista inválida'; END IF;
  INSERT INTO public.ebd_revista_pedidos(periodo_id,tipo_id,pessoa_id,turma_id,familia_id,quantidade,preco_centavos,confirmado)
  VALUES(pid,typ.id,person.id,cls.id,person.familia_id,(p_dados->>'quantidade')::int,typ.preco_centavos,COALESCE((p_dados->>'confirmado')::boolean,false)) RETURNING id INTO rid;
 ELSIF p_acao IN ('confirmar','entregar','excluir') THEN
  SELECT * INTO ord FROM public.ebd_revista_pedidos WHERE id=(p_dados->>'id')::uuid AND periodo_id=pid FOR UPDATE;
  IF ord.id IS NULL THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
  rid:=ord.id;
  IF p_acao='confirmar' THEN UPDATE public.ebd_revista_pedidos SET confirmado=true WHERE id=ord.id;
  ELSIF p_acao='entregar' THEN
   qty:=(p_dados->>'quantidade')::int;
   SELECT * INTO typ FROM public.ebd_revista_tipos WHERE id=ord.tipo_id;
   IF NOT ord.confirmado OR qty<=0 OR ord.entregue+qty>ord.quantidade OR qty>typ.recebido-(SELECT COALESCE(sum(entregue),0) FROM public.ebd_revista_pedidos WHERE tipo_id=typ.id) THEN RAISE EXCEPTION 'Entrega excede pedido ou estoque'; END IF;
   UPDATE public.ebd_revista_pedidos SET entregue=entregue+qty WHERE id=ord.id;
  ELSE
   gid:=COALESCE(ord.familia_id,ord.pessoa_id);
   IF ord.entregue>0 OR EXISTS(SELECT 1 FROM public.ebd_revista_pagamentos WHERE periodo_id=pid AND grupo_id=gid) THEN RAISE EXCEPTION 'Pedido com entrega ou pagamento não pode ser excluído'; END IF;
   DELETE FROM public.ebd_revista_pedidos WHERE id=ord.id;
  END IF;
 ELSIF p_acao IN ('responsavel','pagar') THEN
  gid:=(p_dados->>'grupo_id')::uuid;
  SELECT COALESCE(sum(quantidade::bigint*preco_centavos),0) INTO total FROM public.ebd_revista_pedidos WHERE periodo_id=pid AND COALESCE(familia_id,pessoa_id)=gid AND confirmado;
  IF total<=0 THEN RAISE EXCEPTION 'Cobrança inválida'; END IF;
  IF p_acao='pagar' THEN
   amount:=(p_dados->>'valor_centavos')::int;
   SELECT COALESCE(sum(valor_centavos),0) INTO paid FROM public.ebd_revista_pagamentos WHERE periodo_id=pid AND grupo_id=gid;
   IF amount<=0 OR paid+amount>total THEN RAISE EXCEPTION 'Valor excede saldo'; END IF;
   INSERT INTO public.ebd_revista_pagamentos(periodo_id,grupo_id,valor_centavos) VALUES(pid,gid,amount) RETURNING id INTO rid;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM public.pessoas WHERE id=(p_dados->>'pessoa_id')::uuid AND congregacao_id=cid) THEN RAISE EXCEPTION 'Responsável inválido'; END IF;
   INSERT INTO public.ebd_revista_responsaveis VALUES(pid,gid,(p_dados->>'pessoa_id')::uuid) ON CONFLICT(periodo_id,grupo_id) DO UPDATE SET pessoa_id=excluded.pessoa_id;
   rid:=gid;
  END IF;
 ELSIF p_acao='copiar' THEN
  oldp:=(p_dados->>'origem_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM public.ebd_revista_periodos WHERE id=oldp AND congregacao_id=cid AND id<>pid) THEN RAISE EXCEPTION 'Origem inválida'; END IF;
  INSERT INTO public.ebd_revista_tipos(periodo_id,nome,preco_centavos) SELECT pid,nome,preco_centavos FROM public.ebd_revista_tipos WHERE periodo_id=oldp ON CONFLICT DO NOTHING;
  INSERT INTO public.ebd_revista_pedidos(periodo_id,tipo_id,pessoa_id,turma_id,familia_id,quantidade,preco_centavos)
  SELECT pid,nt.id,o.pessoa_id,o.turma_id,p.familia_id,o.quantidade,nt.preco_centavos FROM public.ebd_revista_pedidos o
  JOIN public.ebd_revista_tipos ot ON ot.id=o.tipo_id JOIN public.ebd_revista_tipos nt ON nt.periodo_id=pid AND nt.nome=ot.nome
  JOIN public.pessoas p ON p.id=o.pessoa_id AND p.congregacao_id=cid
  JOIN public.ensino_turmas t ON t.id=o.turma_id AND t.congregacao_id=cid
  WHERE o.periodo_id=oldp AND o.confirmado ON CONFLICT DO NOTHING;
  rid:=pid;
 ELSIF p_acao='alunos' THEN
  INSERT INTO public.ebd_alunos_trimestre SELECT pid,m.pessoa_id,m.turma_id FROM public.ensino_matriculas m JOIN public.ensino_turmas t ON t.id=m.turma_id WHERE t.congregacao_id=cid AND t.tipo='ebd' AND m.status='ativa' ON CONFLICT DO NOTHING;
  rid:=pid;
 ELSE RAISE EXCEPTION 'Ação inválida'; END IF;
 IF rid IS NULL THEN RAISE EXCEPTION 'Registro não encontrado'; END IF;
 RETURN rid;
END $$;
REVOKE ALL ON FUNCTION public.gerenciar_revistas_ebd(text,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.gerenciar_revistas_ebd(text,jsonb) TO authenticated;
-- Novas matrículas alimentam o trimestre aberto correspondente à data da matrícula.
CREATE FUNCTION public.ebd_registrar_aluno_trimestre() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='ativa' THEN
  INSERT INTO public.ebd_alunos_trimestre(periodo_id,pessoa_id,turma_id)
  SELECT q.id,NEW.pessoa_id,NEW.turma_id FROM public.ebd_revista_periodos q
  JOIN public.ensino_turmas t ON t.congregacao_id=q.congregacao_id AND t.id=NEW.turma_id AND t.tipo='ebd'
  WHERE NOT q.encerrado AND q.ano=extract(year FROM NEW.data_matricula)::int
  AND q.trimestre=extract(quarter FROM NEW.data_matricula)::int ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ebd_registrar_aluno_trimestre() FROM public;
CREATE TRIGGER ebd_registrar_aluno_trimestre AFTER INSERT OR UPDATE ON public.ensino_matriculas FOR EACH ROW EXECUTE FUNCTION public.ebd_registrar_aluno_trimestre();
NOTIFY pgrst,'reload schema';
COMMIT;
