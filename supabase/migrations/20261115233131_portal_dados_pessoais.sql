BEGIN;
CREATE FUNCTION public.atualizar_dados_proprios_membro(p_dados jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; nascimento date; flags text[];
BEGIN
 pid:=public.get_current_member_person_id();
 IF pid IS NULL THEN RAISE EXCEPTION 'Acesso de membro não encontrado' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR pg_column_size(p_dados)>12000 THEN RAISE EXCEPTION 'Dados inválidos'; END IF;
 nascimento:=NULLIF(p_dados->>'data_nascimento','')::date;
 IF nascimento>current_date OR nascimento<date '1900-01-01' THEN RAISE EXCEPTION 'Confira a data de nascimento'; END IF;
 IF length(COALESCE(p_dados->>'email',''))>254 OR (NULLIF(trim(p_dados->>'email'),'') IS NOT NULL AND (p_dados->>'email')!~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') THEN RAISE EXCEPTION 'Confira o e-mail'; END IF;
 IF length(COALESCE(p_dados->>'endereco',''))>300 OR length(COALESCE(p_dados->>'rg',''))>30 OR length(COALESCE(p_dados->>'cpf',''))>20 THEN RAISE EXCEPTION 'Confira o tamanho dos dados'; END IF;
 IF COALESCE(p_dados->>'sexo','') NOT IN ('','masculino','feminino') THEN RAISE EXCEPTION 'Confira os dados pessoais'; END IF;
 SELECT COALESCE(array_agg(value),'{}') INTO flags FROM jsonb_array_elements_text(COALESCE(p_dados->'dados_nao_aplicaveis','[]'));
 UPDATE public.pessoas SET data_nascimento=nascimento,sexo=NULLIF(p_dados->>'sexo',''),
  cpf=NULLIF(trim(p_dados->>'cpf'),''),rg=NULLIF(trim(p_dados->>'rg'),''),telefone=NULLIF(trim(p_dados->>'telefone'),''),whatsapp=NULLIF(trim(p_dados->>'whatsapp'),''),email=NULLIF(trim(p_dados->>'email'),''),
  cep=NULLIF(trim(p_dados->>'cep'),''),endereco=NULLIF(trim(p_dados->>'endereco'),''),numero=NULLIF(trim(p_dados->>'numero'),''),bairro=NULLIF(trim(p_dados->>'bairro'),''),cidade=NULLIF(trim(p_dados->>'cidade'),''),estado=NULLIF(upper(trim(p_dados->>'estado')),''),dados_nao_aplicaveis=flags
 WHERE id=pid;
END $$;
REVOKE ALL ON FUNCTION public.atualizar_dados_proprios_membro(jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.atualizar_dados_proprios_membro(jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
