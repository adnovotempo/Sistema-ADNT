import { getExistingVapidConfig } from '../_shared/vapid.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  let body: { comunicadoId?: string; test?: boolean } = {};
  try { const parsed = await request.json(); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed; } catch { /* cron pode enviar corpo vazio */ }
  let authenticatedUserId: string | null = null;

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const authorization = request.headers.get('Authorization');
  const expectedSecret = Deno.env.get('CARD_ALERTS_CRON_SECRET');
  const isCronRequest = Boolean(expectedSecret && request.headers.get('x-cron-secret') === expectedSecret);

  if (!isCronRequest) {
    if (!authorization) return jsonResponse({ error: 'Não autorizado.' }, 401);
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: 'Sessão inválida.' }, 401);
    authenticatedUserId = userData.user.id;
    if (body.test !== true) {
      const { data: allowed, error: permissionError } = await userClient.rpc('has_permission', { p_code: 'comunicacao.gerenciar' });
      if (permissionError || !allowed) return jsonResponse({ error: 'Sem permissão para enviar notificações.' }, 403);
    }
  }

  try {
    const { publicKey, privateKey, subject } = getExistingVapidConfig();
    webpush.setVapidDetails(subject, publicKey, privateKey);
  } catch {
    return jsonResponse({ error: 'Verifique os três Secrets VAPID e a correspondência do par existente.' }, 503);
  }
  const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // O teste é sempre restrito à conta autenticada, sem processar a fila geral.
  if (body.test === true) {
    if (!authenticatedUserId) return jsonResponse({ error: 'Faça login para enviar um teste.' }, 401);
    const { data: subscriptions, error } = await admin.from('push_subscriptions')
      .select('id, endpoint, p256dh, auth_key').eq('auth_user_id', authenticatedUserId).eq('ativo', true);
    if (error) return jsonResponse({ error: 'Não foi possível consultar seus aparelhos.' }, 500);
    let sent = 0;
    for (const subscription of subscriptions ?? []) {
      try {
        await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth_key } },
          JSON.stringify({ title: 'Notificações AD Novo Tempo', body: 'Tudo certo! Este aparelho pode receber os avisos da igreja.', url: '/membro', tag: 'adnt-push-test' }));
        sent += 1;
      } catch (cause) {
        const statusCode = cause && typeof cause === 'object' && 'statusCode' in cause ? Number(cause.statusCode) : 0;
        if (statusCode === 404 || statusCode === 410) await admin.from('push_subscriptions').update({ ativo: false }).eq('id', subscription.id);
        console.error('push test delivery failed', statusCode);
      }
    }
    return jsonResponse({ sent, processed: subscriptions?.length ?? 0 });
  }

  if (isCronRequest) {
    const { error: processError } = await admin.rpc('processar_alertas_cartoes');
    if (processError) return jsonResponse({ error: 'Não foi possível processar os vencimentos.' }, 500);
  }

  const { data: enqueuedCommunications, error: communicationError } = await admin.rpc(
    'enfileirar_notificacoes_comunicados',
    { p_comunicado_id: body.comunicadoId ?? null },
  );
  if (communicationError) return jsonResponse({ error: 'Não foi possível processar os comunicados.' }, 500);

  const { data: activeSubscriptions, error: subscriptionsError } = await admin
    .from('push_subscriptions')
    .select('id, auth_user_id, endpoint, p256dh, auth_key')
    .eq('ativo', true);
  if (subscriptionsError) return jsonResponse({ error: 'Não foi possível carregar os aparelhos autorizados.' }, 500);

  const authUserIds = [...new Set((activeSubscriptions ?? []).map((subscription) => subscription.auth_user_id))];
  if (authUserIds.length === 0) {
    return jsonResponse({ processed: 0, sent: 0, enqueuedCommunications: Number(enqueuedCommunications ?? 0) });
  }

  const { data: notifications, error } = await admin
    .from('notificacoes_usuario')
    .select('id, auth_user_id, titulo, mensagem, link_url')
    .is('push_enviado_em', null)
    .in('auth_user_id', authUserIds)
    .order('created_at')
    .limit(200);
  if (error) return jsonResponse({ error: 'Não foi possível carregar as notificações.' }, 500);

  let sent = 0;
  for (const notification of notifications ?? []) {
    const subscriptions = (activeSubscriptions ?? []).filter((subscription) => subscription.auth_user_id === notification.auth_user_id);
    let delivered = false;
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth_key } }, JSON.stringify({ title: notification.titulo, body: notification.mensagem, url: notification.link_url || '/membro', tag: notification.id }));
        delivered = true; sent += 1;
      } catch (cause) {
        const statusCode = cause && typeof cause === 'object' && 'statusCode' in cause ? Number(cause.statusCode) : 0;
        if (statusCode === 404 || statusCode === 410) await admin.from('push_subscriptions').update({ ativo: false }).eq('id', subscription.id);
        console.error('push delivery failed', statusCode);
      }
    }
    if (delivered) await admin.from('notificacoes_usuario').update({ push_enviado_em: new Date().toISOString() }).eq('id', notification.id);
  }
  return jsonResponse({
    processed: notifications?.length ?? 0,
    sent,
    enqueuedCommunications: Number(enqueuedCommunications ?? 0),
  });
});
