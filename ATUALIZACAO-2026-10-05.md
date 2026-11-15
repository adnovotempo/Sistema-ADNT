# Atualização 05/10/2026 — relatórios, EBD e fotos

## Instalação

1. Extraia o projeto completo atualizado. Preserve seu .env local e o vínculo com o projeto Supabase da igreja.
2. Na pasta do projeto vinculado, execute `npx supabase db push`.
3. A única migration nova desta atualização é `20261005120000_ebd_ordem_classes.sql`. Ela adiciona a ordem das classes e a função de reordenação com verificação de permissão/congregação. As 24 migrations anteriores foram preservadas.
4. Para desenvolvimento ou build local, execute `npm install`. Foram adicionados html2canvas e jsPDF, carregados somente ao exportar relatórios.
5. Extraia o ZIP Netlify e publique a pasta cujo primeiro nível contém index.html e assets. Não publique o projeto-fonte no deploy manual.

## Alterações

- Dizimistas: mês e ano em selects com pesquisa, alinhados à congregação; download da arte em PDF ou imagem PNG inteira.
- Financeiro, membros e relatórios da EBD: PDF e PNG diretos, sem cabeçalho, endereço ou rodapé do navegador. O PDF usa páginas A4; relatórios extensos podem ocupar várias páginas com conteúdo. Para imprimir, abra o PDF baixado.
- Exportação considera somente a área do relatório, sem menu, filtros ou botões. O relatório financeiro não inclui a arte dos dizimistas. Linhas e nomes são mantidos inteiros nas quebras quando cabem em uma página.
- EBD: escolha da congregação na página principal e nos relatórios. Usuários locais veem somente sua congregação no seletor, mantendo as políticas do banco para consulta/edição inclusive por URL direta.
- Classes: setas para mover antes/depois, com ordem compartilhada e persistida por congregação. Requer permissão ensino.gerenciar. Limpe os filtros para reorganizar a lista completa.
- Matrícula: Pessoa e Data da matrícula alinhadas.
- Fotos: classes, chamada da EBD e participantes de departamentos/grupos usam URLs autorizadas do bucket privado; cache das URLs com validade e iniciais quando não há foto disponível.
- Relatório de membros: removida consulta de cônjuge não utilizada para evitar dependência desnecessária do relacionamento no cache do banco.

## Validação e limites

TypeScript, ESLint e build passaram. Avisos preexistentes: caniuse-lite desatualizado e chunks acima de 500 kB (incluindo o exportador sob demanda).
Testes locais com API simulada: downloads de dizimistas em PDF/PNG, financeiro e membros em PDF, relatório EBD em PDF, seleção de mês, troca de congregação, seletor local restrito, reordenação e recarga, foto privada assinada, alinhamento de matrícula e layout mobile.
PDFs renderizados e conferidos: lista de 30 dizimistas em 1 página; financeiro de 30 lançamentos em 3 páginas com conteúdo; membros e EBD em 1 página no cenário de teste, sem página extra em branco.
25 migrations validadas em PostgreSQL local PGlite com Auth/Storage simulados. Reordenação aceita lista completa e rejeita duplicidades/lista desatualizada, congregação alheia e usuário anônimo.
Não houve aplicação no banco remoto ou publicação no Netlify. Fotos continuam sujeitas às permissões existentes de Pessoas/Storage; não foram tornadas públicas.
Exportação usa imagem de alta resolução no PDF. Relatórios excepcionalmente longos exibem orientação para reduzir o período/filtros, evitando exceder a memória do navegador. CSV continua disponível nos relatórios financeiro e de membros.
