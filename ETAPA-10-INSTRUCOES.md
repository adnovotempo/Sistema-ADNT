# Etapa 10 — Comunicação e Documentos

Esta etapa acrescenta dois módulos ao projeto existente, sem recriar ou alterar
as migrations anteriores:

- **Comunicação:** comunicados gerais ou segmentados por departamento e grupo;
- **Documentos:** repositório privado com upload, filtros, validade e download seguro.

## 1. Aplicar a migration

No Supabase, abra o **SQL Editor**, cole todo o conteúdo deste arquivo e execute
uma única vez:

```text
supabase/migrations/20260818040000_comunicacao_documentos.sql
```

A migration cria:

- tabela `comunicados`;
- tabela `documentos`;
- bucket privado `documentos-igreja`;
- RLS e políticas por congregação;
- permissões `comunicacao.visualizar` e `comunicacao.gerenciar`;
- função segura `listar_comunicados_membro`.

## 2. Conceder permissões

Substitua `UUID_DO_USUARIO_ADMINISTRATIVO` pelo UUID do usuário no Supabase
Authentication. Não use o UUID da tabela `pessoas`.

```sql
INSERT INTO public.usuario_permissoes (usuario_id, permissao_id)
SELECT
  'UUID_DO_USUARIO_ADMINISTRATIVO'::uuid,
  permissao.id
FROM public.permissoes permissao
WHERE permissao.codigo IN (
  'comunicacao.visualizar',
  'comunicacao.gerenciar',
  'documentos.visualizar',
  'documentos.gerenciar'
)
ON CONFLICT (usuario_id, permissao_id) DO NOTHING;
```

Para preencher as opções de departamento e grupo nos formulários, o mesmo
usuário também deve ter:

```text
departamentos.visualizar
grupos.visualizar
```

Depois de alterar permissões, saia do painel e entre novamente.

## 3. Comunicação

Rotas administrativas:

```text
/dashboard/comunicacao
/dashboard/comunicacao/novo
/dashboard/comunicacao/:id/editar
```

Recursos disponíveis:

- tipos Informativo, Aviso, Urgente e Celebração;
- publicação imediata ou agendada;
- expiração opcional;
- comunicados fixados;
- link complementar opcional;
- público de toda a congregação, departamento ou grupo;
- arquivamento sem apagar o histórico;
- comunicados ativos no Dashboard administrativo.

O Portal do Membro chama `listar_comunicados_membro`. O banco identifica a
pessoa vinculada ao usuário autenticado e devolve somente comunicados:

- da congregação dessa pessoa;
- destinados a toda a congregação; ou
- destinados ao departamento/grupo ativo ao qual a pessoa pertence;
- ativos, já publicados e ainda não expirados.

O navegador não escolhe nem informa o UUID da pessoa para essa consulta.

## 4. Documentos

Rotas administrativas:

```text
/dashboard/documentos
/dashboard/documentos/novo
/dashboard/documentos/:id/editar
```

O bucket `documentos-igreja` é privado. São aceitos arquivos de até **20 MB**:

```text
PDF
Word (.doc e .docx)
Excel (.xls e .xlsx)
JPG, PNG e WebP
TXT
```

O caminho de cada arquivo começa com o UUID da congregação. As policies de
Storage exigem `documentos.visualizar` para leitura e `documentos.gerenciar`
para upload, substituição ou remoção.

O botão de download gera um link temporário assinado por apenas 60 segundos.
Não existe URL pública permanente para os documentos.

O cadastro oferece:

- título, categoria, número ou referência;
- descrição;
- data do documento e validade;
- vínculo opcional com departamento ou grupo;
- substituição segura do arquivo;
- situação ativo ou arquivado;
- filtros por categoria, congregação, situação e validade.

## 5. Testes sugeridos

1. Cadastre um comunicado para toda a congregação.
2. Entre no Portal do Membro e confirme a exibição.
3. Cadastre outro comunicado para um departamento.
4. Confirme que um membro fora desse departamento não recebe o aviso.
5. Agende um comunicado para o futuro e confirme que ele ainda não aparece.
6. Envie um PDF no módulo Documentos.
7. Faça o download com um usuário autorizado.
8. Confirme que um usuário sem `documentos.visualizar` não acessa a rota nem o arquivo.
9. Substitua o arquivo de um documento e confirme o download da nova versão.
10. Arquive um comunicado e um documento e confirme que ambos permanecem no histórico.

## 6. Preservações

- Nenhuma migration anterior foi alterada.
- Nenhum comunicado ou documento fictício foi inserido.
- Pessoas, Famílias, Departamentos, Grupos, Ensino, Financeiro, Patrimônio e Agenda foram preservados.
- O fluxo Pix/Sicredi e as Edge Functions não foram modificados.
- A identidade laranja `#EC5727` e a logo oficial foram preservadas.
