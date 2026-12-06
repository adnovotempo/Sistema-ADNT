import { supabase } from '@/lib/supabase';
import type { Department, DepartmentInput, OrganizationMember } from '@/types/organizacao';

const DEPARTMENT_SELECT = `
  id, congregacao_id, nome, descricao, logo_path, idade_minima, idade_maxima,
  criterio_sexo, criterio_estado_civil, ativo, created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  membros:pessoa_departamentos(id, ativo)
`;

export async function listDepartments(congregacaoId?: string): Promise<Department[]> {
  let query = supabase
    .from('departamentos')
    .select(DEPARTMENT_SELECT)
    .order('nome', { ascending: true });

  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);

  const { data, error } = await query;
  if (error) throw error;
  return Promise.all(((data ?? []) as unknown as Department[]).map(withLogo));
}

export async function getDepartmentById(id: string): Promise<Department | null> {
  const { data, error } = await supabase
    .from('departamentos')
    .select(DEPARTMENT_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data ? withLogo(data as unknown as Department) : null;
}

export async function createDepartment(input: DepartmentInput): Promise<Department> {
  const { data, error } = await supabase
    .from('departamentos')
    .insert(input)
    .select(DEPARTMENT_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as Department;
}

export async function updateDepartment(id: string, input: DepartmentInput): Promise<Department> {
  const { data, error } = await supabase
    .from('departamentos')
    .update(input)
    .eq('id', id)
    .select(DEPARTMENT_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as Department;
}

export async function deleteDepartment(id: string): Promise<void> {
  const { error } = await supabase.from('departamentos').delete().eq('id', id);
  if (error) throw error;
}

export async function listDepartmentMembers(departamentoId: string): Promise<OrganizationMember[]> {
  const { data, error } = await supabase
    .from('pessoa_departamentos')
    .select(`
      id, pessoa_id, funcao, data_entrada, ativo,
      pessoa:pessoas(id, nome_completo, telefone, whatsapp, email, foto_url, status)
    `)
    .eq('departamento_id', departamentoId)
    .eq('ativo', true)
    .order('data_entrada', { ascending: false });

  if (error) throw error;
  const items = (data ?? []) as unknown as OrganizationMember[];
  return items.sort((a, b) => (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR'));
}

export async function addDepartmentMember(departamentoId: string, pessoaId: string, funcao?: string): Promise<void> {
  const { error } = await supabase.rpc('vincular_pessoa_departamento', {
    p_departamento_id: departamentoId,
    p_pessoa_id: pessoaId,
    p_funcao: funcao?.trim() || null,
  });
  if (error) throw error;
}

export interface DepartmentRecommendation {
  pessoa_id: string;
  nome_completo: string;
  idade: number | null;
  departamento_atual: string | null;
}

/** Pessoas que combinam com os critérios de idade, sexo e estado civil do departamento. */
export async function listDepartmentRecommendations(departamentoId: string): Promise<DepartmentRecommendation[]> {
  const { data, error } = await supabase.rpc('recomendacoes_departamento', { p_departamento: departamentoId });
  if (error) throw error;
  return (data ?? []) as DepartmentRecommendation[];
}

/** Inclui várias pessoas, uma por vez, e informa quantas não puderam entrar. */
export async function addManyMembers(personIds: string[], add: (personId: string) => Promise<void>): Promise<{ added: number; failed: number }> {
  let added = 0;
  for (const personId of personIds) {
    try { await add(personId); added += 1; } catch { /* conta como falha e segue */ }
  }
  return { added, failed: personIds.length - added };
}

export async function removeDepartmentMember(vinculoId: string): Promise<void> {
  const { error } = await supabase
    .from('pessoa_departamentos')
    .update({ ativo: false, data_saida: new Date().toISOString().slice(0, 10) })
    .eq('id', vinculoId);

  if (error) throw error;
}

export async function listDepartmentLeadership(id: string): Promise<OrganizationMember[]> {
 const { data, error } = await supabase.from('departamento_lideranca').select('id,pessoa_id,funcao,data_entrada,ativo,pessoa:pessoas(id,nome_completo,telefone,whatsapp,email,foto_url,status)').eq('departamento_id',id).eq('ativo',true).order('data_entrada');
 if(error) throw error;
 return (data ?? []) as unknown as OrganizationMember[];
}
export async function addDepartmentLeader(departamentoId: string,pessoaId: string,funcao?: string) {
 const {error}=await supabase.from('departamento_lideranca').upsert({departamento_id:departamentoId,pessoa_id:pessoaId,funcao,ativo:true},{onConflict:'departamento_id,pessoa_id'});
 if(error) throw error;
}
export async function removeDepartmentLeader(id: string) {
 const {error}=await supabase.from('departamento_lideranca').update({ativo:false}).eq('id',id);
 if(error) throw error;
}
export async function updateDepartmentRole(id: string,funcao: string,leadership=false) {
 const {error}=await supabase.from(leadership?'departamento_lideranca':'pessoa_departamentos').update({funcao}).eq('id',id);
 if(error) throw error;
}
export async function uploadDepartmentLogo(file: File,congregacaoId: string): Promise<string> {
 const extensions: Record<string,string>={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
 if(!extensions[file.type] || file.size>5*1024*1024) throw new Error('Use PNG, JPG ou WebP de até 5 MB.');
 const path=`${congregacaoId}/${crypto.randomUUID()}.${extensions[file.type]}`;
 const {error}=await supabase.storage.from('departamentos-logos').upload(path,file,{contentType:file.type,upsert:false});
 if(error) throw error;
 return path;
}
export async function removeDepartmentLogo(path: string) {
 const {error}=await supabase.storage.from('departamentos-logos').remove([path]);
 if(error) throw error;
}
async function withLogo(item: Department): Promise<Department> {
 if(!item.logo_path) return {...item,logo_url:null};
 const {data}=await supabase.storage.from('departamentos-logos').createSignedUrl(item.logo_path,3600);
 return {...item,logo_url:data?.signedUrl ?? null};
}
