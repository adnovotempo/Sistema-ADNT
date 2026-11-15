# Etapa 7 — Ensino e Relatórios de Membros

Esta etapa acrescenta:

- área de Ensino com turmas, professor, departamento, horário, local e período;
- matrícula de pessoas cadastradas nas turmas, sem duplicidade;
- planejamento de aulas com conteúdo, data, observações e status;
- chamada por aula com presença, falta, falta justificada e observações;
- histórico de matrículas e presenças;
- central de Relatórios reunindo o relatório financeiro já existente e o novo relatório de membros;
- relatório de membros com filtros, totais, impressão e exportação CSV.

Nenhum dado fictício de turmas, aulas ou matrículas é criado automaticamente.

## 1. Aplicar a migration uma única vez

Arquivo:

```text
supabase/migrations/20260818010000_ensino.sql
```

### Opção mais simples: SQL Editor do Supabase

1. Abra o projeto correto no Supabase.
2. Entre em **SQL Editor** e crie uma nova consulta.
3. Abra o arquivo da migration acima no VS Code.
4. Copie **todo o conteúdo SQL do arquivo** e cole no SQL Editor.
5. Clique em **Run** uma única vez.

Importante: não cole somente o caminho ou o nome do arquivo. O SQL Editor precisa
receber o conteúdo completo da migration.

### Opção pela CLI, caso o projeto já esteja vinculado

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
  'ensino.visualizar',
  'ensino.gerenciar',
  'relatorios.visualizar',
  'pessoas.visualizar',
  'departamentos.visualizar',
  'grupos.visualizar'
)
ON CONFLICT (usuario_id, permissao_id)
DO UPDATE SET permitido = EXCLUDED.permitido;
```

Depois, saia e entre novamente no painel para atualizar as permissões carregadas
na sessão.

## 3. Como funciona a área Ensino

- **Turmas:** podem ser de EBD, discipulado, curso, estudo bíblico ou outro tipo.
- **Professor:** é escolhido entre as pessoas cadastradas na mesma congregação.
- **Departamento:** é opcional e serve para identificar o público principal.
- **Matrículas:** uma pessoa pode estar em várias turmas, mas apenas uma vez em
  cada turma ativa.
- **Aulas:** guardam título, data, conteúdo, observações e situação.
- **Chamada:** registra presença, falta ou falta justificada para cada aluno.
- **Histórico:** ao encerrar uma matrícula, os dados anteriores permanecem
  preservados.

## 4. Como funciona o relatório de membros

Abra **Relatórios > Relatório de membros**. É possível filtrar por:

- nome, CPF, telefone ou e-mail;
- congregação;
- situação ativa ou inativa;
- sexo;
- idade mínima e máxima;
- departamento;
- grupo;
- pessoa com família ou sem família cadastrada.

O resultado mostra totais resumidos e uma tabela detalhada. Os dados filtrados
podem ser impressos ou exportados em CSV para abrir no Excel.

O CSV contém também documentos, contatos, endereço, congregação, família,
departamento, grupos e datas importantes. Por isso, ele deve ser armazenado e
compartilhado somente com pessoas autorizadas.

## 5. Testes recomendados

1. Cadastre uma turma e escolha professor, tipo, horário e local.
2. Matricule duas pessoas e confirme que a mesma pessoa não pode ser duplicada.
3. Cadastre uma aula e faça a chamada.
4. Feche e abra novamente a aula para conferir as presenças salvas.
5. Encerre uma matrícula e confirme que o histórico foi preservado.
6. Abra Relatórios e confirme que aparecem as opções Financeiro e Membros.
7. No relatório de membros, combine dois ou mais filtros.
8. Exporte o CSV e confira se ele contém somente as pessoas filtradas.
9. Use a impressão e confirme o cabeçalho e os totais do relatório.

## 6. Sicredi

Não é necessário alterar os segredos nem reimplantar as Edge Functions nesta
etapa. A integração bancária real continua preservada para ativação posterior,
conforme combinado.
