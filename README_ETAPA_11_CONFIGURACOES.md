# Etapa 11 — Configurações, pesquisa geral, selects e logo SVG

## O que foi entregue

- Configurações administrativas em `/dashboard/configuracoes`.
- Acesso fixo a Configurações no rodapé da barra lateral e também no menu da conta.
- Edição do nome de exibição da própria conta.
- Cadastro de dados institucionais por congregação.
- Consulta das permissões ativas agrupadas por módulo.
- Pesquisa geral no cabeçalho, com atalho `Ctrl + K` (`Cmd + K` no macOS).
- Busca respeitando as permissões do usuário e o escopo da congregação.
- Estilização centralizada de todos os campos `select`.
- Logo oficial substituída pelo arquivo `public/Logo_AD_Novo_Tempo.svg`.
- Favicon atualizado para a mesma logo oficial.

## Banco de dados

Execute uma única vez a migration:

```text
supabase/migrations/20260818050000_configuracoes.sql
```

Ela cria a tabela `configuracoes_congregacao`, as políticas RLS e as permissões:

```text
configuracoes.visualizar
configuracoes.gerenciar
```

Conceda essas permissões somente aos usuários administrativos que devem consultar
ou alterar os dados institucionais. A página de Configurações continua disponível
para que qualquer usuário administrativo autorizado possa editar o próprio nome e
consultar sua segurança, mesmo sem acesso às configurações institucionais.

## Pesquisa geral

A busca pesquisa somente módulos para os quais o usuário possui permissão. As
consultas continuam protegidas pelas políticas RLS do Supabase. São pesquisados:

- pessoas e famílias;
- departamentos e grupos;
- turmas de ensino;
- patrimônio;
- agenda;
- comunicação;
- documentos;
- financeiro;
- repertório de louvor;
- pré-cadastros;
- cartões de membro por número;
- rotas de navegação do painel.

Digite pelo menos dois caracteres. Use as setas para navegar, `Enter` para abrir
e `Esc` para fechar.
