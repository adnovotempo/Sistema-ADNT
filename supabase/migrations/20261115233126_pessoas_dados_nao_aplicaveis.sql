BEGIN;
ALTER TABLE public.pessoas ADD COLUMN dados_nao_aplicaveis text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.pessoas ADD CONSTRAINT pessoas_dados_nao_aplicaveis_validos CHECK (
 dados_nao_aplicaveis <@ ARRAY['foto_url','data_nascimento','sexo','estado_civil','conjuge_convertido','cpf','rg','contato','email','cep','endereco','numero','bairro','cidade','estado']::text[]
);
COMMENT ON COLUMN public.pessoas.dados_nao_aplicaveis IS 'Campos explicitamente declarados como não possui/não se aplica; não contam como pendência cadastral.';
NOTIFY pgrst,'reload schema';
COMMIT;
