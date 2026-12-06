import { supabase } from "@/lib/supabase";
import type {
  ContributionKind,
  MemberPortalAccess,
  MemberProfile,
  PixChargeResult,
  MemberContributionRecord,
} from "@/types/member";

const MEMBER_PROFILE_SELECT = `
  auth_user_id,
  pessoa_id,
  ativo,
  pessoa:pessoas!portal_membros_pessoa_id_fkey(
    id,
    congregacao_id,
    nome_completo,
    nome_preferencial,
    foto_url,
    email,
    telefone,
    data_nascimento, sexo, cpf, rg, whatsapp, cep, endereco, numero, bairro, cidade, estado, dados_nao_aplicaveis,
    congregacao:congregacoes(id, nome, nome_curto)
  )
`;

export async function getCurrentMemberProfile(): Promise<MemberProfile | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) return null;

  const { data, error } = await supabase
    .from("portal_membros")
    .select(MEMBER_PROFILE_SELECT)
    .eq("auth_user_id", user.id)
    .eq("ativo", true)
    .maybeSingle();

  if (error) throw error;
  if (!data || !data.pessoa) return null;

  return data as unknown as MemberProfile;
}

export async function listMemberContributions(): Promise<
  MemberContributionRecord[]
> {
  const records: MemberContributionRecord[] = [];
  for (let offset = 0; ; offset += 200) {
    const { data, error } = await supabase.rpc(
      "listar_historico_contribuicoes_membro",
      { p_limite: 200, p_offset: offset },
    );
    if (error) throw error;
    const batch = (data ?? []) as MemberContributionRecord[];
    records.push(...batch);
    if (batch.length < 200) return records;
  }
}

export async function functionErrorMessage(error: unknown, fallback = "Não foi possível concluir a operação Pix."): Promise<string> {
  if (error && typeof error === "object" && "context" in error) {
    const context = (error as { context?: Response }).context;
    if (context) {
      try {
        const body = (await context.clone().json()) as { error?: string };
        if (body.error) return body.error;
      } catch {
        // Mantém a mensagem pública genérica quando a resposta não é JSON.
      }
    }
  }
  return fallback;
}

export async function createPixCharge(
  tipo: ContributionKind,
  valor: number,
): Promise<PixChargeResult> {
  const { data, error } = await supabase.functions.invoke("create-pix-charge", {
    body: { tipo, valor },
  });

  if (error) throw new Error(await functionErrorMessage(error));
  return data as PixChargeResult;
}

export async function syncPixContribution(
  contributionId: string,
): Promise<PixChargeResult> {
  const { data, error } = await supabase.functions.invoke("sync-pix-charge", {
    body: { contributionId },
  });

  if (error) throw new Error(await functionErrorMessage(error));
  return data as PixChargeResult;
}

export async function getMemberPortalAccess(
  pessoaId: string,
): Promise<MemberPortalAccess | null> {
  const { data, error } = await supabase
    .from("portal_membros")
    .select("auth_user_id, pessoa_id, ativo, created_at")
    .eq("pessoa_id", pessoaId)
    .maybeSingle();

  if (error) throw error;
  return data as MemberPortalAccess | null;
}

export async function inviteMemberPortalAccess(
  pessoaId: string,
  email: string,
): Promise<{ invited: boolean }> {
  const { data, error } = await supabase.functions.invoke<{ success: boolean; invited: boolean }>("provision-member-access", {
    body: { pessoaId, email },
  });

  if (error) throw new Error(await functionErrorMessage(error, "Não foi possível confirmar a solicitação de acesso ao Portal do Membro."));
  if (data?.success !== true || typeof data.invited !== "boolean") {
    throw new Error("O serviço do Portal do Membro retornou uma resposta inesperada.");
  }
  return { invited: data.invited };
}

export async function setMemberPortalAccessActive(
  pessoaId: string,
  ativo: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("portal_membros")
    .update({ ativo })
    .eq("pessoa_id", pessoaId);

  if (error) throw error;
}

export async function resendMemberPortalAccess(pessoaId: string, email: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ success: boolean; resent: boolean }>("provision-member-access", {
    body: { pessoaId, email, resend: true },
  });
  if (error) throw new Error(await functionErrorMessage(error, "Não foi possível confirmar o reenvio do acesso."));
  if (data?.success !== true || data.resent !== true) throw new Error("O serviço não confirmou o reenvio do acesso.");
}

export async function updateOwnMemberProfile(
  preferredName: string | null,
  photoPath: string | null,
): Promise<void> {
  const { error } = await supabase.rpc("atualizar_perfil_proprio_membro", {
    p_nome_preferencial: preferredName,
    p_foto_url: photoPath,
  });
  if (error) throw error;
}
