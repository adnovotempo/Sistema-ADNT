-- Ordem compartilhada por congregação, mantendo as políticas existentes da EBD.
ALTER TABLE public.ensino_turmas ADD COLUMN IF NOT EXISTS ordem integer NOT NULL DEFAULT 2147483647;
CREATE OR REPLACE FUNCTION public.reordenar_classes_ebd(p_congregacao uuid, p_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE total integer;
BEGIN
  IF NOT public.has_permission('ensino.gerenciar') OR NOT (public.is_global_user() OR p_congregacao = public.get_current_user_congregacao()) THEN
    RAISE EXCEPTION 'Sem permissão para esta congregação';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p_congregacao::text));
  SELECT count(*) INTO total FROM public.ensino_turmas WHERE congregacao_id = p_congregacao;
  IF p_ids IS NULL OR cardinality(p_ids) <> total OR (SELECT count(DISTINCT id) FROM unnest(p_ids) id) <> total
     OR EXISTS(SELECT 1 FROM unnest(p_ids) id WHERE NOT EXISTS(SELECT 1 FROM public.ensino_turmas t WHERE t.id = id AND t.congregacao_id = p_congregacao)) THEN
    RAISE EXCEPTION 'Lista de classes inválida ou desatualizada';
  END IF;
  UPDATE public.ensino_turmas t SET ordem = lista.pos::integer
    FROM unnest(p_ids) WITH ORDINALITY AS lista(id,pos)
    WHERE t.id = lista.id AND t.congregacao_id = p_congregacao;
END;
$$;
REVOKE ALL ON FUNCTION public.reordenar_classes_ebd(uuid,uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reordenar_classes_ebd(uuid,uuid[]) TO authenticated;
NOTIFY pgrst, 'reload schema';
