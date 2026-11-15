# Edge Functions — Portal do Membro e Pix Sicredi

Estas funções mantêm as credenciais bancárias fora do navegador e usam a `service_role` apenas no ambiente seguro do Supabase.

## Funções

- `create-pix-charge`: cria a cobrança dinâmica no Sicredi para o membro autenticado.
- `sync-pix-charge`: consulta o banco e atualiza uma cobrança do próprio membro.
- `pix-webhook`: recebe a notificação, consulta novamente o Sicredi via mTLS e confirma o pagamento.
- `provision-member-access`: envia convite e vincula o usuário de autenticação ao cadastro da pessoa.
- `get-push-public-key`: disponibiliza somente a chave pública VAPID ao usuário autenticado.
- `send-card-expiry-notifications`: processa vencimentos e comunicados, e envia push aos aparelhos autorizados.

## Implantação resumida

1. Execute a migration `20260817234000_portal_membros_financeiro_pix.sql` uma única vez.
2. Configure o SMTP do Supabase Auth para o envio dos convites.
3. Configure os segredos listados em `.env.example` com `supabase secrets set`.
4. Implante as quatro funções:

```bash
supabase functions deploy create-pix-charge
supabase functions deploy sync-pix-charge
supabase functions deploy provision-member-access
supabase functions deploy pix-webhook --no-verify-jwt
supabase functions deploy send-card-expiry-notifications --no-verify-jwt
supabase functions deploy get-push-public-key --no-verify-jwt
```

5. Cadastre no Sicredi o webhook:

```text
https://SEU-PROJECT-REF.supabase.co/functions/v1/pix-webhook
```

Para conferir somente a interface, use `SICREDI_MOCK_MODE=true`. O QR desse modo contém texto de teste e não deve ser pago. Antes da produção, altere para `false` e use as URLs e credenciais exatas entregues pelo Sicredi na homologação.

## Garantia de lançamento financeiro

O navegador nunca marca uma cobrança como paga. A confirmação consulta o Sicredi por mTLS e chama `registrar_contribuicao_pix_confirmada`. Essa função atualiza o Pix e cria o lançamento financeiro na mesma transação. As chaves únicas de `txid`, `end_to_end_id` e `contribuicao_pix_id` tornam o processamento idempotente.

## Alertas de cartões e PWA

Configure `WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`,
`WEB_PUSH_VAPID_SUBJECT` e `CARD_ALERTS_CRON_SECRET`. O frontend consulta a chave pública por `get-push-public-key`. Não configure VAPID no Netlify. A chave privada é lida somente na função de envio. Preserve o par existente. Agende uma chamada POST
para `send-card-expiry-notifications` a cada cinco minutos, enviando o cabeçalho
`x-cron-secret`. A frequência permite publicar no horário os comunicados
agendados; as chaves únicas impedem envios duplicados. O navegador só recebe notificações depois que o próprio membro
autoriza o aparelho; no iPhone, o site precisa estar adicionado à Tela de Início.
