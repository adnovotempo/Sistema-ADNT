-- Atualização do banco de 05/12/2026: aba Grupos, maestro e Diaconato pelo cadastro,
-- secretários de grupo e lembrete mensal dos dizimistas.
-- Cole tudo no SQL Editor do Supabase e execute uma única vez.

/*
# Grupos no Portal, maestro e Diaconato pelo cadastro, secretários de grupo

1. Cargos só mudam pela secretaria ou pelo pastor (inclui Maestro do Coral e
   Líder do Diaconato, que agora são cargos administrativos do cadastro).
2. Maestro do Coral = pessoa com esse cargo; o Coral acompanha o cadastro.
3. Equipe do Diaconato = Diáconos, Diaconisas, Obreiros e Cooperadores(as)
   do cadastro. O líder não inclui nem remove ninguém.
4. Só o Líder do Diaconato monta escalas e funções (pelo Portal).
5. Aba Grupos do Portal: escalas do diaconato e departamentos do membro.
6. Secretário(a) de departamento: vê quem do grupo tem dados faltando, edita
   só esses membros e inclui no grupo pessoas que já estão no cadastro.
7. Lembrete mensal dos dizimistas para Secretaria Geral e Tesouraria.

Tudo é aditivo e compatível com a versão anterior do site.
*/

BEGIN;

-- ------------------------------------------------- 1. quem pode mudar cargos
CREATE OR REPLACE FUNCTION public.pode_definir_cargos()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NULL OR EXISTS (SELECT 1 FROM public.usuarios_sistema u
    WHERE u.id = auth.uid() AND u.ativo AND u.role::text IN ('secretaria_geral', 'secretaria_congregacao', 'pastor'));
$$;
REVOKE ALL ON FUNCTION public.pode_definir_cargos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_definir_cargos() TO authenticated;

-- ------------------------------------------- 3. equipe do diaconato (cadastro)
CREATE OR REPLACE FUNCTION public.classificacao_diaconato(p_cargos text[])
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT c FROM unnest(ARRAY['Diácono', 'Diaconisa', 'Obreiro', 'Obreira', 'Cooperador', 'Cooperadora']) WITH ORDINALITY AS t(c, ordem)
  WHERE c = ANY(COALESCE(p_cargos, '{}')) ORDER BY ordem LIMIT 1;
$$;

-- Preserva a equipe atual: quem já estava no diaconato com uma classificação
-- reconhecida recebe o cargo no cadastro; os demais ficam inativos.
UPDATE public.pessoas p SET cargos_eclesiasticos = array_append(COALESCE(p.cargos_eclesiasticos, '{}'), x.cargo)
FROM (
  SELECT DISTINCT ON (i.pessoa_id) i.pessoa_id, v.cargo
  FROM public.diaconato_integrantes i
  JOIN (VALUES ('diácono', 'Diácono'), ('diacono', 'Diácono'), ('diaconisa', 'Diaconisa'), ('obreiro', 'Obreiro'), ('obreira', 'Obreira'),
               ('cooperador', 'Cooperador'), ('cooperadora', 'Cooperadora')) v(chave, cargo) ON v.chave = lower(trim(i.classificacao))
  WHERE i.ativo ORDER BY i.pessoa_id
) x
WHERE p.id = x.pessoa_id AND public.classificacao_diaconato(p.cargos_eclesiasticos) IS NULL;

CREATE OR REPLACE FUNCTION public.sincronizar_diaconato_pessoa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_classe text := public.classificacao_diaconato(NEW.cargos_eclesiasticos);
BEGIN
  IF v_classe IS NOT NULL AND NEW.status = 'ativo' THEN
    INSERT INTO public.diaconato_integrantes (congregacao_id, pessoa_id, classificacao, ativo)
    VALUES (NEW.congregacao_id, NEW.id, v_classe, true)
    ON CONFLICT (congregacao_id, pessoa_id) DO UPDATE SET classificacao = EXCLUDED.classificacao, ativo = true, updated_at = now();
    UPDATE public.diaconato_integrantes SET ativo = false, updated_at = now()
    WHERE pessoa_id = NEW.id AND congregacao_id <> NEW.congregacao_id AND ativo;
  ELSE
    UPDATE public.diaconato_integrantes SET ativo = false, updated_at = now() WHERE pessoa_id = NEW.id AND ativo;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sincronizar_diaconato_pessoa() FROM PUBLIC, anon, authenticated;

INSERT INTO public.diaconato_integrantes (congregacao_id, pessoa_id, classificacao, ativo)
SELECT p.congregacao_id, p.id, public.classificacao_diaconato(p.cargos_eclesiasticos), true
FROM public.pessoas p WHERE p.status = 'ativo' AND public.classificacao_diaconato(p.cargos_eclesiasticos) IS NOT NULL
ON CONFLICT (congregacao_id, pessoa_id) DO UPDATE SET classificacao = EXCLUDED.classificacao, ativo = true, updated_at = now();
UPDATE public.diaconato_integrantes i SET ativo = false, updated_at = now()
WHERE i.ativo AND NOT EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = i.pessoa_id AND p.congregacao_id = i.congregacao_id
  AND p.status = 'ativo' AND public.classificacao_diaconato(p.cargos_eclesiasticos) IS NOT NULL);

-- ------------------------------------------------- 2. maestro pelo cadastro
UPDATE public.pessoas p SET cargos_administrativos = array_append(COALESCE(p.cargos_administrativos, '{}'), 'Maestro do Coral')
FROM public.coral_configuracoes c
WHERE c.maestro_id = p.id AND p.congregacao_id = c.congregacao_id AND NOT ('Maestro do Coral' = ANY(COALESCE(p.cargos_administrativos, '{}')));

CREATE OR REPLACE FUNCTION public.sincronizar_maestro_pessoa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Mudou de congregação: deixa de ser maestro da anterior.
  UPDATE public.coral_configuracoes c SET maestro_id = NULL, updated_at = now()
  WHERE c.maestro_id = NEW.id AND c.congregacao_id <> NEW.congregacao_id;
  IF 'Maestro do Coral' = ANY(COALESCE(NEW.cargos_administrativos, '{}')) AND NEW.status = 'ativo' THEN
    INSERT INTO public.coral_configuracoes (congregacao_id, maestro_id) VALUES (NEW.congregacao_id, NEW.id)
    ON CONFLICT (congregacao_id) DO UPDATE SET maestro_id = EXCLUDED.maestro_id, updated_at = now();
    INSERT INTO public.coral_integrantes (congregacao_id, pessoa_id, funcao, ativo) VALUES (NEW.congregacao_id, NEW.id, 'Maestro', true)
    ON CONFLICT (congregacao_id, pessoa_id) DO UPDATE SET funcao = 'Maestro', ativo = true;
  ELSIF EXISTS (SELECT 1 FROM public.coral_configuracoes WHERE maestro_id = NEW.id) THEN
    -- Outra pessoa com o cargo assume; sem ninguém, o Coral fica sem maestro.
    UPDATE public.coral_configuracoes c SET updated_at = now(), maestro_id = (
      SELECT p.id FROM public.pessoas p WHERE p.congregacao_id = c.congregacao_id AND p.id <> NEW.id AND p.status = 'ativo'
        AND 'Maestro do Coral' = ANY(COALESCE(p.cargos_administrativos, '{}')) ORDER BY p.nome_completo LIMIT 1)
    WHERE c.maestro_id = NEW.id;
    UPDATE public.coral_integrantes SET funcao = 'Coralista' WHERE pessoa_id = NEW.id AND funcao = 'Maestro';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sincronizar_maestro_pessoa() FROM PUBLIC, anon, authenticated;

-- Guarda dos cargos: só secretaria e pastor alteram (inclusive pelo Portal).
CREATE OR REPLACE FUNCTION public.proteger_cargos_pessoa()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND (cardinality(COALESCE(NEW.cargos_eclesiasticos, '{}')) > 0 OR cardinality(COALESCE(NEW.cargos_administrativos, '{}')) > 0))
    OR (TG_OP = 'UPDATE' AND (NEW.cargos_eclesiasticos IS DISTINCT FROM OLD.cargos_eclesiasticos OR NEW.cargos_administrativos IS DISTINCT FROM OLD.cargos_administrativos)) THEN
    IF NOT public.pode_definir_cargos() THEN
      RAISE EXCEPTION 'Somente a secretaria ou o pastor podem alterar cargos.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.proteger_cargos_pessoa() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS proteger_cargos_pessoa ON public.pessoas;
CREATE TRIGGER proteger_cargos_pessoa BEFORE INSERT OR UPDATE OF cargos_eclesiasticos, cargos_administrativos ON public.pessoas
  FOR EACH ROW EXECUTE FUNCTION public.proteger_cargos_pessoa();
DROP TRIGGER IF EXISTS sincronizar_diaconato_pessoa ON public.pessoas;
CREATE TRIGGER sincronizar_diaconato_pessoa AFTER INSERT OR UPDATE OF cargos_eclesiasticos, status, congregacao_id ON public.pessoas
  FOR EACH ROW EXECUTE FUNCTION public.sincronizar_diaconato_pessoa();
DROP TRIGGER IF EXISTS sincronizar_maestro_pessoa ON public.pessoas;
CREATE TRIGGER sincronizar_maestro_pessoa AFTER INSERT OR UPDATE OF cargos_administrativos, status, congregacao_id ON public.pessoas
  FOR EACH ROW EXECUTE FUNCTION public.sincronizar_maestro_pessoa();

-- O maestro não é mais escolhido pela tela do Coral.
DO $$ BEGIN
  IF to_regprocedure('public.definir_maestro_coral(uuid,uuid)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.definir_maestro_coral(uuid, uuid) FROM authenticated;
  END IF;
END $$;

-- ------------------------------------------------- 4. líder do diaconato
CREATE OR REPLACE FUNCTION public.lidera_diaconato(p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.pessoas p WHERE p.id = public.get_current_member_person_id()
    AND p.congregacao_id = p_congregacao AND p.status = 'ativo' AND 'Líder do Diaconato' = ANY(COALESCE(p.cargos_administrativos, '{}')));
$$;
REVOKE ALL ON FUNCTION public.lidera_diaconato(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lidera_diaconato(uuid) TO authenticated;

-- Consultar: secretaria/pastor com a permissão ou o líder. Montar escalas e
-- funções: somente o Líder do Diaconato.
CREATE OR REPLACE FUNCTION public.diaconato_acesso(p_congregacao uuid, p_editar boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN p_editar THEN public.lidera_diaconato(p_congregacao)
    ELSE COALESCE(public.has_permission('diaconato.visualizar') AND (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()), false)
      OR public.lidera_diaconato(p_congregacao) END;
$$;

-- A equipe vem do cadastro: aqui o líder só registra informações da equipe.
CREATE OR REPLACE FUNCTION public.salvar_integrante_diaconato(p_congregacao uuid, p_pessoa uuid, p_classificacao text, p_observacoes text, p_ativo boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid;
BEGIN
  IF NOT public.diaconato_acesso(p_congregacao, true) THEN RAISE EXCEPTION 'Sem permissão para esta congregação'; END IF;
  UPDATE public.diaconato_integrantes SET observacoes = COALESCE(p_observacoes, ''), updated_at = now()
  WHERE congregacao_id = p_congregacao AND pessoa_id = p_pessoa RETURNING id INTO rid;
  IF rid IS NULL THEN RAISE EXCEPTION 'Sem permissão: a equipe é definida pelos cargos no cadastro de membros'; END IF;
  RETURN rid;
END $$;

-- ------------------------------------------------- 6. secretário do grupo
CREATE OR REPLACE FUNCTION public.secretaria_departamento(p_departamento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.departamento_lideranca l JOIN public.departamentos d ON d.id = l.departamento_id AND d.ativo
    WHERE l.departamento_id = p_departamento AND l.ativo AND l.funcao = 'Secretário(a)' AND l.pessoa_id = public.get_current_member_person_id());
$$;
REVOKE ALL ON FUNCTION public.secretaria_departamento(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secretaria_departamento(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.pessoa_visivel_para_lider(p_pessoa uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.get_current_member_person_id() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.louvor_integrantes i WHERE i.pessoa_id = p_pessoa AND public.lidera_louvor(i.congregacao_id))
    OR EXISTS (SELECT 1 FROM public.coral_integrantes i WHERE i.pessoa_id = p_pessoa AND public.lidera_coral(i.congregacao_id))
    OR EXISTS (SELECT 1 FROM public.ensino_matriculas m WHERE m.pessoa_id = p_pessoa AND public.lidera_turma(m.turma_id))
    OR EXISTS (SELECT 1 FROM public.pessoa_departamentos d WHERE d.pessoa_id = p_pessoa AND d.ativo
      AND (public.lidera_departamento(d.departamento_id) OR public.secretaria_departamento(d.departamento_id))));
$$;

CREATE OR REPLACE FUNCTION public.listar_pessoas_selecao(p_congregacao uuid DEFAULT NULL)
RETURNS TABLE (id uuid, congregacao_id uuid, nome_completo text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.congregacao_id, p.nome_completo, p.status::text FROM public.pessoas p
  WHERE p.status = 'ativo' AND (
    (public.has_permission('pessoas.visualizar') AND (p_congregacao IS NULL OR p.congregacao_id = p_congregacao)
      AND (public.is_global_user() OR p.congregacao_id = public.get_current_user_congregacao()))
    OR (p.congregacao_id = p_congregacao AND (public.lidera_louvor(p_congregacao) OR public.lidera_coral(p_congregacao)
      OR EXISTS (SELECT 1 FROM public.ensino_turmas t WHERE t.congregacao_id = p_congregacao AND public.lidera_turma(t.id))
      OR EXISTS (SELECT 1 FROM public.departamentos d WHERE d.congregacao_id = p_congregacao
        AND (public.lidera_departamento(d.id) OR public.secretaria_departamento(d.id)))))
  ) ORDER BY p.nome_completo LIMIT 2000;
$$;

CREATE OR REPLACE FUNCTION public.membros_departamento_secretario(p_departamento uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_resultado jsonb;
BEGIN
  IF NOT public.secretaria_departamento(p_departamento) THEN RAISE EXCEPTION 'Sem permissão para este grupo' USING ERRCODE = '42501'; END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nome_completo', p.nome_completo, 'nome_preferencial', p.nome_preferencial, 'foto_url', p.foto_url,
    'data_nascimento', p.data_nascimento, 'sexo', p.sexo, 'estado_civil', p.estado_civil, 'conjuge_convertido', p.conjuge_convertido,
    'cpf', p.cpf, 'rg', p.rg, 'telefone', p.telefone, 'whatsapp', p.whatsapp, 'email', p.email, 'cep', p.cep,
    'endereco', p.endereco, 'numero', p.numero, 'bairro', p.bairro, 'cidade', p.cidade, 'estado', p.estado,
    'dados_nao_aplicaveis', p.dados_nao_aplicaveis, 'funcao', m.funcao) ORDER BY p.nome_completo), '[]'::jsonb) INTO v_resultado
  FROM (SELECT DISTINCT ON (pd.pessoa_id) pd.pessoa_id, pd.funcao FROM public.pessoa_departamentos pd
        WHERE pd.departamento_id = p_departamento AND pd.ativo ORDER BY pd.pessoa_id, pd.created_at) m
  JOIN public.pessoas p ON p.id = m.pessoa_id AND p.status = 'ativo';
  RETURN v_resultado;
END $$;

CREATE OR REPLACE FUNCTION public.atualizar_dados_membro_departamento(p_departamento uuid, p_pessoa uuid, p_dados jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE nascimento date; flags text[];
BEGIN
  IF NOT public.secretaria_departamento(p_departamento) OR NOT EXISTS (SELECT 1 FROM public.pessoa_departamentos
    WHERE departamento_id = p_departamento AND pessoa_id = p_pessoa AND ativo) THEN
    RAISE EXCEPTION 'Sem permissão: edite somente membros do seu grupo' USING ERRCODE = '42501';
  END IF;
  IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR pg_column_size(p_dados) > 12000 THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
  nascimento := NULLIF(p_dados->>'data_nascimento', '')::date;
  IF nascimento > current_date OR nascimento < date '1900-01-01' THEN RAISE EXCEPTION 'Confira a data de nascimento'; END IF;
  IF length(COALESCE(p_dados->>'email', '')) > 254 OR (NULLIF(trim(p_dados->>'email'), '') IS NOT NULL AND (p_dados->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') THEN RAISE EXCEPTION 'Confira o e-mail'; END IF;
  IF length(COALESCE(p_dados->>'endereco', '')) > 300 OR length(COALESCE(p_dados->>'rg', '')) > 30 OR length(COALESCE(p_dados->>'cpf', '')) > 20 THEN RAISE EXCEPTION 'Confira o tamanho dos dados'; END IF;
  IF COALESCE(p_dados->>'sexo', '') NOT IN ('', 'masculino', 'feminino') THEN RAISE EXCEPTION 'Confira os dados pessoais'; END IF;
  SELECT COALESCE(array_agg(value), '{}') INTO flags FROM jsonb_array_elements_text(COALESCE(p_dados->'dados_nao_aplicaveis', '[]'));
  UPDATE public.pessoas SET data_nascimento = nascimento, sexo = NULLIF(p_dados->>'sexo', ''),
    cpf = NULLIF(trim(p_dados->>'cpf'), ''), rg = NULLIF(trim(p_dados->>'rg'), ''), telefone = NULLIF(trim(p_dados->>'telefone'), ''),
    whatsapp = NULLIF(trim(p_dados->>'whatsapp'), ''), email = NULLIF(trim(p_dados->>'email'), ''), cep = NULLIF(trim(p_dados->>'cep'), ''),
    endereco = NULLIF(trim(p_dados->>'endereco'), ''), numero = NULLIF(trim(p_dados->>'numero'), ''), bairro = NULLIF(trim(p_dados->>'bairro'), ''),
    cidade = NULLIF(trim(p_dados->>'cidade'), ''), estado = NULLIF(upper(trim(p_dados->>'estado')), ''), dados_nao_aplicaveis = flags
  WHERE id = p_pessoa;
END $$;

-- Inclui no grupo quem já está no cadastro da igreja (não cria pessoas).
CREATE OR REPLACE FUNCTION public.adicionar_membro_departamento(p_departamento uuid, p_pessoa uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.secretaria_departamento(p_departamento) THEN RAISE EXCEPTION 'Sem permissão para este grupo' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.pessoas p JOIN public.departamentos d ON d.id = p_departamento AND d.congregacao_id = p.congregacao_id
    WHERE p.id = p_pessoa AND p.status = 'ativo') THEN
    RAISE EXCEPTION 'Selecione uma pessoa ativa do cadastro desta congregação';
  END IF;
  UPDATE public.pessoa_departamentos SET ativo = true, data_saida = NULL WHERE departamento_id = p_departamento AND pessoa_id = p_pessoa;
  IF NOT FOUND THEN
    INSERT INTO public.pessoa_departamentos (pessoa_id, departamento_id, funcao, data_entrada, ativo)
    VALUES (p_pessoa, p_departamento, 'Membro', current_date, true);
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.membros_departamento_secretario(uuid), public.atualizar_dados_membro_departamento(uuid, uuid, jsonb),
  public.adicionar_membro_departamento(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.membros_departamento_secretario(uuid), public.atualizar_dados_membro_departamento(uuid, uuid, jsonb),
  public.adicionar_membro_departamento(uuid, uuid) TO authenticated;

-- Fotos dos membros do grupo para o secretário.
DROP POLICY IF EXISTS pessoas_fotos_secretario_grupo ON storage.objects;
CREATE POLICY pessoas_fotos_secretario_grupo ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'pessoas-fotos' AND EXISTS (SELECT 1 FROM public.pessoas p JOIN public.pessoa_departamentos pd ON pd.pessoa_id = p.id AND pd.ativo
    WHERE p.foto_url = name AND public.secretaria_departamento(pd.departamento_id)));

-- Lideranças do Portal: + Diaconato e secretários de departamento.
CREATE OR REPLACE FUNCTION public.minhas_liderancas()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH eu AS (SELECT public.get_current_member_person_id() AS pessoa)
  SELECT COALESCE(jsonb_agg(item ORDER BY item->>'tipo', item->>'nome'), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('tipo', 'louvor', 'id', i.congregacao_id, 'nome', 'Louvor', 'congregacao_id', i.congregacao_id, 'papel', 'Líder')
      FROM public.louvor_integrantes i, eu WHERE i.pessoa_id = eu.pessoa AND i.ativo AND i.funcao = 'Líder'
    UNION ALL
    SELECT jsonb_build_object('tipo', 'coral', 'id', c.congregacao_id, 'nome', 'Coral', 'congregacao_id', c.congregacao_id, 'papel', 'Maestro')
      FROM public.coral_configuracoes c, eu WHERE c.maestro_id = eu.pessoa
    UNION ALL
    SELECT jsonb_build_object('tipo', 'diaconato', 'id', p.congregacao_id, 'nome', 'Diaconato', 'congregacao_id', p.congregacao_id, 'papel', 'Líder')
      FROM public.pessoas p, eu WHERE p.id = eu.pessoa AND p.status = 'ativo' AND 'Líder do Diaconato' = ANY(COALESCE(p.cargos_administrativos, '{}'))
    UNION ALL
    SELECT jsonb_build_object('tipo', 'turma', 'id', t.id, 'nome', t.nome, 'congregacao_id', t.congregacao_id,
        'papel', CASE WHEN t.professor_pessoa_id = eu.pessoa THEN 'Professor(a)' ELSE 'Secretário(a)' END)
      FROM public.ensino_turmas t, eu WHERE eu.pessoa IN (t.professor_pessoa_id, t.secretario_pessoa_id) AND t.status IN ('planejada', 'ativa')
    UNION ALL
    SELECT jsonb_build_object('tipo', 'departamento', 'id', d.id, 'nome', d.nome, 'congregacao_id', d.congregacao_id, 'papel', l.funcao)
      FROM public.departamento_lideranca l JOIN public.departamentos d ON d.id = l.departamento_id AND d.ativo, eu
      WHERE l.pessoa_id = eu.pessoa AND l.ativo AND l.funcao IN ('Líder', 'Vice-líder', 'Secretário(a)')
  ) x(item) WHERE (SELECT pessoa FROM eu) IS NOT NULL;
$$;

-- ------------------------------------------------- 5. aba Grupos do Portal
CREATE OR REPLACE FUNCTION public.meus_grupos_portal()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE eu uuid := public.get_current_member_person_id(); v_diaconato jsonb; v_departamentos jsonb;
BEGIN
  IF eu IS NULL THEN RETURN jsonb_build_object('diaconato', NULL, 'departamentos', '[]'::jsonb); END IF;
  SELECT jsonb_build_object('classificacao', i.classificacao, 'escalas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('evento_id', e.id, 'titulo', e.titulo, 'data_inicio', e.data_inicio, 'dia_inteiro', e.dia_inteiro,
        'local', e.local, 'status', s.status, 'observacoes', s.observacoes,
        'funcoes', (SELECT jsonb_agg(jsonb_build_object('funcao', f.funcao, 'observacoes', f.observacoes) ORDER BY f.ordem)
                    FROM public.diaconato_funcoes f WHERE f.escala_id = s.id AND f.integrante_id = i.id)) ORDER BY e.data_inicio)
      FROM public.diaconato_escalas s JOIN public.agenda_eventos e ON e.id = s.evento_id
      WHERE e.congregacao_id = i.congregacao_id AND e.status <> 'cancelado' AND e.data_inicio >= now() - interval '1 day'
        AND e.data_inicio < now() + interval '90 days'
        AND EXISTS (SELECT 1 FROM public.diaconato_funcoes f WHERE f.escala_id = s.id AND f.integrante_id = i.id)), '[]'::jsonb))
  INTO v_diaconato
  FROM public.diaconato_integrantes i JOIN public.pessoas p ON p.id = i.pessoa_id AND p.congregacao_id = i.congregacao_id
  WHERE i.pessoa_id = eu AND i.ativo LIMIT 1;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'descricao', d.descricao, 'logo_path', d.logo_path,
      'funcao', x.funcao,
      'lideranca', COALESCE((SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.nome_preferencial, p.nome_completo), 'funcao', l.funcao) ORDER BY l.funcao, p.nome_completo)
        FROM public.departamento_lideranca l JOIN public.pessoas p ON p.id = l.pessoa_id WHERE l.departamento_id = d.id AND l.ativo), '[]'::jsonb))
      ORDER BY d.nome), '[]'::jsonb) INTO v_departamentos
  FROM (
    SELECT departamento_id, max(funcao) AS funcao FROM (
      SELECT pd.departamento_id, pd.funcao FROM public.pessoa_departamentos pd WHERE pd.pessoa_id = eu AND pd.ativo
      UNION ALL SELECT l.departamento_id, l.funcao FROM public.departamento_lideranca l WHERE l.pessoa_id = eu AND l.ativo
    ) v GROUP BY departamento_id
  ) x JOIN public.departamentos d ON d.id = x.departamento_id AND d.ativo;

  RETURN jsonb_build_object('diaconato', v_diaconato, 'departamentos', v_departamentos);
END $$;
REVOKE ALL ON FUNCTION public.meus_grupos_portal() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meus_grupos_portal() TO authenticated;

-- ------------------------------------------------- 7. lembrete dos dizimistas
CREATE OR REPLACE FUNCTION public.lembrar_dizimistas_do_mes(p_dia date DEFAULT (now() AT TIME ZONE 'America/Sao_Paulo')::date)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total integer; v_mes date := (date_trunc('month', p_dia) - interval '1 month')::date;
BEGIN
  INSERT INTO public.notificacoes_usuario (auth_user_id, titulo, mensagem, tipo, link_url, chave_unica)
  SELECT u.id, 'Conferir dizimistas do mês',
    'Início de mês: confira os dizimistas de ' || to_char(v_mes, 'MM/YYYY') || ' e gere o PDF da lista de dizimistas.',
    'aviso', '/dashboard/financeiro/relatorios?dizimistas=' || to_char(v_mes, 'YYYY-MM'),
    'dizimistas-' || to_char(v_mes, 'YYYY-MM') || '-' || u.id::text
  FROM public.usuarios_sistema u
  WHERE u.ativo AND u.role::text IN ('secretaria_geral', 'tesouraria_geral', 'tesouraria_congregacao')
  ON CONFLICT (chave_unica) DO NOTHING;
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END $$;
REVOKE ALL ON FUNCTION public.lembrar_dizimistas_do_mes(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lembrar_dizimistas_do_mes(date) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
-- Dia 1, às 9h de Brasília (12h UTC).
SELECT cron.schedule('lembrete-dizimistas-mes', '0 12 1 * *', 'SELECT public.lembrar_dizimistas_do_mes()');

NOTIFY pgrst, 'reload schema';
COMMIT;
