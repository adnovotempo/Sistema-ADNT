# Atualização de 7 de outubro de 2026

## Instalação
1. Use o projeto completo atualizado para aplicar a migration incremental `20261007170000_comunicacao_missoes.sql` no mesmo projeto Supabase utilizado pelo site, executando `npx supabase db push` na pasta vinculada.
2. Publique o conteúdo do ZIP Netlify (index.html e assets na raiz).
3. Reabra o site. A versão do cache é v15.

A migration só acrescenta galerias de Missões e permite a publicação do conteúdo público para usuários ativos com `comunicacao.gerenciar`. A permissão administrativa de Configurações permanece válida. Não concede acesso geral ao painel ou a dados privados. O conteúdo publicado é institucional e visível a todos, independentemente da congregação do editor.

## Pessoas
A coluna Cadastro vem depois de Status, também disponível no celular. Clique no indicador para ver os campos faltantes. O verde utiliza os mesmos dados essenciais do relatório de pessoas: foto, nome, nascimento, sexo, estado civil, conversão do cônjuge quando casado, CPF, RG, telefone OU WhatsApp, e-mail e endereço completo. Campos ministeriais e opcionais não impedem o verde. Vermelho indica somente nome sem outros dados pessoais preenchidos (desconsidera congregação, status e datas automáticas). Amarelo indica cadastro parcialmente preenchido.

## Comunicação
Abra “Publicar no site e em Missões”. Edite a apresentação, a foto principal, o link do culto e as galerias da página inicial ou de Moçambique. Imagens usam URLs HTTPS públicas; vídeos e transmissões usam links do YouTube com incorporação permitida. Os arquivos de vídeo não são enviados ao Supabase. Troque o link da transmissão a cada culto. Remova itens e publique para retirá-los do site. Missões tem galeria própria e uma prévia na Home.

## Cartões
Marque cartões na lista e baixe “PDF em folhas A4”. São até 10 cartões por folha, com páginas alternadas de frente e verso. Versos têm colunas espelhadas. Imprima em 100% / tamanho real, A4 retrato, frente e verso pelo lado longo. Teste o alinhamento antes do lote; impressoras podem ter deslocamento físico.
“PDF do cartão” gera exatamente duas páginas CR80 (85,60 × 53,98 mm). “Frente PNG” e “Verso PNG” geram arquivos separados de 1011 × 638 pixels.

## Validação
Typecheck, ESLint e build executados. Teste de navegador com dados simulados: três estados do Cadastro, seleção de 11 cartões, exportação A4 e individual, imagens separadas, gravação e exibição da galeria missionária e ausência de overflow mobile. PDF validado: 4 páginas no lote de 11, com 10/10/1/1 cartões; individual com 2 páginas nas dimensões corretas. Migration revisada, não executada no banco remoto.
