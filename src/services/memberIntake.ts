import { supabase } from '@/lib/supabase';

export async function sendVisitor(congregation: string, name: string, phone: string, address: string) {
  const { error } = await supabase.rpc('enviar_pre_cadastro_visitante', {
    p_congregacao: congregation,
    p_nome: name.trim(),
    p_telefone: phone.replace(/\D/g, ''),
    p_endereco: address.trim(),
  });
  if (error) throw error;
}
export async function registerVisit(congregation: string, name: string, phone: string, address: string, visitedAt: string, age: number | null) {
  const { error } = await supabase.rpc('registrar_visita', { p_congregacao: congregation, p_nome: name.trim(), p_telefone: phone.replace(/\D/g, ''), p_endereco: address.trim(), p_visita: visitedAt, p_idade: age });
  if (error) throw error;
}
export async function markVisitorContact(id: string) {
  const { error } = await supabase.rpc('marcar_contato_visitante', { p_visitante: id });
  if (error) throw error;
}

export async function sendPrayerRequest(message: string) {
  const { error } = await supabase.rpc('enviar_pedido_oracao', { p_pedido: message.trim() });
  if (error) throw error;
}

export async function listVisitors(congregation?: string) {
  let query = supabase.from('pre_cadastros_visitantes').select('id, congregacao_id, nome, telefone, endereco, created_at, visita_em, idade, contato_em')
    .order('created_at', { ascending: false });
  if (congregation) query = query.eq('congregacao_id', congregation);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function listPrayerRequests(congregation?: string) {
  let query = supabase.from('pedidos_oracao').select('id, pedido, created_at')
    .order('created_at', { ascending: false });
  if (congregation) query = query.eq('congregacao_id', congregation);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
