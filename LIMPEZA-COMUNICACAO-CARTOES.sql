-- LIMPEZA DE DADOS: Comunicação e Cartões de Membro
-- ATENÇÃO: apaga de forma definitiva, no banco usado pela produção e pela
-- homologação. Não há como desfazer. Execute uma única vez no SQL Editor.
--
-- O que apaga:
--   1. Todos os comunicados (módulo Comunicação, inclusive os de departamento).
--   2. Todos os cartões de membro; a numeração recomeça em ADNT-000001.
--   3. As notificações do sino geradas por esses comunicados e cartões.
-- O que NÃO apaga: pessoas, fotos, documentos, agenda e demais notificações.

BEGIN;

-- Quantidades antes da limpeza, para conferência.
SELECT
  (SELECT count(*) FROM public.comunicados) AS comunicados,
  (SELECT count(*) FROM public.cartoes_membro) AS cartoes,
  (SELECT count(*) FROM public.notificacoes_usuario
     WHERE chave_unica LIKE 'comunicado-%' OR chave_unica LIKE 'cartao-%') AS notificacoes;

DELETE FROM public.notificacoes_usuario
WHERE chave_unica LIKE 'comunicado-%' OR chave_unica LIKE 'cartao-%';

TRUNCATE public.comunicados;
TRUNCATE public.cartoes_membro RESTART IDENTITY;

COMMIT;
