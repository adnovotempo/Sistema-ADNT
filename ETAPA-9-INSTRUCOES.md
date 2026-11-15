# Etapa 9 — Agenda administrativa e pública

Esta etapa acrescenta:

- calendário mensal no painel administrativo;
- cadastro e edição de cultos, reuniões, ensaios, estudos e eventos;
- programações de dia inteiro ou com horário definido;
- vínculo opcional com departamento, grupo e pessoa responsável;
- eventos internos ou publicados no site;
- destaque para programações especiais;
- cancelamento com preservação do evento no histórico;
- página pública `/agenda` carregada diretamente do Supabase;
- próximos eventos reais no Dashboard administrativo.

Nenhum evento fictício é criado automaticamente.

## 1. Aplicar a migration uma única vez

Arquivo:

```text
supabase/migrations/20260818030000_agenda.sql
```

### Pelo SQL Editor do Supabase

1. Abra o projeto correto no Supabase.
2. Entre em **SQL Editor** e crie uma nova consulta.
3. Abra o arquivo da migration acima no VS Code.
4. Copie **todo o conteúdo SQL do arquivo**.
5. Cole no SQL Editor e clique em **Run** uma única vez.

Não cole somente o caminho ou o nome do arquivo.

### Pela CLI, caso o projeto já esteja vinculado

```bash
npx supabase db push
```

## 2. Conceder permissões ao administrador

Substitua `UUID_DO_USUARIO_ADMIN` pelo UUID exibido em **Authentication > Users**
e execute no SQL Editor:

```sql
INSERT INTO public.usuario_permissoes (usuario_id, permissao_id, permitido)
SELECT
  'UUID_DO_USUARIO_ADMIN'::uuid,
  p.id,
  true
FROM public.permissoes p
WHERE p.codigo IN (
  'agenda.visualizar',
  'agenda.gerenciar',
  'pessoas.visualizar',
  'departamentos.visualizar',
  'grupos.visualizar'
)
ON CONFLICT (usuario_id, permissao_id)
DO UPDATE SET permitido = EXCLUDED.permitido;
```

As três permissões de visualização adicionais permitem escolher responsável,
departamento e grupo no formulário do evento.

Depois, saia e entre novamente no painel para atualizar as permissões da sessão.

## 3. Agenda administrativa

Acesse **Dashboard > Agenda**. O calendário permite:

- navegar entre os meses;
- filtrar por congregação, tipo, situação e texto;
- visualizar todos os eventos do período;
- cadastrar e editar eventos;
- cancelar sem apagar o histórico;
- definir se o evento deve aparecer no site;
- marcar programações importantes como destaque.

Os tipos disponíveis são:

- Culto;
- Reunião;
- Ensaio;
- Ensino;
- Evento especial;
- Atendimento;
- Outro.

## 4. Agenda pública

A página pública continua no endereço:

```text
/agenda
```

Ela mostra apenas eventos que estejam:

- com situação **Agendado**;
- marcados como **Publicar no site**;
- dentro do período futuro consultado;
- vinculados a uma congregação ativa.

Observações internas, responsável, departamento, grupo e dados administrativos
não são enviados para visitantes. A consulta pública retorna somente os campos
seguros necessários para apresentar a programação.

## 5. Regras de segurança

- Usuários administrativos veem somente congregações dentro do próprio escopo.
- Departamento, grupo e responsável devem pertencer à mesma congregação do evento.
- Somente `agenda.gerenciar` pode criar, editar ou cancelar.
- Eventos cancelados deixam de aparecer na página pública.
- A página pública não recebe acesso direto à tabela administrativa.

## 6. Testes recomendados

1. Cadastre um culto futuro e marque **Publicar no site**.
2. Confirme que ele aparece no calendário administrativo.
3. Abra `/agenda` sem estar logado e confirme que o evento aparece.
4. Cadastre um evento interno e confirme que ele não aparece no site.
5. Crie um evento de dia inteiro.
6. Vincule um departamento, um grupo e um responsável da mesma congregação.
7. Cancele o primeiro evento e confirme que ele some do site, mas continua no painel.
8. Verifique os próximos eventos exibidos no Dashboard.

## 7. Sicredi

Não é necessário alterar os segredos nem reimplantar as Edge Functions nesta
etapa. A integração bancária real continua preservada para ativação posterior.
