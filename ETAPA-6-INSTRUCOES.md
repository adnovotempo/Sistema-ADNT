# Etapa 6 — Financeiro, Departamentos e Grupos

Esta etapa acrescenta:

- entradas e saídas financeiras manuais;
- edição e cancelamento com preservação do histórico;
- relatórios por período, categoria, pessoa, tipo, origem, status e congregação;
- exportação CSV e impressão dos relatórios;
- departamentos com critérios de idade, sexo e estado civil;
- grupos independentes que podem misturar pessoas de diferentes departamentos;
- vínculos ativos com histórico de entrada e saída.

A integração Pix/Sicredi da etapa anterior foi preservada. Lançamentos vindos do
Portal do Membro continuam protegidos e não podem ser editados pelo formulário
manual.

## 1. Aplicar a migration uma única vez

Arquivo:

```text
supabase/migrations/20260818001000_financeiro_departamentos_grupos.sql
```

### Opção mais simples: SQL Editor do Supabase

1. Abra o projeto correto no Supabase.
2. Entre em **SQL Editor** e crie uma nova consulta.
3. Abra o arquivo acima no VS Code.
4. Copie **todo o conteúdo SQL do arquivo** e cole no editor.
5. Clique em **Run** uma única vez.

Importante: não cole apenas o caminho do arquivo no SQL Editor. O editor precisa
receber o conteúdo que começa com o comentário `/*` e os comandos SQL.

### Opção pela CLI, caso o projeto já esteja vinculado

```bash
npx supabase db push
```

## 2. Conceder permissões ao administrador

Substitua `UUID_DO_USUARIO_ADMIN` pelo UUID exibido em **Authentication > Users**
e execute uma vez no SQL Editor:

```sql
INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT
  'UUID_DO_USUARIO_ADMIN'::uuid,
  p.id,
  true
FROM public.permissoes p
WHERE p.codigo IN (
  'financeiro.visualizar',
  'financeiro.criar',
  'financeiro.editar',
  'financeiro.excluir',
  'relatorios.visualizar',
  'departamentos.visualizar',
  'departamentos.gerenciar',
  'grupos.visualizar',
  'grupos.gerenciar'
)
ON CONFLICT (usuario_id, permissao_id)
DO UPDATE SET permitido = EXCLUDED.permitido;
```

Depois, saia e entre novamente no painel para atualizar as permissões carregadas
na sessão.

## 3. O que a migration cria

- Campos de forma de pagamento, observações e autor no financeiro.
- Policies para criar e editar somente lançamentos manuais.
- Proteção contra edição de lançamentos Pix.
- Critérios configuráveis para departamentos.
- Um único departamento ativo por pessoa.
- Vários grupos ativos por pessoa.
- Funções atômicas para trocar o departamento e adicionar pessoas a grupos.
- Cinco departamentos iniciais para cada congregação ativa:
  - Crianças;
  - Adolescentes;
  - Jovens;
  - Irmãos;
  - Irmãs.

Nenhuma pessoa é classificada automaticamente. O administrador decide e registra
os vínculos; os critérios servem como orientação e podem ser editados.

## 4. Testes recomendados

1. Crie uma saída manual e confirme que ela reduz o saldo.
2. Crie uma entrada vinculada a uma pessoa.
3. Edite o lançamento manual.
4. Cancele-o e confirme que continua no histórico, sem entrar nos totais.
5. Abra Relatórios e filtre, por exemplo, Dízimo de julho de 2026.
6. Filtre por uma pessoa e exporte o CSV.
7. Cadastre ou edite um departamento e vincule uma pessoa.
8. Vincule a mesma pessoa a outro departamento e confirme que o anterior foi encerrado.
9. Cadastre dois grupos e vincule a mesma pessoa aos dois.
10. Confirme que nenhum lançamento Pix oferece botões de edição ou cancelamento.

## 5. Sicredi

Não é necessário alterar os segredos ou reimplantar as Edge Functions nesta
etapa. A ativação bancária real continuará posteriormente, conforme combinado.
