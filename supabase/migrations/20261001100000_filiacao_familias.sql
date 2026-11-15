BEGIN;
ALTER TABLE public.pessoas ADD COLUMN pai_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
 ADD COLUMN mae_id uuid REFERENCES public.pessoas(id) ON DELETE SET NULL,
 ADD CONSTRAINT filiacao_distinta CHECK (pai_id IS DISTINCT FROM id AND mae_id IS DISTINCT FROM id AND (pai_id IS NULL OR mae_id IS NULL OR pai_id<>mae_id));
CREATE INDEX pessoas_pai_idx ON public.pessoas(pai_id);
CREATE INDEX pessoas_mae_idx ON public.pessoas(mae_id);

-- Verifica também gravações fora do formulário e impede ciclos na árvore.
CREATE FUNCTION public.validar_filiacao() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(610011000);
 IF auth.uid() IS NOT NULL AND NOT public.is_global_user() AND EXISTS(SELECT 1 FROM public.pessoas WHERE id IN(NEW.pai_id,NEW.mae_id) AND congregacao_id IS DISTINCT FROM public.get_current_user_congregacao()) THEN RAISE EXCEPTION 'Filiação fora do escopo permitido.' USING ERRCODE='42501'; END IF;
 IF NEW.pai_id=NEW.conjuge_id OR NEW.mae_id=NEW.conjuge_id THEN RAISE EXCEPTION 'Cônjuge não pode ser pai ou mãe.'; END IF;
 IF EXISTS(WITH RECURSIVE ancestrais AS (
 SELECT id,pai_id,mae_id FROM public.pessoas WHERE id IN (NEW.pai_id,NEW.mae_id)
 UNION SELECT p.id,p.pai_id,p.mae_id FROM public.pessoas p JOIN ancestrais a ON p.id IN(a.pai_id,a.mae_id)
 ) SELECT 1 FROM ancestrais WHERE id=NEW.id) THEN RAISE EXCEPTION 'Este vínculo criaria um ciclo de filiação.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validar_filiacao BEFORE INSERT OR UPDATE OF pai_id,mae_id ON public.pessoas FOR EACH ROW EXECUTE FUNCTION public.validar_filiacao();
REVOKE ALL ON FUNCTION public.validar_filiacao() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.salvar_filiacao_familia(p_pessoa uuid,p_pai uuid,p_mae uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.pessoas%ROWTYPE; r public.pessoas%ROWTYPE; ids uuid[]; f uuid; familias uuid[]; papel text;
BEGIN
 IF NOT public.has_permission('pessoas.editar') THEN RAISE EXCEPTION 'Permissão insuficiente.' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(610011000);
 SELECT * INTO v FROM public.pessoas WHERE id=p_pessoa FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pessoa não encontrada.'; END IF;
 ids:=array_remove(ARRAY[p_pessoa,p_pai,p_mae,v.conjuge_id],NULL);
 IF EXISTS(SELECT 1 FROM unnest(ids) u(id) LEFT JOIN public.pessoas p ON p.id=u.id WHERE p.id IS NULL OR (NOT public.is_global_user() AND p.congregacao_id IS DISTINCT FROM public.get_current_user_congregacao())) THEN RAISE EXCEPTION 'Vínculo fora do escopo permitido.' USING ERRCODE='42501'; END IF;
 IF p_pai=v.conjuge_id OR p_mae=v.conjuge_id THEN RAISE EXCEPTION 'Cônjuge não pode ser pai ou mãe.'; END IF;
 UPDATE public.pessoas SET pai_id=p_pai,mae_id=p_mae WHERE id=p_pessoa;
 -- Uma pessoa casada mantém seu próprio núcleo; sua filiação permanece registrada.
 IF v.conjuge_id IS NOT NULL THEN ids:=ARRAY[p_pessoa,v.conjuge_id];
 ELSE ids:=array_remove(ARRAY[p_pessoa,p_pai,p_mae],NULL); END IF;
 IF cardinality(ids)=1 THEN RETURN v.familia_id; END IF;
 SELECT array_agg(DISTINCT familia_id) FILTER(WHERE familia_id IS NOT NULL) INTO familias FROM public.pessoas WHERE id=ANY(ids);
 IF cardinality(familias)>1 THEN RAISE EXCEPTION 'Os membros já pertencem a famílias diferentes. Revise os vínculos em Famílias antes de unir este núcleo.'; END IF;
 f:=familias[1];
 IF f IS NULL THEN INSERT INTO public.familias(nome) VALUES ('Família de '||v.nome_completo) RETURNING id INTO f; END IF;
 FOR r IN SELECT * FROM public.pessoas WHERE id=ANY(ids) ORDER BY id FOR UPDATE LOOP
  papel:=CASE WHEN v.conjuge_id IS NOT NULL THEN CASE r.sexo WHEN 'masculino' THEN 'pai' WHEN 'feminino' THEN 'mae' END
  WHEN r.id=p_pai THEN 'pai' WHEN r.id=p_mae THEN 'mae' ELSE 'filho' END;
  IF papel IN ('pai','mae') AND EXISTS(SELECT 1 FROM public.pessoas p WHERE p.familia_id=f AND p.papel_familia=papel AND p.id<>r.id) THEN
   RAISE EXCEPTION 'A família já possui este papel. Revise o pai ou a mãe em Famílias.';
  END IF;
  UPDATE public.pessoas SET familia_id=f,papel_familia=papel WHERE id=r.id;
 END LOOP;
 RETURN f;
END $$;
REVOKE ALL ON FUNCTION public.salvar_filiacao_familia(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.salvar_filiacao_familia(uuid,uuid,uuid) TO authenticated;
-- Cônjuge e filiação são consistentes entre si, inclusive quando há conflitos de família.
CREATE FUNCTION public.salvar_relacoes_familia(p_pessoa uuid,p_estado_civil text,p_convertido boolean,p_conjuge uuid,p_pai uuid,p_mae uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(610011000);
 PERFORM public.salvar_vinculo_conjuge(p_pessoa,p_estado_civil,p_convertido,p_conjuge);
 PERFORM public.salvar_filiacao_familia(p_pessoa,p_pai,p_mae);
END $$;
REVOKE ALL ON FUNCTION public.salvar_relacoes_familia(uuid,text,boolean,uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.salvar_relacoes_familia(uuid,text,boolean,uuid,uuid,uuid) TO authenticated;
COMMIT;
