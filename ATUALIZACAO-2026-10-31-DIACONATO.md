# Diaconato — v25

## Ativar
1. Extraia o projeto completo atualizado, mantendo o `.env` local de sua instalação.
2. Na pasta do projeto vinculada ao Supabase `uuzpejbbiunbiticrdox`, execute `npx supabase db push`.
3. A nova migration é `20261031220000_diaconato.sql`. Confira em `npx supabase migration list` se aparece em Local e Remote.
4. Publique a pasta extraída do ZIP Netlify v25 (index.html diretamente na raiz) no site existente.
5. Saia da conta e entre novamente para atualizar as permissões.

Não há novas variáveis, Secrets ou Edge Functions. Não execute `db reset` nem recrie o banco. As 30 migrations anteriores foram preservadas; há uma nova migration incremental, totalizando 31.

## Acesso
Foram adicionadas as permissões **Visualizar diaconato** e **Gerenciar diaconato** ao gerenciador de acesso já existente em Pessoas.

Contas ativas já cadastradas com papel de Pastor, Secretaria Geral ou Secretaria da Congregação recebem ambas na migration, respeitando seu escopo. Uma permissão explicitamente negada antes não é substituída por esta concessão inicial. O Administrador deve conceder ambas ao líder do diaconato em **Pessoas → Acesso administrativo → Diaconato**. Novas contas também devem receber as permissões nessa tela.

Ter um cargo eclesiástico no cadastro, por si só, não libera login ou acesso administrativo. Quem tem apenas Visualizar consulta e exporta; quem tem Gerenciar e Visualizar também modifica. Não são concedidos acessos ao Financeiro, Pessoas, Agenda completa ou outros módulos.

## Obreiros e diáconos
- Abra a aba Diaconato e selecione a congregação.
- Em **Obreiros e diáconos**, use **Adicionar do cadastro**.
- Escolha uma pessoa cadastrada, informe a classificação livre (ex.: Obreiro, Diácono, Diaconisa) e, se desejar, informações da equipe, disponibilidade ou orientações.
- Foto, nome, contato, nascimento, batismo e cargo eclesiástico vêm do cadastro da pessoa. Corrija esses dados em Pessoas quando necessário e quando houver permissão.
- A classificação no Diaconato não substitui o cargo eclesiástico no cadastro.
- Pesquise integrantes e consulte ativos/inativos. Desativar não apaga escalas anteriores. Pode reativar depois.

## Escalas
- Em **Escalas por evento**, escolha mês, ano e evento.
- São usados os eventos reais da Agenda, públicos ou internos, da congregação autorizada. Eventos precisam existir na Agenda; esta aba não cria eventos paralelos.
- Cada evento tem uma escala própria, que pode ser montada, salva e reaberta.
- Clique em **Adicionar função** e digite o texto livremente. Escolha o responsável na equipe e informe uma orientação opcional.
- Para colocar várias pessoas na mesma função, use uma linha para cada pessoa. A mesma pessoa também pode exercer funções diferentes. A duplicação da mesma pessoa na mesma função é bloqueada.
- Use as setas para ordenar e o X para remover uma linha. Inclua orientações gerais, se necessário.
- **Rascunho** permite responsáveis ainda a definir. **Definida** exige ao menos uma função e todos os responsáveis preenchidos.
- Salve antes de copiar/exportar. Há exportação PDF/PNG e cópia de texto para colar no WhatsApp. Não há envio automático de mensagens ou notificações nesta etapa.
- Eventos cancelados mantêm consulta da escala, mas não permitem alterações. Ao excluir definitivamente um evento na Agenda, sua escala também é excluída. Um evento com escala não pode trocar de congregação.
- Se outro responsável salvar a escala enquanto você edita, o sistema bloqueia a sobrescrita. Anote suas alterações e recarregue antes de editar a versão atual.

## Validação
TypeScript, ESLint e build executados. Testes locais de banco cobrem escopo/RLS, dados gerais restritos, fotos, gravação transacional, duplicidades, versão concorrente e eventos cancelados. Testes de navegador com dados simulados cobrem equipe, foto, inclusão, montagem, reordenação, gravação, PDF/PNG, celulares 320/390px e consulta sem edição. PDF de teste conferido em uma página.

Nenhuma migration foi executada no seu banco remoto e nenhum deploy foi feito na sua conta Netlify durante esta implementação.
