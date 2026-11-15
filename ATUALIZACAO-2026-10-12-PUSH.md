# Notificações push — v19

O frontend agora consulta `get-push-public-key` no Supabase. A função exige sessão válida, responde ao preflight CORS e retorna exclusivamente `{ publicKey }`, sem cache. A chave privada não é consultada por essa função e nunca é enviada ao navegador.

O par existente em WEB_PUSH_VAPID_PUBLIC_KEY / WEB_PUSH_VAPID_PRIVATE_KEY / WEB_PUSH_VAPID_SUBJECT é preservado. A função de envio verifica a correspondência das duas chaves antes de enviar.

## Instalação no seu computador

Extraia o projeto completo, abra um terminal na pasta que contém package.json e execute:

```powershell
npx supabase login
npx supabase functions deploy get-push-public-key --project-ref uuzpejbbiunbiticrdox --no-verify-jwt
npx supabase functions deploy send-card-expiry-notifications --project-ref uuzpejbbiunbiticrdox --no-verify-jwt
```

O uso de --no-verify-jwt é intencional: ambas as funções verificam a sessão no próprio código com auth.getUser(). A de envio preserva também o fluxo do cron autorizado por segredo próprio. Usuários sem permissão de Comunicação podem executar apenas o teste da própria conta.

Não gere novas chaves. Não execute secrets set para substituir os valores existentes. Não é necessário configurar VAPID no Netlify. Esta correção do push não cria nem modifica migrations. As 29 migrations do projeto, incluindo a atualização anterior do Coral, permanecem intactas.

Extraia ADNT-Netlify-Push-v19-2026-10-12.zip e publique a pasta no deploy manual do Netlify, com index.html diretamente na raiz. Esse ZIP contém somente o site compilado; as Edge Functions devem ser publicadas pelos comandos acima.

## Como testar

1. Abra o site publicado em HTTPS e entre na sua conta.
2. No iPhone, adicione pelo Safari à Tela de Início e abra pelo ícone instalado. No Android/desktop, use um navegador compatível com push.
3. Aguarde a preparação do botão e clique Ativar notificações neste aparelho. Aceite a permissão.
4. Depois da confirmação, clique Enviar notificação de teste. O teste usa mensagem fixa e só envia aos aparelhos ativos da sua própria conta.
5. Confira a chegada de “Notificações AD Novo Tempo” na central de notificações do aparelho. Se estiver no modo Foco/Não Perturbe, verifique a central mesmo sem banner.
6. No Table Editor do Supabase, em push_subscriptions, confirme uma inscrição com seu auth_user_id, endpoint, p256dh, auth_key e ativo=true. Esses campos são informações de entrega; não publique seus valores.
7. Clique Ativar novamente: o mesmo endpoint é atualizado, sem duplicação. Para outra conta no mesmo navegador, o sistema renova a inscrição sem transferir um registro alheio nem contornar o RLS.

Se o navegador negar permissão, libere nas configurações do aparelho/site. Se a função não estiver publicada, haverá orientação no cartão e botão Tentar preparar novamente.

O teste indica aceitação pelo serviço de push; confirme a chegada no aparelho para verificar o fluxo completo. Erros 404/410 desativam inscrições expiradas. Chaves incompatíveis geram erro genérico no servidor, sem exposição dos valores.

## Avisos automáticos / fila

Publicar comunicados pelo painel continua acionando a função de envio. Notificações de ensaios e outros eventos podem ser enfileiradas no banco. Para processar automaticamente essas filas e comunicados agendados, mantenha/configure o agendamento existente que chama send-card-expiry-notifications com x-cron-secret correspondente a CARD_ALERTS_CRON_SECRET. O teste e a ativação não precisam desse cron.

Se esse cron ainda não existe, os eventos podem aparecer dentro do portal sem gerar push imediato. Não é necessário alterar as três chaves VAPID para configurar o agendamento.

## Validação realizada

TypeScript, lint e build de produção. Testes locais do código real com serviços simulados: autenticação, CORS, retorno apenas da chave pública, correspondência do par, teste restrito à própria conta, reuso/renovação de inscrição, armazenamento, falha ao salvar, mudança de sessão e permissão negada.

Os Secrets reais não foram lidos nem alterados, as funções não foram publicadas automaticamente e nenhum push de produção foi enviado durante a validação.
