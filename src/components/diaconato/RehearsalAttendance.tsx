import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';

type Entry = { pessoa_id: string; presenca: string | null; pessoa: { nome_completo: string } | null };
export function RehearsalAttendance({ module, rehearsalId, canEdit, revision }: { module: 'louvor' | 'coral'; rehearsalId: string; canEdit: boolean; revision: unknown }) {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<Entry[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true; setLoading(true); setError(false); setEntries([]);
    void supabase.from(`${module}_escalas`).select('pessoa_id,presenca,pessoa:pessoas(nome_completo)').eq('ensaio_id', rehearsalId).then(({ data,error }) => {
      if (!active) return;
      if (error) { setError(true); setLoading(false); return; }
      setEntries([...new Map(((data ?? []) as unknown as Entry[]).map(e => [e.pessoa_id,e])).values()].sort((a,b) => (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR'))); setLoading(false);
    });
    return () => { active = false; };
  }, [module, rehearsalId, revision]);
  const save = async () => {
    if (busy) return; setBusy(true);
    try {
      const { error } = await supabase.rpc('salvar_chamada_ensaio', { p_modulo: module, p_ensaio: rehearsalId, p_registros: entries.map(e => ({ pessoa_id:e.pessoa_id,presenca:e.presenca })) });
      if (error) throw error;
      showToast('Chamada salva. O evento foi marcado como realizado.', 'success');
    } catch (error) { showToast((error as { code?: string }).code === 'PGRST202' ? 'Aplique a atualização de assiduidade no banco.' : (error as { message?: string }).message ?? 'Não foi possível salvar a chamada.', 'error'); }
    finally { setBusy(false); }
  };
  return <Card className="mt-6 space-y-4 p-5"><h2 className="font-extrabold">Chamada do ensaio selecionado</h2><p className="text-xs text-surface-500">Registre a presença efetiva após o início do ensaio. Confirmação de escala não conta como presença.</p>
    {loading ? <p>Carregando chamada...</p> : error ? <p role="alert">Chamada indisponível. Confira a atualização do banco.</p> : !entries.length ? <p className="text-sm text-surface-500">Adicione os integrantes à escala para registrar a chamada.</p> : <><div className="grid gap-3 sm:grid-cols-2">{entries.map(e => <Select key={e.pessoa_id} label={e.pessoa?.nome_completo ?? 'Integrante'} value={e.presenca ?? ''} disabled={busy || !canEdit} onChange={event => setEntries(rows => rows.map(row => row.pessoa_id === e.pessoa_id ? { ...row,presenca:event.target.value || null } : row))}><option value="">Não registrado</option><option value="presente">Presente</option><option value="falta">Falta</option><option value="justificada">Falta justificada</option></Select>)}</div>{canEdit && <Button onClick={() => void save()} disabled={entries.some(e => !e.presenca)} loading={busy}>Salvar chamada</Button>}</>}
  </Card>;
}
