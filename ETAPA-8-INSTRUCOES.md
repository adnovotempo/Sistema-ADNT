# Etapa 8 — Patrimônio e correção das fotos de pessoas

Esta etapa acrescenta:

- cadastro e consulta dos bens da igreja;
- código patrimonial manual ou gerado automaticamente;
- categoria, marca, modelo, número de série e descrição;
- congregação, localização e pessoa responsável;
- data, valor, forma de aquisição, fornecedor e nota fiscal;
- estado de conservação;
- situações Ativo, Em manutenção, Emprestado e Baixado;
- baixa com data e motivo obrigatório;
- histórico automático de mudanças de situação, conservação, localização e responsável;
- filtros e indicadores do inventário;
- correção do envio de fotos no cadastro de pessoas.

## 1. Aplicar a migration de Patrimônio uma única vez

Arquivo:

```text
supabase/migrations/20260818020000_patrimonio.sql
```

### Pelo SQL Editor do Supabase

1. Abra o projeto correto no Supabase.
2. Entre em **SQL Editor** e crie uma nova consulta.
3. Abra o arquivo da migration acima no VS Code.
4. Copie **todo o conteúdo do arquivo** e cole no SQL Editor.
5. Clique em **Run** uma única vez.

Não cole apenas o nome ou o caminho do arquivo no SQL Editor.

### Pela CLI, caso o projeto já esteja vinculado

```bash
npx supabase db push
```

## 2. Conceder as permissões ao administrador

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
  'patrimonio.visualizar',
  'patrimonio.criar',
  'patrimonio.editar',
  'patrimonio.excluir'
)
ON CONFLICT (usuario_id, permissao_id)
DO UPDATE SET permitido = EXCLUDED.permitido;
```

Depois, saia e entre novamente no painel para atualizar as permissões da sessão.

## 3. Correção das fotos de pessoas

O formulário agora processa a imagem antes de enviá-la:

- aceita JPG, PNG e WebP;
- aceita imagem original de até 30 MB;
- corrige a orientação informada pelo arquivo;
- preserva a proporção;
- reduz para no máximo 1000 × 1000 px;
- converte para JPEG com compressão;
- somente depois envia a foto ao bucket privado.

Essa correção não precisa de uma migration nova. Entretanto, o bucket privado
de fotos precisa existir. Caso a migration abaixo ainda não tenha sido aplicada,
execute seu conteúdo uma única vez:

```text
supabase/migrations/20260817230000_pessoas_fotos_storage.sql
```

## 4. Regras do Patrimônio

- O código pode ser informado manualmente.
- Se ficar vazio, o sistema cria automaticamente um código como `PAT-XXXXXXXX`.
- O mesmo código não pode se repetir dentro da mesma congregação.
- A pessoa responsável deve pertencer à mesma congregação do bem.
- A situação **Baixado** exige data e motivo.
- A baixa preserva o cadastro e o histórico.
- A exclusão definitiva deve ser usada somente para cadastros criados por engano.
- Não são criados bens fictícios automaticamente.

## 5. Testes recomendados

1. Cadastre uma pessoa usando uma foto maior que 1000 × 1000 px.
2. Confirme que a prévia aparece e o cadastro é salvo normalmente.
3. Cadastre um patrimônio sem informar código e confira o código automático.
4. Cadastre outro item com código manual.
5. Altere a localização e o responsável e confira o histórico.
6. Altere a situação para Em manutenção e depois retorne para Ativo.
7. Faça a baixa de um item informando data e motivo.
8. Use os filtros por categoria, situação, conservação e congregação.

## 6. Sicredi

Não é necessário alterar segredos nem reimplantar as Edge Functions nesta etapa.
A integração bancária real continua preservada para ativação posterior.
