# Etapa 11.1 — Correção visual pública

Esta entrega complementa a Etapa 11 sem alterar banco de dados ou migrations.

## Logo

- `public/Logo_AD_Novo_Tempo.svg` é uma cópia byte por byte do SVG oficial recebido.
- O SVG não foi redesenhado, recortado, recolorido nem teve suas proporções alteradas.
- O favicon e os pontos de exibição da identidade institucional usam esse mesmo SVG.
- Os ícones PNG do aplicativo instalável continuam separados, pois o manifesto PWA exige tamanhos raster específicos.

## Select personalizado

O componente compartilhado `src/components/ui/Select.tsx` agora oferece:

- menu flutuante com borda, sombra e estados visuais;
- destaque da opção ativa e marca na opção selecionada;
- pesquisa automática quando a lista possui sete ou mais opções;
- fechamento por clique externo ou tecla Escape;
- navegação por teclado com setas, Home, End e Enter;
- posicionamento acima ou abaixo conforme o espaço disponível;
- portal no `document.body`, evitando que tabelas e cards cortem o menu;
- preservação da API usada pelos formulários existentes.

## Contato público

A rota `/contato` contém os telefones, e-mail, Instagram, Facebook e endereços oficiais informados pela igreja. Telefones, e-mail e redes sociais possuem links acionáveis.

## Rodapé público

O layout público usa coluna flexível com conteúdo principal expansível. Assim, em páginas curtas, o rodapé permanece exatamente no fim da janela, sem faixa branca abaixo.

## Validação

Execute:

```bash
npm run typecheck
npm run lint
npm run build
```
