import { useEffect, useState } from 'react';
import { ArrowLeft, Group, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { createGroup, getGroupById, updateGroup } from '@/services/grupos';
import type { GroupInput } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

export function GroupFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { showToast } = useToast();
  const [form, setForm] = useState({ congregacao_id: congregacaoAtualId ?? '', nome: '', descricao: '', ativo: true });
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => { if (!id) return; let active = true; void getGroupById(id).then((item) => { if (!active || !item) { if (active) setError(true); return; } setForm({ congregacao_id: item.congregacao_id, nome: item.nome, descricao: item.descricao ?? '', ativo: item.ativo }); }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [id]);
  const submit = async () => { if (!form.congregacao_id || !form.nome.trim()) { showToast('Informe a congregação e o nome do grupo.', 'error'); return; } const payload: GroupInput = { congregacao_id: form.congregacao_id, nome: form.nome.trim(), descricao: form.descricao.trim() || null, ativo: form.ativo }; setSaving(true); try { if (id) await updateGroup(id, payload); else await createGroup(payload); showToast(editing ? 'Grupo atualizado.' : 'Grupo criado.', 'success'); navigate('/dashboard/grupos'); } catch { showToast('Não foi possível salvar. Verifique se já existe um grupo com este nome.', 'error'); } finally { setSaving(false); } };

  if (loading) return <div className="container-page py-10"><div className="h-96 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Grupo não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/grupos')}>Voltar</Button></Card></div>;
  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/grupos')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos grupos</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Group size={26} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Organização</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{editing ? 'Editar grupo' : 'Novo grupo'}</h1></div></div><Card className="mt-8 p-5 sm:p-7"><div className="grid gap-5 md:grid-cols-2"><Select label="Congregação *" name="congregacao_id" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Input label="Nome *" name="nome" value={form.nome} onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))} placeholder="Ex.: Grupo de louvor" /><div className="md:col-span-2"><Textarea label="Descrição" name="descricao" rows={5} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} placeholder="Finalidade, dias de reunião e outras informações" /></div><label className="md:col-span-2 flex items-center gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.ativo} onChange={(event) => setForm((current) => ({ ...current, ativo: event.target.checked }))} className="h-4 w-4 accent-primary-600" /><span><span className="block text-sm font-bold text-surface-900">Grupo ativo</span><span className="text-xs text-surface-500">Grupos ativos podem receber participantes de qualquer departamento.</span></span></label></div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/grupos')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar</Button></div></Card></div>;
}
