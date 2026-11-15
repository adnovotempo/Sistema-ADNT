import { supabase } from '@/lib/supabase';
import type { MemberReportFilters, MemberReportItem } from '@/types/relatorios';

const MEMBER_REPORT_SELECT = `
  id, familia_id, congregacao_id, nome_completo, nome_preferencial, dados_nao_aplicaveis,
  data_nascimento, sexo, estado_civil, conjuge_convertido, conjuge_id,
  cpf, rg, telefone, whatsapp, email, cep,
  endereco, numero, complemento, bairro, cidade, estado, data_cadastro,
  data_batismo, batizado_aguas, dons_musicais, instrumento_musical,
  cargos_eclesiasticos, cargos_administrativos, papel_familia,
  status, foto_url, observacoes, created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  familia:familias(id, nome),
  departamentos:pessoa_departamentos(ativo, departamento:departamentos(id, nome)),
  grupos:pessoa_grupos(ativo, grupo:grupos(id, nome))
`;

export function calculateAge(birthDate: string | null, reference = new Date()): number | null {
  if (!birthDate) return null;
  const [year, month, day] = birthDate.split('-').map(Number);
  let age = reference.getFullYear() - year;
  const currentMonth = reference.getMonth() + 1;
  if (currentMonth < month || (currentMonth === month && reference.getDate() < day)) age -= 1;
  return age;
}

export { getMissingImportantFields } from '@/utils/memberCompleteness';

export async function listMemberReport(filters: MemberReportFilters = {}): Promise<MemberReportItem[]> {
  const pageSize = 1000;
  const all: MemberReportItem[] = [];

  for (let page = 0; page < 10; page += 1) {
    let query = supabase
      .from('pessoas')
      .select(MEMBER_REPORT_SELECT)
      .order('nome_completo', { ascending: true })
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.sexo) query = query.eq('sexo', filters.sexo);

    const { data, error } = await query;
    if (error) throw error;
    const pageItems = (data ?? []) as unknown as MemberReportItem[];
    all.push(...pageItems);
    if (pageItems.length < pageSize) break;
  }

  const search = filters.busca?.trim().toLocaleLowerCase('pt-BR');
  return all.filter((item) => {
    const age = calculateAge(item.data_nascimento);
    const activeDepartments = (item.departamentos ?? []).filter((link) => link.ativo);
    const activeGroups = (item.grupos ?? []).filter((link) => link.ativo);
    if (search && !`${item.nome_completo} ${item.nome_preferencial ?? ''} ${item.email ?? ''} ${item.telefone ?? ''} ${item.whatsapp ?? ''}`.toLocaleLowerCase('pt-BR').includes(search)) return false;
    if (filters.idadeMinima !== undefined && (age === null || age < filters.idadeMinima)) return false;
    if (filters.idadeMaxima !== undefined && (age === null || age > filters.idadeMaxima)) return false;
    if (filters.departamentoId && !activeDepartments.some((link) => link.departamento?.id === filters.departamentoId)) return false;
    if (filters.grupoId && !activeGroups.some((link) => link.grupo?.id === filters.grupoId)) return false;
    if (filters.familia === 'com_familia' && !item.familia_id) return false;
    if (filters.familia === 'sem_familia' && item.familia_id) return false;
    return true;
  });
}
