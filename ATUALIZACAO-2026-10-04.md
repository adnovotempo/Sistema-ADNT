# Atualização de 04/10/2026 — conferência das três imagens

Esta entrega complementa a versão de 02/10 e preserva a correção da consulta de Pessoas.

| Pedido | Situação encontrada | Entrega |
|---|---|---|
| Coral: Coralistas, Solistas, Músicos e Apoio | Funções gravadas, equipe em lista única | Quatro seletores com contagem; integrantes filtrados pela função |
| Coral: naipes separados | Naipe somente no texto do cartão | Seções Soprano, Contralto, Tenor, Baixo e demais naipes usados; não informado fica visível |
| Departamentos: imagem/logo | Ausente | Upload PNG/JPG/WebP até 5 MB, prévia, troca e remoção; logo sem recorte na lista e no detalhe |
| Departamentos: escolher funções | Texto livre | Select para inclusão e alteração de função; funções históricas preservadas |
| Liderança antes dos membros | Ausente | Aba Liderança abre primeiro; aba Membros separada |
| Líder sem pertencer ao departamento | Mesmo vínculo de membro | Liderança independente, selecionada entre pessoas da congregação; não muda departamento pessoal nem acesso administrativo |
| Financeiro: Entrada por padrão | Saída | Novos lançamentos abrem como Entrada; edição mantém o tipo original |
| Financeiro: Salvar e novo | Ausente | Salva, permanece no formulário, limpa somente valor e pessoa vinculada; mantém os demais campos |

## Antes de publicar

1. Extraia o projeto completo e mantenha seu arquivo .env atual na pasta do projeto.
2. No terminal dessa pasta, já vinculada ao mesmo projeto Supabase, execute:

```bash
npx supabase migration list
npx supabase db push
```

A NOVA migration desta entrega é:
`20261004233000_departamentos_lideranca_logo.sql`.
Ela adiciona o campo da logo, a tabela de liderança e o bucket privado de imagens com políticas de acesso.
As 23 migrations anteriores foram preservadas. Se as quatro migrations de 01/10 ainda estiverem pendentes, também precisam ser aplicadas; não marque arquivos como aplicados sem executá-los. Não use db reset.

3. Extraia o ZIP Netlify e envie a pasta com index.html e assets em Deploys do site existente.
4. Aguarde Published e abra em janela anônima.

## Uso

- Coral > Equipe: selecione Coralistas, Solistas, Músicos ou Apoio. Os naipes são exibidos abaixo.
- Departamentos > Editar: envie a logo. Em Liderança, selecione a pessoa e a função. Os critérios etários dos participantes não limitam a liderança.
- Funções antigas de liderança reconhecidas (como Líder, Vice-líder e Regente) são copiadas para a nova aba. Vínculos anteriores de membro são preservados; revise e encerre manualmente os que não fizerem sentido. Funções históricas personalizadas continuam no cadastro original.
- Financeiro > Novo lançamento: Entrada já selecionada. Salvar e novo limpa somente valor e pessoa após confirmação de sucesso. Se falhar, os campos são preservados. Disponível na criação; editar continua salvando o lançamento existente.

## Validação

TypeScript, ESLint e build aprovados. Avisos preexistentes do build: caniuse-lite desatualizada e bundle principal acima de 500 kB.
24 migrations aplicadas em PostgreSQL local PGlite com schemas Auth/Storage simulados. Testados líder adulto em adolescentes, preservação do departamento pessoal, edição/remoção, bloqueio de pessoa de outra congregação e acesso anônimo.
Navegador com API simulada: Entrada padrão, Salvar e novo, preservação de campos, limpeza de valor/pessoa, validação de valor zero, filtros/naipes do Coral, liderança primeiro, upload/prévia/caminho da logo e Coral em tela de celular.
Nenhum dado de teste foi incluído no banco real ou nos pacotes. Não houve publicação nem execução no Supabase remoto.
