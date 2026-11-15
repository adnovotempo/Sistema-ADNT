import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSicrediCharge } from '../_shared/sicredi.ts';

interface WebhookPayload {
  pix?: Array<{ txid?: string }>;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  try {
    const payload = await request.json() as WebhookPayload;
    const txids = [...new Set((payload.pix ?? []).map((item) => item.txid).filter((txid): txid is string => Boolean(txid)))];
    if (txids.length === 0) return jsonResponse({ received: true, processed: 0 });

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    let processed = 0;

    for (const txid of txids) {
      const { data: contribution } = await admin.from('contribuicoes_pix').select('id, status').eq('txid', txid).maybeSingle();
      if (!contribution || contribution.status === 'pago') continue;

      // O payload recebido não é suficiente para confirmar dinheiro. A Edge
      // Function consulta o Sicredi por mTLS e usa somente a resposta bancária.
      const bankCharge = await getSicrediCharge(txid);
      await admin.from('pix_eventos').insert({ contribuicao_pix_id: contribution.id, txid, tipo: 'webhook_recebido_e_verificado', payload: { webhook: payload, sicredi: bankCharge.raw } });
      if (bankCharge.status !== 'CONCLUIDA' || !bankCharge.payment) continue;

      const { error } = await admin.rpc('registrar_contribuicao_pix_confirmada', {
        p_txid: txid,
        p_end_to_end_id: bankCharge.payment.endToEndId,
        p_valor_recebido: bankCharge.payment.value,
        p_horario: bankCharge.payment.paidAt,
        p_payload: bankCharge.raw,
      });
      if (error) throw error;
      processed += 1;
    }

    return jsonResponse({ received: true, processed });
  } catch (cause) {
    console.error('pix-webhook:', cause);
    return jsonResponse({ error: 'Falha temporária ao processar a notificação.' }, 500);
  }
});
