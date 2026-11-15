# Etapa 12 — Louvor, pré-cadastro, cartões e aplicativo PWA

## O que foi entregue

- Louvor em `/dashboard/louvor`: repertório com letra, cifra e vídeo; ensaios; escalas por pessoa e função.
- Cadastro de membros: batismo nas águas, dons musicais, instrumentos, cargos eclesiásticos e administrativos.
- Link público `/cadastro`: todo envio permanece pendente até aprovação da secretaria.
- Fila administrativa `/dashboard/pre-cadastros`: aprovação cria a pessoa definitiva; rejeição preserva o histórico.
- Cartões em `/dashboard/cartoes`: emissão/renovação, validade de dois anos, controle de vencimento, PNG e impressão CR80 (85,60 × 53,98 mm).
- Alertas internos para secretaria e membro, com suporte opcional a push no Android e iOS.
- PWA instalável, com manifest, service worker, ícones e instrução específica para iPhone.

## Banco de dados

Execute uma única vez, no projeto Supabase já vinculado:

```bash
supabase db push
```

A migration nova desta etapa é:

```text
supabase/migrations/20260818060000_louvor_membros_cartoes_pwa.sql
```

Ela é incremental: não recria nem duplica as migrations anteriores. As permissões de cartões e pré-cadastros são concedidas aos usuários de secretaria existentes. A gestão de Louvor é concedida aos usuários com função `lider` vinculados a um grupo ativo cujo nome contenha “louvor”. Outras concessões continuam podendo ser feitas explicitamente em `usuario_permissoes`.

## Instalação como aplicativo

O PWA precisa ser publicado em HTTPS. No Android, a instalação aparece no navegador. No iPhone/iPad, abra no Safari e escolha **Compartilhar → Adicionar à Tela de Início**.

## Notificações no celular

1. Gere um par de chaves VAPID, por exemplo com `npx web-push generate-vapid-keys`.
2. Preserve o par de chaves nos Secrets do Supabase. Publique `get-push-public-key` e `send-card-expiry-notifications`; o frontend busca a chave pública autenticado, sem VAPID no Netlify.
3. Configure os segredos descritos em `supabase/functions/.env.example`:

```bash
supabase secrets set WEB_PUSH_VAPID_PUBLIC_KEY=...
supabase secrets set WEB_PUSH_VAPID_PRIVATE_KEY=...
supabase secrets set WEB_PUSH_VAPID_SUBJECT=mailto:adnovotempo019@gmail.com
supabase secrets set CARD_ALERTS_CRON_SECRET=...
```

4. Implante a função:

```bash
supabase functions deploy send-card-expiry-notifications --no-verify-jwt
```

5. Agende uma chamada POST diária para a função, com o cabeçalho `x-cron-secret` igual ao segredo configurado.

O sistema cria os alertas 30 dias antes do vencimento. O push só é enviado a aparelhos nos quais o usuário tocou em **Ativar notificações**. No iOS, isso requer o PWA instalado na Tela de Início.

## Validação local executada

```text
npm run typecheck
npm run lint
npm run build
```

Os três comandos foram executados após a implementação. A migration e a Edge Function não foram implantadas automaticamente: essa etapa permanece sob controle do administrador do projeto Supabase.
