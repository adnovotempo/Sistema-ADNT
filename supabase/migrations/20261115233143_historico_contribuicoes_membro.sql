-- Histórico individual: Pix do portal e entradas atribuídas à pessoa no Financeiro.
-- Não amplia acesso direto às tabelas financeiras nem altera pagamentos.
BEGIN;
CREATE FUNCTION public.listar_historico_contribuicoes_membro(p_limite integer DEFAULT 200,p_offset integer DEFAULT 0)
RETURNS TABLE(id text,origem text,tipo text,categoria text,valor numeric,status text,data timestamptz,data_lancamento date,expira_em timestamptz,pix_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH membro AS (SELECT public.get_current_member_person_id() AS pessoa_id),historico AS (
  SELECT 'pix:'||p.id::text AS id,'pix'::text AS origem,p.tipo::text AS tipo,NULL::text AS categoria,
   COALESCE(p.valor_recebido,p.valor_solicitado) AS valor,
   CASE WHEN EXISTS(SELECT 1 FROM public.lancamentos_financeiros f WHERE f.contribuicao_pix_id=p.id AND f.pessoa_id=m.pessoa_id AND f.status='cancelado') THEN 'cancelado' ELSE p.status::text END AS status,
   COALESCE(p.pago_em,p.created_at) AS data,NULL::date AS data_lancamento,p.expira_em,CASE WHEN p.membro_auth_user_id=auth.uid() THEN p.id ELSE NULL::uuid END AS pix_id
  FROM public.contribuicoes_pix p JOIN membro m ON p.pessoa_id=m.pessoa_id
  UNION ALL
  SELECT 'financeiro:'||f.id::text,'lancamento',
   CASE WHEN translate(lower(trim(f.categoria)),'áàâãéêíóôõúç','aaaaeeiooouc') IN ('dizimo','dizimos') THEN 'dizimo'
   WHEN translate(lower(trim(f.categoria)),'áàâãéêíóôõúç','aaaaeeiooouc') IN ('oferta','ofertas') THEN 'oferta' ELSE 'contribuicao' END,
   f.categoria,f.valor,CASE WHEN f.status='confirmado' THEN 'pago' ELSE 'cancelado' END,
   f.data_lancamento::timestamp AT TIME ZONE 'America/Sao_Paulo',f.data_lancamento,NULL::timestamptz,NULL::uuid
  FROM public.lancamentos_financeiros f JOIN membro m ON f.pessoa_id=m.pessoa_id
  WHERE f.tipo='entrada'
   AND NOT EXISTS(SELECT 1 FROM public.contribuicoes_pix p WHERE p.id=f.contribuicao_pix_id AND p.pessoa_id=m.pessoa_id)
 )
 SELECT h.* FROM historico h ORDER BY h.data DESC,h.id DESC
 LIMIT LEAST(GREATEST(COALESCE(p_limite,200),1),200) OFFSET GREATEST(COALESCE(p_offset,0),0);
$$;
REVOKE ALL ON FUNCTION public.listar_historico_contribuicoes_membro(integer,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.listar_historico_contribuicoes_membro(integer,integer) TO authenticated;
CREATE INDEX IF NOT EXISTS lancamentos_financeiros_historico_pessoa ON public.lancamentos_financeiros(pessoa_id,data_lancamento DESC,id) WHERE tipo='entrada';
NOTIFY pgrst,'reload schema';
COMMIT;
