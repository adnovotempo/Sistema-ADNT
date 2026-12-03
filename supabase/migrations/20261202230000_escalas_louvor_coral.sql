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
