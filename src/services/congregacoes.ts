import { supabase } from '@/lib/supabase';
import type { Congregacao } from '@/types/congregation';

export async function getCongregacoes(): Promise<Congregacao[]> {
  const { data, error } = await supabase
    .from('congregacoes')
    .select(
      'id, nome, nome_curto, cidade, estado, endereco, ativo, created_at, updated_at',
    )
    .eq('ativo', true)
    .order('nome');

  if (error) {
    throw error;
  }

  return (data ?? []) as Congregacao[];
}
