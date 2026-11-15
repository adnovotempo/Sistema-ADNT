# Portal do membro: histórico e sininho — v26

## Ativar
1. Extraia o projeto completo e, na pasta vinculada ao Supabase `uuzpejbbiunbiticrdox`, execute `npx supabase db push`.
2. A nova migration é `20261031223000_historico_contribuicoes_membro.sql`.
3. Publique o conteúdo extraído do ZIP Netlify v26 no site existente. O index.html deve ficar na raiz.
4. Atualize o navegador e abra Portal do Membro → Contribua → Ver histórico de contribuições.

Não há novas variáveis, chaves VAPID, Secrets ou Edge Functions. As 31 migrations anteriores foram preservadas; agora há 32. Não execute db reset.

## Histórico
- Inclui as cobranças Pix vinculadas à pessoa e todas as entradas do Financeiro que tenham essa pessoa selecionada em **Pessoa vinculada**. Também contempla registros feitos antes da criação do acesso ao portal.
- Nome escrito somente no texto do lançamento não cria vínculo; selecione a pessoa cadastrada. Não é usada comparação por nome, evitando confusão entre homônimos.
- Mostra tipo/categoria, origem, data, valor e situação. Lançamentos manuais não recebem ações de cobrança Pix.
- Quando um Pix tem o lançamento automático correspondente, aparece apenas uma vez.
- Saídas do Financeiro e lançamentos sem pessoa vinculada ou atribuídos a outras pessoas não aparecem.
- Cancelados são identificados e não entram no total. Se o lançamento financeiro correspondente ao Pix for cancelado, essa situação também é refletida no histórico.
- Total e quantidade consideram somente registros pagos/confirmados. O histórico é paginado internamente para não ficar limitado aos 100 registros anteriores.
- Ao abrir o histórico ele é atualizado; há também o botão **Atualizar histórico**.
- A consulta identifica a pessoa pela sessão e pelo vínculo ativo do portal no servidor. Mesmo um usuário com permissão financeira vê somente o histórico pessoal nesta tela. Não são ampliadas permissões diretas nas tabelas financeiras.
- Pix atribuídos à pessoa mas gerados por outra conta podem ser consultados, sem oferecer a ação de sincronização da cobrança de outra conta.
- O ajuste não modifica valores, não cria lançamentos e não confirma pagamentos.

## Sininho
- Painel renderizado fora de contêineres que poderiam recortá-lo.
- Posição e largura limitadas à área visível, com margem de segurança.
- Altura limitada e rolagem interna; adapta a posição ao redimensionar, rolar ou alterar a área visível do aparelho.
- Botão fechar, clique fora e Escape; foco devolvido ao botão ao fechar pelo teclado.
- Mensagens longas quebram linha. Erros de leitura/atualização são apresentados sem erros internos.
- Ajuste compartilhado pelo painel administrativo e pelo portal do membro.

## Validações
TypeScript, ESLint e build executados. Testes SQL locais: vínculo exato, isolamento entre membros, acesso inativo/revinculado, anonimato bloqueado, não duplicação Pix/Financeiro, cancelamentos, paginação e manutenção das tabelas financeiras privadas. Testes de navegador com dados simulados: histórico unificado, total, atualização, ações somente para Pix e painel de notificações em 320, 390, 768, 1280px e paisagem 740x240; redimensionamento, Escape, clique fora e marcação de leitura.

Nenhuma migration foi aplicada ao banco remoto e nenhum deploy foi realizado na conta Netlify durante a implementação.
