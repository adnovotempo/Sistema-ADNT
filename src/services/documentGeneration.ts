import { supabase } from '@/lib/supabase';
import type { PessoaSelectOption } from '@/types/pessoa';

// Só os dados de seleção, sempre sob o RLS existente. Inclui cadastros inativos.
export async function listDocumentPeople(congregationId: string): Promise<PessoaSelectOption[]> {
  const items: PessoaSelectOption[] = [];
  for (let start=0; ; start+=1000) {
    const {data,error} = await supabase.from('pessoas').select('id, congregacao_id, nome_completo, status')
      .eq('congregacao_id',congregationId).order('nome_completo').order('id').range(start,start+999);
    if (error) throw error;
    items.push(...(data || []) as PessoaSelectOption[]);
    if (!data || data.length<1000) return items;
  }
}
