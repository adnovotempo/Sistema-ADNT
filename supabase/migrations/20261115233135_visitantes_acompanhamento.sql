BEGIN;
INSERT INTO public.permissoes(codigo,nome,descricao,modulo) VALUES
 ('visitantes.visualizar','Visualizar visitantes','Consultar visitantes encaminhados à secretaria','visitantes'),
 ('visitantes.gerenciar','Acompanhar visitantes','Registrar o contato e o retorno de visitantes','visitantes') ON CONFLICT(codigo) DO NOTHING;
INSERT INTO public.usuario_permissoes(usuario_id,permissao_id,permitido)
SELECT u.id,p.id,true FROM public.usuarios_sistema u CROSS JOIN public.permissoes p
WHERE u.ativo AND p.codigo IN ('visitantes.visualizar','visitantes.gerenciar') AND (u.role IN ('secretaria_geral','secretaria_congregacao')
 OR EXISTS(SELECT 1 FROM public.departamento_lideranca l WHERE l.pessoa_id=u.pessoa_id AND l.ativo AND l.funcao='Secretário(a)')
 OR EXISTS(SELECT 1 FROM public.pessoa_grupos l WHERE l.pessoa_id=u.pessoa_id AND l.ativo AND lower(l.funcao) IN ('secretário(a)','secretário','secretária')))
ON CONFLICT(usuario_id,permissao_id) DO NOTHING;

ALTER TABLE public.pre_cadastros_visitantes ADD COLUMN visita_em timestamptz,
 ADD COLUMN idade integer CHECK(idade BETWEEN 0 AND 120),
 ADD COLUMN contato_em timestamptz, ADD COLUMN contato_por uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX visitantes_lembrete ON public.pre_cadastros_visitantes(visita_em) WHERE contato_em IS NULL;

CREATE FUNCTION public.visitantes_destinatarios(p_visitante uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT DISTINCT u.id FROM public.pre_cadastros_visitantes v JOIN public.usuarios_sistema u ON u.ativo
 WHERE v.id=p_visitante AND (
 u.role='secretaria_geral'
 OR (u.role='secretaria_congregacao' AND u.congregacao_id=v.congregacao_id AND u.scope='congregation')
 OR (v.idade IS NOT NULL AND EXISTS(
  SELECT 1 FROM public.departamentos d WHERE d.ativo AND d.congregacao_id=v.congregacao_id
  AND (d.idade_minima IS NOT NULL OR d.idade_maxima IS NOT NULL)
  AND v.idade>=COALESCE(d.idade_minima,0) AND v.idade<=COALESCE(d.idade_maxima,120)
  AND (EXISTS(SELECT 1 FROM public.departamento_lideranca l WHERE l.departamento_id=d.id AND l.pessoa_id=u.pessoa_id AND l.ativo AND l.funcao='Secretário(a)')
   OR EXISTS(SELECT 1 FROM public.grupos g JOIN public.pessoa_grupos pg ON pg.grupo_id=g.id AND pg.ativo
     WHERE g.departamento_id=d.id AND g.ativo AND pg.pessoa_id=u.pessoa_id AND lower(pg.funcao) IN ('secretário(a)','secretário','secretária')))
 ))
 ) $$;
REVOKE ALL ON FUNCTION public.visitantes_destinatarios(uuid) FROM public,anon,authenticated;

CREATE FUNCTION public.visitante_acesso(p_visitante uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_permission('visitantes.visualizar') AND (
  (public.is_global_user() AND EXISTS(SELECT 1 FROM public.pre_cadastros_visitantes WHERE id=p_visitante))
  OR auth.uid() IN (SELECT public.visitantes_destinatarios(p_visitante))
 ) $$;
REVOKE ALL ON FUNCTION public.visitante_acesso(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.visitante_acesso(uuid) TO authenticated;
CREATE POLICY visitantes_destinados_leitura ON public.pre_cadastros_visitantes FOR SELECT TO authenticated USING(public.visitante_acesso(id));

CREATE FUNCTION public.registrar_visita(p_congregacao uuid,p_nome text,p_telefone text,p_endereco text,p_visita timestamptz,p_idade integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.congregacoes WHERE id=p_congregacao AND ativo) THEN RAISE EXCEPTION 'Link de visitantes inválido'; END IF;
 IF p_visita IS NULL OR p_visita>now()+interval '5 minutes' OR p_visita<now()-interval '366 days' THEN RAISE EXCEPTION 'Confira a data e o horário da visita'; END IF;
 IF p_idade IS NOT NULL AND p_idade NOT BETWEEN 0 AND 120 THEN RAISE EXCEPTION 'Confira a idade'; END IF;
 -- Evita duplicar o mesmo envio durante um culto e limita repetição por contato.
 IF EXISTS(SELECT 1 FROM public.pre_cadastros_visitantes WHERE congregacao_id=p_congregacao AND telefone=regexp_replace(p_telefone,'[^0-9]','','g') AND lower(nome)=lower(trim(p_nome)) AND created_at>now()-interval '10 minutes') THEN RETURN; END IF;
 INSERT INTO public.pre_cadastros_visitantes(congregacao_id,nome,telefone,endereco,visita_em,idade)
 VALUES(p_congregacao,trim(p_nome),regexp_replace(p_telefone,'[^0-9]','','g'),trim(p_endereco),p_visita,p_idade);
END $$;
REVOKE ALL ON FUNCTION public.registrar_visita(uuid,text,text,text,timestamptz,integer) FROM public;
GRANT EXECUTE ON FUNCTION public.registrar_visita(uuid,text,text,text,timestamptz,integer) TO anon,authenticated;

CREATE FUNCTION public.marcar_contato_visitante(p_visitante uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.visitante_acesso(p_visitante) OR NOT public.has_permission('visitantes.gerenciar') THEN RAISE EXCEPTION 'Sem permissão' USING ERRCODE='42501'; END IF;
 UPDATE public.pre_cadastros_visitantes SET contato_em=now(),contato_por=auth.uid() WHERE id=p_visitante AND contato_em IS NULL;
END $$;
REVOKE ALL ON FUNCTION public.marcar_contato_visitante(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.marcar_contato_visitante(uuid) TO authenticated;

CREATE FUNCTION public.processar_lembretes_visitantes() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE total integer;
BEGIN
 INSERT INTO public.notificacoes_usuario(auth_user_id,titulo,mensagem,tipo,link_url,chave_unica)
 SELECT recipient,'Acolhimento de visitante', 'Já se passaram 12 horas desde a visita de '||v.nome||'. Envie uma mensagem de acolhimento e convide para o próximo culto.',
 'aviso','/dashboard/visitantes?visitante='||v.id,'visitante-12h-'||v.id||'-'||recipient
 FROM public.pre_cadastros_visitantes v CROSS JOIN LATERAL public.visitantes_destinatarios(v.id) recipient
 WHERE v.visita_em<=now()-interval '12 hours' AND v.contato_em IS NULL
 AND EXISTS(SELECT 1 FROM public.usuario_permissoes up JOIN public.permissoes p ON p.id=up.permissao_id WHERE up.usuario_id=recipient AND p.codigo='visitantes.visualizar' AND up.permitido)
 ON CONFLICT(chave_unica) DO NOTHING;
 GET DIAGNOSTICS total=ROW_COUNT;
 RETURN total;
END $$;
REVOKE ALL ON FUNCTION public.processar_lembretes_visitantes() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.processar_lembretes_visitantes() TO service_role;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('visitantes-lembrete-12h','* * * * *','SELECT public.processar_lembretes_visitantes()');
NOTIFY pgrst,'reload schema';
COMMIT;
