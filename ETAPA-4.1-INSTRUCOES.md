# Etapa 4.1.1 — Melhorias no cadastro de Pessoas

O projeto preserva o módulo funcional de Pessoas e Famílias e acrescenta:

- máscaras e validação de CPF, RG, telefone, WhatsApp, e-mail e CEP;
- preenchimento automático de endereço pelo ViaCEP;
- foto da pessoa em bucket privado do Supabase Storage;
- visualização e substituição da foto no cadastro e na página de detalhes.

## Banco de dados

As três migrations anteriores foram preservadas e não devem ser executadas novamente. Se o módulo de Pessoas e Famílias já está funcionando, execute **somente o conteúdo** deste novo arquivo no SQL Editor:

```text
supabase/migrations/20260817230000_pessoas_fotos_storage.sql
```

Importante: abra o arquivo, copie todo o SQL existente dentro dele e cole no SQL Editor. Não cole apenas o caminho do arquivo.

Essa migration não recria nem altera as tabelas de Pessoas e Famílias. Ela cria o bucket privado `pessoas-fotos`, limita os arquivos a 5 MB (JPG, PNG ou WebP) e aplica permissões e escopo de congregação por RLS.

## CEP automático

Ao completar os oito dígitos do CEP, o sistema consulta o ViaCEP e preenche endereço, complemento (quando disponível), bairro, cidade e UF. O número continua sendo preenchido manualmente. Caso a consulta esteja indisponível, o endereço pode ser digitado normalmente.

## Executar o projeto

1. Mantenha no `.env` os valores de `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
2. No terminal, dentro da pasta do projeto, execute:

```bash
npm install
npm run dev
```

## Verificação

Os seguintes comandos foram executados na entrega:

```bash
npm run typecheck
npm run lint
npm run build
```

Os três concluíram sem erros.
