-- MODELO OPCIONAL. Não é migration. Execute somente após configurar e validar o gateway.
-- Pré-requisitos: extensões pg_cron, pg_net e Vault habilitadas no projeto.
-- Crie no Vault dois secrets pelo painel:
-- birthday_function_url = https://SEU_PROJECT_REF.supabase.co/functions/v1/send-birthday-greetings
-- birthday_cron_secret = mesmo valor do Secret BIRTHDAY_CRON_SECRET da Edge Function
-- Este modelo não contém e não deve receber credenciais no repositório.
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM cron.job WHERE jobname='adnt-aniversarios') THEN
  RAISE EXCEPTION 'O agendamento adnt-aniversarios já existe; revise-o antes de criar outro.';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='birthday_function_url')
 OR NOT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='birthday_cron_secret') THEN
  RAISE EXCEPTION 'Cadastre os dois secrets de agendamento no Vault primeiro.';
 END IF;
END $$;
SELECT cron.schedule('adnt-aniversarios','*/10 * * * *',$job$
 SELECT net.http_post(
  url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='birthday_function_url' LIMIT 1),
  headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='birthday_cron_secret' LIMIT 1)),
  body := '{}'::jsonb
 );
$job$);
