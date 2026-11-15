import { createClient } from 'npm:@supabase/supabase-js@2';
import QRCode from 'npm:qrcode@1.5.4';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSicrediCharge } from '../_shared/sicredi.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);
  const authorization = request.headers.get('Authorization');
  if (!authorization) return jsonResponse({ error: 'Sessão não encontrada.' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } } });
  const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return jsonResponse({ error: 'Sessão inválida.' }, 401);

  try {
    const { contributionId } = await request.json() as { contributionId?: string };
    if (!contributionId) return jsonResponse({ error: 'Cobrança não informada.' }, 400);
    const { data: contribution, error } = await userClient.from('contribuicoes_pix').select('*').eq('id', contributionId).eq('membro_auth_user_id', userData.user.id).maybeSingle();
    if (error || !contribution) return jsonResponse({ error: 'Cobrança não encontrada.' }, 404);
    if (contribution.status === 'pago') return jsonResponse({ contribution, qrCodeDataUrl: '' });

    const bankCharge = await getSicrediCharge(contribution.txid);
    await admin.from('pix_eventos').insert({ contribuicao_pix_id: contribution.id, txid: contribution.txid, tipo: 'consulta_manual', payload: bankCharge.raw });

    if (bankCharge.status === 'CONCLUIDA' && bankCharge.payment) {
      const { error: confirmationError } = await admin.rpc('registrar_contribuicao_pix_confirmada', {
        p_txid: contribution.txid,
        p_end_to_end_id: bankCharge.payment.endToEndId,
        p_valor_recebido: bankCharge.payment.value,
        p_horario: bankCharge.payment.paidAt,
        p_payload: bankCharge.raw,
      });
      if (confirmationError) throw confirmationError;
    } else if (bankCharge.status === 'REMOVIDA_PELO_USUARIO_RECEBEDOR' || bankCharge.status === 'REMOVIDA_PELO_PSP') {
      await admin.from('contribuicoes_pix').update({ status: 'cancelado' }).eq('id', contribution.id).neq('status', 'pago');
    } else if (contribution.expira_em && new Date(contribution.expira_em).getTime() < Date.now()) {
      await admin.from('contribuicoes_pix').update({ status: 'expirado' }).eq('id', contribution.id).neq('status', 'pago');
    }

    const { data: updated, error: reloadError } = await admin.from('contribuicoes_pix').select('*').eq('id', contribution.id).single();
    if (reloadError || !updated) throw reloadError;
    const code = updated.pix_copia_cola as string | null;
    const qrCodeDataUrl = updated.status === 'aguardando_pagamento' && code ? await QRCode.toDataURL(code, { errorCorrectionLevel: 'M', margin: 2, width: 420 }) : '';
    return jsonResponse({ contribution: updated, qrCodeDataUrl });
  } catch (cause) {
    console.error('sync-pix-charge:', cause);
    return jsonResponse({ error: 'Não foi possível consultar o pagamento agora.' }, 502);
  }
});
