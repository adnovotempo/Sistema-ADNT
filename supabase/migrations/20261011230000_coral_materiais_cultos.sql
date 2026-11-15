-- Partituras privadas, áudio por naipe e avisos de culto. Preserva dados anteriores.
BEGIN;
ALTER TABLE public.coral_hinos
  ADD COLUMN partitura_path text,
  ADD COLUMN partitura_nome text,
  ADD CONSTRAINT coral_partitura_path_check CHECK (
    partitura_path IS NULL OR (
      split_part(partitura_path, '/', 1) = congregacao_id::text
      AND split_part(partitura_path, '/', 2) = id::text
      AND partitura_path LIKE '%.pdf'
    )
  );
ALTER TABLE public.coral_ensaios ADD COLUMN tipo text NOT NULL DEFAULT 'ensaio'
  CHECK (tipo IN ('ensaio', 'culto'));

CREATE TABLE public.coral_hino_audios (
  hino_id uuid NOT NULL REFERENCES public.coral_hinos(id) ON DELETE CASCADE,
  naipe text NOT NULL CHECK (naipe IN ('Soprano','Contralto','Tenor','Baixo','Instrumental','Outro')),
  arquivo_path text NOT NULL,
  arquivo_nome text NOT NULL CHECK (length(trim(arquivo_nome)) > 0),
  PRIMARY KEY (hino_id, naipe),
  CHECK (split_part(arquivo_path, '/', 2) = hino_id::text)
);
ALTER TABLE public.coral_hino_audios ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.coral_hino_audios FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coral_hino_audios TO authenticated;

CREATE FUNCTION public.coral_pode_gerenciar(p_congregacao uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_permission('coral.gerenciar') AND
    (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao());
$$;
CREATE FUNCTION public.coral_pode_ler_audio(p_hino uuid, p_naipe text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.coral_hinos h WHERE h.id = p_hino AND (
    ((public.has_permission('coral.visualizar') OR public.has_permission('coral.gerenciar'))
      AND (public.is_global_user() OR h.congregacao_id = public.get_current_user_congregacao()))
    OR (h.ativo AND EXISTS (SELECT 1 FROM public.coral_integrantes ci
      WHERE ci.congregacao_id = h.congregacao_id AND ci.ativo
      AND ci.pessoa_id = public.get_current_member_person_id() AND ci.naipe = p_naipe))
  ));
$$;
REVOKE ALL ON FUNCTION public.coral_pode_gerenciar(uuid), public.coral_pode_ler_audio(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.coral_pode_gerenciar(uuid), public.coral_pode_ler_audio(uuid,text) TO authenticated;
CREATE POLICY coral_audio_select ON public.coral_hino_audios FOR SELECT TO authenticated
  USING (public.coral_pode_ler_audio(hino_id, naipe));
CREATE POLICY coral_audio_manage ON public.coral_hino_audios FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.coral_hinos h WHERE h.id = hino_id AND public.coral_pode_gerenciar(h.congregacao_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.coral_hinos h WHERE h.id = hino_id
    AND public.coral_pode_gerenciar(h.congregacao_id)
    AND split_part(arquivo_path, '/', 1) = h.congregacao_id::text));

INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('coral-materiais','coral-materiais',false,31457280,
  ARRAY['application/pdf','audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/webm','audio/wav','audio/opus'])
ON CONFLICT (id) DO UPDATE SET public=false, file_size_limit=EXCLUDED.file_size_limit, allowed_mime_types=EXCLUDED.allowed_mime_types;

CREATE FUNCTION public.coral_pode_gravar_arquivo(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.congregacoes c
    WHERE c.id::text = split_part(p_path,'/',1) AND public.coral_pode_gerenciar(c.id))
    AND split_part(p_path,'/',2) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;
CREATE FUNCTION public.coral_pode_ler_arquivo(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.coral_pode_gravar_arquivo(p_path) OR
    EXISTS (SELECT 1 FROM public.coral_hinos h WHERE h.partitura_path = p_path AND (
      (public.has_permission('coral.visualizar') AND (public.is_global_user() OR h.congregacao_id = public.get_current_user_congregacao()))
      OR (h.ativo AND public.is_current_member_in_coral(h.congregacao_id)))) OR
    EXISTS (SELECT 1 FROM public.coral_hino_audios a WHERE a.arquivo_path = p_path AND public.coral_pode_ler_audio(a.hino_id,a.naipe));
$$;
REVOKE ALL ON FUNCTION public.coral_pode_gravar_arquivo(text), public.coral_pode_ler_arquivo(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.coral_pode_gravar_arquivo(text), public.coral_pode_ler_arquivo(text) TO authenticated;
CREATE POLICY coral_material_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='coral-materiais' AND public.coral_pode_ler_arquivo(name));
CREATE POLICY coral_material_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id='coral-materiais' AND public.coral_pode_gravar_arquivo(name));
CREATE POLICY coral_material_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id='coral-materiais' AND public.coral_pode_gravar_arquivo(name));
-- Sem UPDATE de objetos: cada novo anexo tem nome único, sem sobrescrever outro material.

CREATE FUNCTION public.salvar_hino_coral(p_dados jsonb, p_audios jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_id uuid := (p_dados->>'id')::uuid; v_congregacao uuid := (p_dados->>'congregacao_id')::uuid;
BEGIN
  IF NOT public.coral_pode_gerenciar(v_congregacao) THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
  IF jsonb_typeof(p_audios) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Lista de áudios inválida'; END IF;
  IF EXISTS (SELECT 1 FROM public.coral_hinos WHERE id=v_id AND congregacao_id<>v_congregacao) THEN
    RAISE EXCEPTION 'Congregação incompatível' USING ERRCODE='42501';
  END IF;
  INSERT INTO public.coral_hinos (id,congregacao_id,titulo,autor,tom,letra,observacoes,partitura_path,partitura_nome)
  VALUES(v_id,v_congregacao,trim(p_dados->>'titulo'),nullif(p_dados->>'autor',''),nullif(p_dados->>'tom',''),
    nullif(p_dados->>'letra',''),nullif(p_dados->>'observacoes',''),nullif(p_dados->>'partitura_path',''),nullif(p_dados->>'partitura_nome',''))
  ON CONFLICT (id) DO UPDATE SET titulo=EXCLUDED.titulo, autor=EXCLUDED.autor, tom=EXCLUDED.tom,
    letra=EXCLUDED.letra,observacoes=EXCLUDED.observacoes,partitura_path=EXCLUDED.partitura_path,partitura_nome=EXCLUDED.partitura_nome;
  DELETE FROM public.coral_hino_audios WHERE hino_id=v_id;
  INSERT INTO public.coral_hino_audios(hino_id,naipe,arquivo_path,arquivo_nome)
    SELECT v_id,a.naipe,a.arquivo_path,a.arquivo_nome
    FROM jsonb_to_recordset(p_audios) AS a(naipe text,arquivo_path text,arquivo_nome text);
  RETURN v_id;
END;
$$;
CREATE FUNCTION public.agendar_evento_coral(p_dados jsonb, p_hino_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_evento public.coral_ensaios; v_congregacao uuid := (p_dados->>'congregacao_id')::uuid;
BEGIN
  IF NOT public.coral_pode_gerenciar(v_congregacao) THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
  IF coalesce(cardinality(p_hino_ids),0)=0 THEN RAISE EXCEPTION 'Selecione ao menos um hino'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(p_hino_ids) i WHERE NOT EXISTS
    (SELECT 1 FROM public.coral_hinos h WHERE h.id=i AND h.congregacao_id=v_congregacao AND h.ativo)) THEN
    RAISE EXCEPTION 'Hino inválido para a congregação';
  END IF;
  INSERT INTO public.coral_ensaios(congregacao_id,tipo,titulo,inicio,fim,local,observacoes)
  VALUES(v_congregacao,p_dados->>'tipo',p_dados->>'titulo',(p_dados->>'inicio')::timestamptz,
    nullif(p_dados->>'fim','')::timestamptz,nullif(p_dados->>'local',''),nullif(p_dados->>'observacoes','')) RETURNING * INTO v_evento;
  INSERT INTO public.coral_ensaio_hinos(ensaio_id,hino_id,ordem)
    SELECT v_evento.id,i,(n-1)::integer FROM unnest(p_hino_ids) WITH ORDINALITY AS h(i,n);
  RETURN to_jsonb(v_evento);
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_hino_coral(jsonb,jsonb), public.agendar_evento_coral(jsonb,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_hino_coral(jsonb,jsonb), public.agendar_evento_coral(jsonb,uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.enfileirar_notificacoes_ensaio_coral(p_ensaio_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_evento public.coral_ensaios%ROWTYPE; v_count integer; v_hinos text;
BEGIN
  SELECT * INTO v_evento FROM public.coral_ensaios WHERE id=p_ensaio_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Encontro não encontrado'; END IF;
  IF NOT public.coral_pode_gerenciar(v_evento.congregacao_id) THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
  IF v_evento.status<>'agendado' THEN RAISE EXCEPTION 'Encontro não está agendado'; END IF;
  SELECT string_agg(h.titulo, ', ' ORDER BY eh.ordem,eh.created_at) INTO v_hinos
    FROM public.coral_ensaio_hinos eh JOIN public.coral_hinos h ON h.id=eh.hino_id WHERE eh.ensaio_id=p_ensaio_id;
  IF v_hinos IS NULL THEN RAISE EXCEPTION 'Vincule ao menos um hino antes de enviar'; END IF;
  INSERT INTO public.notificacoes_usuario(auth_user_id,titulo,mensagem,tipo,link_url,chave_unica)
  SELECT pm.auth_user_id,CASE WHEN v_evento.tipo='culto' THEN 'Coral no culto' ELSE 'Ensaio do Coral' END,
    v_evento.titulo||' — '||to_char(v_evento.inicio AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY HH24:MI')||
    E'\nHinos: '||v_hinos||coalesce(E'\n'||v_evento.observacoes,'')||E'\nVeja a partitura e o áudio do seu naipe no Portal do Membro.',
    'aviso','/membro?aba=canal&canal=coral','coral-ensaio-'||v_evento.id::text||'-'||pm.auth_user_id::text
  FROM public.coral_integrantes ci JOIN public.portal_membros pm ON pm.pessoa_id=ci.pessoa_id AND pm.ativo
  WHERE ci.congregacao_id=v_evento.congregacao_id AND ci.ativo
  ON CONFLICT(chave_unica) DO UPDATE SET titulo=EXCLUDED.titulo,mensagem=EXCLUDED.mensagem,
    link_url=EXCLUDED.link_url,lida_em=NULL,push_enviado_em=NULL,created_at=now();
  GET DIAGNOSTICS v_count=ROW_COUNT;
  UPDATE public.coral_ensaios SET comunicado_enviado_em=now() WHERE id=p_ensaio_id;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.enfileirar_notificacoes_ensaio_coral(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_notificacoes_ensaio_coral(uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
