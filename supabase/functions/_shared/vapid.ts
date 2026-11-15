import { createECDH } from 'node:crypto';
import { Buffer } from 'node:buffer';

// Usa somente o par já cadastrado. Não gera nem modifica Secrets.
export function getExistingVapidConfig() {
  const publicKey = Deno.env.get('WEB_PUSH_VAPID_PUBLIC_KEY')?.trim();
  const privateKey = Deno.env.get('WEB_PUSH_VAPID_PRIVATE_KEY')?.trim();
  const subject = Deno.env.get('WEB_PUSH_VAPID_SUBJECT')?.trim();
  if (!publicKey || !privateKey || !subject) throw new Error('Configuração VAPID incompleta.');
  const curve = createECDH('prime256v1');
  curve.setPrivateKey(Buffer.from(privateKey, 'base64url'));
  if (!curve.getPublicKey().equals(Buffer.from(publicKey, 'base64url'))) throw new Error('Par VAPID incompatível.');
  if (!/^(mailto:|https:\/\/)/.test(subject)) throw new Error('Contato VAPID inválido.');
  return { publicKey, privateKey, subject };
}
