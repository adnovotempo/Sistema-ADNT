import { createClient, type User } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';

async function findUserByEmail(admin: ReturnType<typeof createClient>, email: string): Promise<User | null> {
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase());
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
  return null;
}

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
    const { data: allowed, error: permissionError } = await userClient.rpc('has_permission', { p_code: 'pessoas.editar' });
    if (permissionError || !allowed) return jsonResponse({ error: 'Você não possui permissão para conceder este acesso.' }, 403);

    const body = await request.json() as { pessoaId?: string; email?: string; resend?: boolean };
    const email = body.email?.trim().toLowerCase();
    if (!body.pessoaId || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return jsonResponse({ error: 'Cadastre um e-mail válido para esta pessoa.' }, 400);

    // A leitura usa o próprio JWT do administrador e, portanto, respeita o
    // escopo de congregação definido pelas policies de pessoas.
    const { data: person, error: personError } = await userClient.from('pessoas').select('id, nome_completo, email, status').eq('id', body.pessoaId).maybeSingle();
    if (personError || !person) return jsonResponse({ error: 'Pessoa não encontrada no seu escopo de acesso.' }, 404);
    if (person.status !== 'ativo') return jsonResponse({ error: 'Ative o cadastro da pessoa antes de liberar o portal.' }, 400);
    if (person.email?.trim().toLowerCase() !== email) return jsonResponse({ error: 'O e-mail informado não corresponde ao cadastro da pessoa.' }, 400);

    let authUser = await findUserByEmail(admin, email);
    if (body.resend === true) {
      const { data: link, error: linkError } = await admin.from('portal_membros')
        .select('auth_user_id, ativo').eq('pessoa_id', person.id).maybeSingle();
      if (linkError) throw linkError;
      if (!authUser || !link?.ativo || link.auth_user_id !== authUser.id) {
        return jsonResponse({ error: 'Confirme o e-mail e o vínculo ativo antes de reenviar o acesso.' }, 409);
      }
      const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: activationUrl() });
      if (error) {
        console.error('provision-member-access: auth recovery', error.code, error.status);
        return jsonResponse({ error: 'O Supabase Auth recusou a solicitação de reenvio.' }, 502);
      }
      return jsonResponse({ success: true, resent: true });
    }

    let invited = false;
    if (!authUser) {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: activationUrl(),
        data: { nome: person.nome_completo, portal: 'membro' },
      });
      if (error || !data.user) {
        console.error('provision-member-access: auth invite', error?.code, error?.status);
        return jsonResponse({ error: 'O Supabase Auth recusou a solicitação de convite.' }, 502);
      }
      authUser = data.user;
      invited = true;
    }

    const { error: upsertError } = await admin.from('portal_membros').upsert({
      auth_user_id: authUser.id,
      pessoa_id: person.id,
      ativo: true,
      criado_por: userData.user.id,
    }, { onConflict: 'pessoa_id' });
    if (upsertError) throw upsertError;

    return jsonResponse({ success: true, invited });
  } catch (cause) {
    console.error('provision-member-access:', cause);
    return jsonResponse({ error: 'Não foi possível concluir a operação de acesso ao portal.' }, 500);
  }
});

function activationUrl(): string {
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL')?.trim() || 'https://sistemanovotempo.netlify.app').replace(/\/+$/, '');
  if (new URL(siteUrl).protocol !== 'https:') throw new Error('PUBLIC_SITE_URL deve usar HTTPS.');
  return `${siteUrl}/membro/ativar`;
}
