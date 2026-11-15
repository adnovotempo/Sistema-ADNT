import { createClient } from 'npm:@supabase/supabase-js@2';
import QRCode from 'npm:qrcode@1.5.4';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createSicrediCharge } from '../_shared/sicredi.ts';

const allowedKinds = new Set(['dizimo', 'oferta', 'contribuicao']);
const labels: Record<string, string> = { dizimo: 'Dízimo', oferta: 'Oferta', contribuicao: 'Contribuição' };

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
    const body = await request.json() as { tipo?: string; valor?: number };
    const value = Number(body.valor);
    if (!body.tipo || !allowedKinds.has(body.tipo) || !Number.isFinite(value) || value < 1 || value > 999999.99) {
      return jsonResponse({ error: 'Informe um tipo e um valor válido entre R$ 1,00 e R$ 999.999,99.' }, 400);
    }

    const { data: member, error: memberError } = await admin
      .from('portal_membros')
      .select('pessoa_id, ativo, pessoa:pessoas!portal_membros_pessoa_id_fkey(id, nome_completo, nome_preferencial, congregacao_id, status)')
      .eq('auth_user_id', userData.user.id)
      .eq('ativo', true)
      .maybeSingle();
    const person = member?.pessoa as unknown as { id: string; nome_completo: string; nome_preferencial: string | null; congregacao_id: string; status: string } | null;
    if (memberError || !member || !person || person.status === 'inativo') return jsonResponse({ error: 'Seu acesso ao Portal do Membro não está ativo.' }, 403);

    const txid = crypto.randomUUID().replaceAll('-', '');
    const personName = person.nome_preferencial || person.nome_completo;
    const roundedValue = Math.round(value * 100) / 100;
    const { data: contribution, error: insertError } = await admin.from('contribuicoes_pix').insert({
      membro_auth_user_id: userData.user.id,
      pessoa_id: person.id,
      pessoa_nome: person.nome_completo,
      congregacao_id: person.congregacao_id,
      tipo: body.tipo,
      valor_solicitado: roundedValue,
      txid,
      status: 'criando',
    }).select('*').single();
    if (insertError || !contribution) throw new Error('Não foi possível registrar a cobrança.');

    try {
      const bankCharge = await createSicrediCharge({ txid, value: roundedValue, payerName: personName, description: `${labels[body.tipo]} - AD Novo Tempo` });
      const { data: updated, error: updateError } = await admin.from('contribuicoes_pix').update({
        status: 'aguardando_pagamento',
        pix_copia_cola: bankCharge.pixCopyPaste,
        location: bankCharge.location,
        expira_em: bankCharge.expiresAt,
        erro_codigo: null,
        erro_mensagem: null,
      }).eq('id', contribution.id).select('*').single();
      if (updateError || !updated || !bankCharge.pixCopyPaste) throw new Error('A cobrança foi criada, mas não pôde ser apresentada.');

      await admin.from('pix_eventos').insert({ contribuicao_pix_id: contribution.id, txid, tipo: 'cobranca_criada', payload: bankCharge.raw });
      const qrCodeDataUrl = await QRCode.toDataURL(bankCharge.pixCopyPaste, { errorCorrectionLevel: 'M', margin: 2, width: 420 });
      return jsonResponse({ contribution: updated, qrCodeDataUrl });
    } catch (cause) {
      await admin.from('contribuicoes_pix').update({ status: 'erro', erro_codigo: 'SICREDI_CREATE_ERROR', erro_mensagem: cause instanceof Error ? cause.message : 'Falha bancária' }).eq('id', contribution.id);
      throw cause;
    }
  } catch (cause) {
    console.error('create-pix-charge:', cause);
    return jsonResponse({ error: 'Não foi possível gerar o Pix agora. Tente novamente mais tarde.' }, 502);
  }
});
