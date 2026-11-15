# EBD: revistas, alunos e códigos de famílias — v22

## Ativar
1. Use o projeto completo atualizado, preservando seu `.env` local.
2. Confira o vínculo com o projeto Supabase `uuzpejbbiunbiticrdox` e execute `npx supabase migration list`.
3. Execute `npx supabase db push` e confirme a nova migration `20261018233000_ebd_revistas_familias.sql`.
4. Publique o conteúdo do ZIP Netlify v22 no site existente. O `index.html` deve ficar na raiz da publicação.
5. Atualize o site. O service worker foi versionado para v22.

Não é necessário configurar novas variáveis no Netlify, criar chaves bancárias, contratar gateway nem alterar as Edge Functions existentes. O QR Code é Pix estático com valor, gerado localmente. A confirmação de pagamento é manual e não depende da API Sicredi.

## Famílias
As famílias existentes recebem códigos conforme data de criação e ID (critério de desempate). Novas famílias recebem códigos no servidor. Lista ordenada pelo código; formato mínimo de três dígitos. Código imutável e não reutilizado após exclusão. A sequência pode apresentar lacunas em operações desfeitas.

## Usar o controle
Em EBD, clique em **Revistas, alunos e gráficos**.
- Escolha a congregação e abra o trimestre. Usuários locais consultam/gerenciam somente a congregação autorizada; usuários sem `ensino.gerenciar` têm consulta.
- Em **Dados Pix**, cadastre chave, tipo, favorecido, banco e cidade do superintendente. Telefone deve incluir +55 e DDD. Estes dados não alteram as contribuições da igreja.
- Em **Revistas e estoque**, cadastre tipos e preços (Aluno, Professor, Livro de apoio etc.). Os tipos são livres por trimestre. Preço pode ser corrigido antes de haver pedidos confirmados daquele tipo. Depois, preserve o histórico e cadastre outro tipo se necessário.
- Em **Pedidos**, selecione pessoa, classe, revista, quantidade e confirmação. Pode haver várias revistas para a mesma pessoa, mas somente um pedido por tipo no trimestre.
- É possível copiar pedidos confirmados de outro trimestre da mesma congregação. As cópias ficam não confirmadas, sem entregas ou pagamentos. Cadastre os novos preços antes da cópia ou ajuste antes de confirmar.
- O resumo mostra a quantidade a comprar por revista. Registre o estoque efetivamente recebido. Entregue por pedido, uma unidade por clique; o banco impede exceder estoque/pedido.
- Em **Cobranças**, escolha a família (ou pessoa sem família). Sugere pai, depois mãe, depois integrante disponível; permite outro responsável da congregação. O contato é exibido para facilitar o envio manual.
- Baixe **imagem PNG** ou **PDF** com nomes, classes, revistas, quantidades, preços, total, pagamentos e saldo. O QR Code usa o saldo atual. Teste a primeira cobrança no aplicativo do banco e confira o favorecido antes de compartilhar.
- Anexe a imagem à conversa no WhatsApp. O sistema não envia mensagens automaticamente e não anexa a imagem sozinho.
- Registre o pagamento somente após conferir o recebimento. Pagamentos parciais são permitidos; pagamento acima do saldo é bloqueado. O QR Code é atualizado após cada registro. Pedidos com entrega ou pagamento não podem ser excluídos. Não é lançado automaticamente no financeiro da igreja, pois o recebimento pertence à compra de revistas pelo superintendente.
- Encerrar o trimestre bloqueia alterações; um gerente da EBD pode reabrir. Histórico continua disponível.

## Alunos e gráficos
A abertura registra as matrículas ativas das classes EBD. Novas matrículas alimentam automaticamente o trimestre aberto correspondente à data da matrícula. O botão de acrescentar alunos registra outros ativos ainda não incluídos, sem apagar o histórico. Transferência de classe não duplica a contagem de pessoas.

A comparação exige que o trimestre anterior também tenha sido registrado. O sistema não inventa histórico anterior à implantação; abrir um período antigo captura os alunos ativos atuais, não reconstrói retroativamente as matrículas daquela época. Use os relatórios de aulas existentes para consultar a frequência histórica.

Há lista nominal, classes por pessoa, total de alunos, comparação com o trimestre anterior, gráficos de alunos por classe, frequência por classe e recebimentos das revistas. Exportação em PNG/PDF. Ranking de frequência e relatórios de aulas continuam no botão de relatórios já existente da EBD.

## Dados e segurança
29 migrations anteriores preservadas; uma nova migration incremental (30 no total). Não execute SQL antigo novamente nem use `db reset`. As novas tabelas têm RLS por congregação; as mutações são transacionais, com bloqueio do trimestre para evitar excesso em entregas/pagamentos simultâneos. A consulta de nomes/famílias é restrita à EBD autorizada e retorna apenas os campos necessários.

Limites de validação: testes locais do banco e navegador com dados simulados. Nenhuma migration foi aplicada ao seu banco de produção e nenhum deploy foi feito na sua conta Netlify.
