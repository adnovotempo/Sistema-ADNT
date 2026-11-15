# Correção de 06/10/2026

- EBD: removida a coluna indevida ordem das consultas de aulas. A ordenação das classes foi preservada.
- Erros ao carregar alunos/aulas mostram uma mensagem própria e permitem tentar novamente.
- Cartão: valores centralizados nos campos, quebra de linhas e ajuste de tamanho para textos longos; frente reorganizada.
- Prévia, impressão e PNG usam o mesmo desenho, mantendo os dados, logo e assinaturas.
- Cache do aplicativo atualizado.
- Nenhuma migration criada ou alterada nesta correção.

Validação: TypeScript, ESLint e build; navegador com API simulada validando abertura da turma e chamada, falha seguida de tentativa bem-sucedida, turma inexistente, prévia e download PNG do cartão e tela móvel.
Os testes não alteraram nem validaram diretamente o banco de produção.

Publicação manual: extraia o ZIP Netlify e envie a pasta que contém index.html e assets. O projeto completo é para manter o código-fonte atualizado.

## Portal do Membro — navegação em quatro áreas
- Home: saudação, foto, publicações recentes, acesso aos vídeos e dados pessoais/cartão.
- Notícias usam as publicações existentes de Comunicação, respeitando o público destinatário; notícias dos cultos podem ser publicadas por essa área. Nenhum conteúdo fictício incluído.
- Canal: avisos, estudos, Louvor e Coral (somente para integrantes vinculados).
- Contribua: formulário Pix preservado; histórico aberto por botão, com cartões no celular. Trocar abas preserva o valor digitado e a cobrança em andamento.
- Agenda: destaques/próximos eventos e calendário navegável por mês; seleção do dia e eventos de vários dias. Usa a agenda pública da congregação, com horário de Brasília.
- Navegação inferior fixa no celular com espaço de segurança; navegação superior no computador.
- Nenhuma migration nova. Mesmas permissões, autenticação e integração Pix.
- Typecheck, lint e build aprovados. Testes de navegador com API simulada: quatro abas, conteúdos, histórico, calendário, filtro da congregação, recarga da aba, persistência do valor e largura móvel/desktop. Não houve cobrança real nem alteração em produção.
