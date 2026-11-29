import { supabase } from '@/lib/supabase';
import { APP_BASE, assetUrl } from '@/lib/appPaths';

function urlBase64ToUint8Array(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

export function supportsPushNotifications() {
  return window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export interface PushSetup {
  userId: string;
  key: Uint8Array;
  registration: ServiceWorkerRegistration;
  subscription: PushSubscription | null;
  replaceSubscription: boolean;
  previousRecordId: string | null;
}

// Prepara a configuração sem pedir permissão. Assim o clique permanece o gesto
// que inicia a permissão e a inscrição, também nos navegadores móveis.
export async function preparePushNotifications(): Promise<PushSetup> {
  if (!supportsPushNotifications()) throw new Error('Use um navegador compatível com HTTPS. No iPhone, abra o aplicativo pela Tela de Início.');
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error('Entre novamente na sua conta para ativar as notificações.');
  const { data: config, error: configError } = await supabase.functions.invoke('get-push-public-key', { body: {} });
  if (configError || typeof config?.publicKey !== 'string') throw new Error('Não foi possível preparar as notificações. Confira se a função get-push-public-key foi publicada no Supabase.');
  let key: Uint8Array;
  try {
    key = urlBase64ToUint8Array(config.publicKey);
    if (key.length !== 65 || key[0] !== 4) throw new Error();
  } catch { throw new Error('A configuração pública das notificações é inválida. Avise a administração.'); }
  await navigator.serviceWorker.register(assetUrl('/sw.js'), { scope: APP_BASE });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('O aplicativo ainda não está pronto. Atualize a página e tente novamente.')), 15000); }),
  ]).finally(() => clearTimeout(timeout));
  const subscription = await registration.pushManager.getSubscription();
  let replaceSubscription = false;
  let previousRecordId: string | null = null;
  if (subscription) {
    const { data: own, error } = await supabase.from('push_subscriptions').select('id').eq('endpoint', subscription.endpoint).eq('auth_user_id', auth.user.id).maybeSingle();
    if (error) throw new Error('Não foi possível verificar o cadastro deste aparelho. Tente novamente.');
    const previousKey = subscription.options.applicationServerKey;
    const sameKey = previousKey && new Uint8Array(previousKey).length === key.length && new Uint8Array(previousKey).every((value, index) => value === key[index]);
    previousRecordId = own?.id ?? null;
    // Uma inscrição de outra conta não é transferida contornando o RLS.
    replaceSubscription = !own || !sameKey;
  }
  return { userId: auth.user.id, key, registration, subscription, replaceSubscription, previousRecordId };
}

export async function enablePushNotifications(setup: PushSetup): Promise<void> {
  if (!supportsPushNotifications()) throw new Error('Este navegador não oferece notificações web.');
  if (Notification.permission === 'denied') throw new Error('As notificações estão bloqueadas. Libere a permissão nas configurações do navegador ou do aparelho.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('A permissão de notificações não foi concedida.');
  let subscription = setup.subscription;
  if (subscription && setup.replaceSubscription) {
    if (!await subscription.unsubscribe()) throw new Error('Não foi possível renovar a inscrição deste aparelho. Tente novamente.');
    subscription = null;
  }
  subscription ??= await setup.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: setup.key });
  const serialized = subscription.toJSON();
  const { data: current, error: authError } = await supabase.auth.getUser();
  if (authError || current.user?.id !== setup.userId) throw new Error('A conta foi alterada ou a sessão expirou. Atualize a página e ative as notificações novamente.');
  if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys?.auth) throw new Error('Não foi possível registrar a inscrição deste aparelho.');
  const { data: saved, error } = await supabase.from('push_subscriptions').upsert({
    auth_user_id: setup.userId,
    endpoint: serialized.endpoint,
    p256dh: serialized.keys.p256dh,
    auth_key: serialized.keys.auth,
    user_agent: navigator.userAgent,
    ativo: true,
  }, { onConflict: 'endpoint' }).select('id').single();
  if (error || !saved?.id) throw new Error('A permissão foi concedida, mas não foi possível salvar o aparelho. Clique em Ativar notificações para tentar novamente.');
  if (setup.replaceSubscription && setup.previousRecordId) {
    await supabase.from('push_subscriptions').update({ ativo: false }).eq('id', setup.previousRecordId);
  }
}

export async function testPushNotifications(): Promise<number> {
  const { data, error } = await supabase.functions.invoke('send-card-expiry-notifications', { body: { test: true } });
  if (error) throw new Error('Não foi possível enviar o teste. Confira se a função de envio foi atualizada e se o par VAPID está correto.');
  if (!data?.sent) throw new Error('O serviço não confirmou o envio. Ative novamente as notificações deste aparelho e tente outra vez.');
  return Number(data.sent);
}
