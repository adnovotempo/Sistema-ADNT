-- Cultos fixos da semana no site público (Agenda e página inicial).
-- A lista fica junto do conteúdo do site e é editada no painel, em Comunicação.
-- Cada item: { "dia": 0-6 (0 = domingo), "hora": "19:30", "titulo": "...", "congregacao_id": uuid ou null }.
-- Pode ser executado mais de uma vez.
BEGIN;

ALTER TABLE public.site_conteudo
  ADD COLUMN IF NOT EXISTS cultos_fixos jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.site_conteudo DROP CONSTRAINT IF EXISTS site_conteudo_cultos_fixos_check;
ALTER TABLE public.site_conteudo ADD CONSTRAINT site_conteudo_cultos_fixos_check
  CHECK (jsonb_typeof(cultos_fixos) = 'array');

COMMIT;

-- Atualiza o esquema da API para a coluna nova aparecer na hora.
NOTIFY pgrst, 'reload schema';
