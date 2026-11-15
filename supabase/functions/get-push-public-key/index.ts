import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

export async function handlePublicPushKey(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return respond({ error: 'Método não permitido.' }, 405);
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return respond({ error: 'Faça login para ativar as notificações.' }, 401);
  try {
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authorization } }, auth: { persistSession: false },
    });
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return respond({ error: 'Sessão inválida. Entre novamente.' }, 401);
    // Nenhum Secret privado é lido ou devolvido por esta função.
    const publicKey = Deno.env.get('WEB_PUSH_VAPID_PUBLIC_KEY')?.trim();
    if (!publicKey || !/^[A-Za-z0-9_-]{87}=?$/.test(publicKey)) return respond({ error: 'Configuração pública de notificações indisponível.' }, 503);
    const bytes = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + (publicKey.endsWith('=') ? '' : '=')), c => c.charCodeAt(0));
    if (bytes.length !== 65 || bytes[0] !== 4) return respond({ error: 'Configuração pública de notificações inválida.' }, 503);
    return respond({ publicKey });
  } catch {
    return respond({ error: 'Não foi possível consultar a configuração de notificações.' }, 503);
  }
}
Deno.serve(handlePublicPushKey);
