# Etapa 5 — Portal do Membro, Pix Sicredi e Controle Financeiro

Esta etapa acrescenta uma área separada para membros, cobranças Pix dinâmicas e lançamentos automáticos no Controle Financeiro. O projeto anterior, Pessoas, Famílias, fotos e migrations existentes foram preservados.

## 1. Banco de dados

Se as quatro migrations anteriores já foram executadas, abra o arquivo abaixo e copie **o conteúdo SQL completo**, não o caminho do arquivo, para o SQL Editor do Supabase:

```text
supabase/migrations/20260817234000_portal_membros_financeiro_pix.sql
```

Execute essa migration uma única vez.

## 2. Permissão para a tesouraria

Substitua `UUID_DO_USUARIO_ADMIN` pelo UUID real do usuário em Authentication → Users:

```sql
insert into public.usuario_permissoes (usuario_id, permissao_id, permitido)
select
  'UUID_DO_USUARIO_ADMIN'::uuid,
  p.id,
  true
from public.permissoes p
where p.codigo = 'financeiro.visualizar'
on conflict (usuario_id, permissao_id)
do update set permitido = excluded.permitido;
```

## 3. Convites do Portal do Membro

Configure o SMTP e os URLs de redirecionamento do Supabase Auth. No painel administrativo, abra a pessoa cadastrada e use o cartão **Acesso ao Portal do Membro**. O e-mail deve estar preenchido no cadastro.

Rotas adicionadas:

- `/membro/login`
- `/membro/ativar`
- `/membro`
- `/dashboard/financeiro`

## 4. Edge Functions e Sicredi

Leia `supabase/functions/README.md`. Configure os segredos do arquivo `.env.example` e implante:

```bash
supabase functions deploy create-pix-charge
supabase functions deploy sync-pix-charge
supabase functions deploy provision-member-access
supabase functions deploy pix-webhook --no-verify-jwt
```

O modo `SICREDI_MOCK_MODE=true` permite testar a interface, mas gera um QR de demonstração que não é pagável. Para produção, a igreja precisa concluir a adesão/homologação da API Pix no Sicredi e configurar as URLs, Client ID, Client Secret, chave Pix e certificado mTLS fornecidos pelo banco.

Webhook que deve ser cadastrado no Sicredi:

```text
https://SEU-PROJECT-REF.supabase.co/functions/v1/pix-webhook
```

## 5. Regra financeira implementada

Gerar o QR Code não cria uma receita. Quando o webhook chega — ou quando o membro toca em “Já paguei, atualizar” — a função consulta o Sicredi por mTLS. Somente o status bancário `CONCLUIDA` executa a função transacional que:

1. marca a contribuição como paga;
2. grava valor, data e EndToEndId confirmados pelo banco;
3. cria uma entrada na categoria Dízimo, Oferta ou Contribuição;
4. vincula a entrada ao membro e à congregação;
5. impede lançamentos duplicados mesmo que o webhook seja reenviado.

As credenciais bancárias nunca devem ser adicionadas ao frontend, ao Git ou ao arquivo ZIP.
