import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { createDepartment, getDepartmentById, updateDepartment, uploadDepartmentLogo, removeDepartmentLogo } from '@/services/departamentos';
import type { DepartmentCivilCriterion, DepartmentInput, DepartmentSexCriterion } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

export function DepartmentFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { showToast } = useToast();
  const [form, setForm] = useState({ congregacao_id: congregacaoAtualId ?? '', nome: '', descricao: '', idade_minima: '', idade_maxima: '', criterio_sexo: 'todos' as DepartmentSexCriterion, criterio_estado_civil: 'todos' as DepartmentCivilCriterion, ativo: true });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!logoFile) { setPreview(null); return; }
    const url = URL.createObjectURL(logoFile); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getDepartmentById(id).then((item) => {
      if (!active || !item) { if (active) setError(true); return; }
      setLogoPath(item.logo_path ?? null); setLogoUrl(item.logo_url ?? null);
      setForm({ congregacao_id: item.congregacao_id, nome: item.nome, descricao: item.descricao ?? '', idade_minima: item.idade_minima?.toString() ?? '', idade_maxima: item.idade_maxima?.toString() ?? '', criterio_sexo: item.criterio_sexo, criterio_estado_civil: item.criterio_estado_civil, ativo: item.ativo });
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const submit = async () => {
    if (saving) return;
    if (!form.congregacao_id || !form.nome.trim()) { showToast('Informe a congregação e o nome do departamento.', 'error'); return; }
    const minimum = form.idade_minima === '' ? null : Number(form.idade_minima);
    const maximum = form.idade_maxima === '' ? null : Number(form.idade_maxima);
    if ((minimum !== null && minimum < 0) || (maximum !== null && maximum < 0) || (minimum !== null && maximum !== null && minimum > maximum)) { showToast('Revise a faixa etária informada.', 'error'); return; }
    const payload: DepartmentInput = { congregacao_id: form.congregacao_id, nome: form.nome.trim(), descricao: form.descricao.trim() || null, idade_minima: minimum, idade_maxima: maximum, criterio_sexo: form.criterio_sexo, criterio_estado_civil: form.criterio_estado_civil, ativo: form.ativo, logo_path: removeLogo ? null : logoPath };
    setSaving(true);
    let uploaded: string | null = null;
    let saved = false;
    try {
      if (logoFile) { uploaded = await uploadDepartmentLogo(logoFile,form.congregacao_id); payload.logo_path = uploaded; }
      if (id) await updateDepartment(id,payload); else await createDepartment(payload);
      saved = true;
      if (logoPath && logoPath !== payload.logo_path) { await removeDepartmentLogo(logoPath).catch(() => undefined); }
      showToast(editing ? 'Departamento atualizado.' : 'Departamento criado.', 'success'); navigate('/dashboard/departamentos');
    } catch {
      if (uploaded && !saved) await removeDepartmentLogo(uploaded).catch(() => undefined);
      showToast('Não foi possível salvar. Confira os dados, as permissões e a atualização do banco.', 'error');
    }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[480px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Departamento não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/departamentos')}>Voltar</Button></Card></div>;
  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/departamentos')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos departamentos</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Building2 size={26} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Organização</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{editing ? 'Editar departamento' : 'Novo departamento'}</h1></div></div><Card className="mt-8 p-5 sm:p-7"><div className="mb-6 rounded-2xl border border-surface-200 p-5"><h2 className="font-bold">Imagem / logo do departamento</h2><p className="mt-1 text-sm text-surface-500">PNG, JPG ou WebP, até 5 MB. A imagem será exibida sem recorte.</p>{(preview || (!removeLogo && logoUrl)) && <img src={preview || logoUrl || ''} alt="Prévia da logo" className="my-4 h-32 w-48 rounded-xl bg-surface-50 p-2 object-contain" />}<input key={removeLogo ? 'removed' : 'selected'} aria-label="Enviar logo do departamento" className="mt-4 block w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={(event) => { const file=event.target.files?.[0]; if(!file)return; if(!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>5*1024*1024) {showToast('Use PNG, JPG ou WebP de até 5 MB.','error');event.target.value='';return;} setLogoFile(file);setRemoveLogo(false); }} />{(logoFile || logoPath) && <Button className="mt-3" variant="outline" disabled={saving} onClick={() => {setLogoFile(null);setRemoveLogo(true);}}>Remover imagem</Button>}</div><div className="grid gap-5 md:grid-cols-2"><Select label="Congregação *" name="congregacao_id" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Input label="Nome *" name="nome" value={form.nome} onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))} placeholder="Ex.: Crianças" /><Input label="Idade mínima" name="idade_minima" type="number" min="0" value={form.idade_minima} onChange={(event) => setForm((current) => ({ ...current, idade_minima: event.target.value }))} placeholder="Sem limite" /><Input label="Idade máxima" name="idade_maxima" type="number" min="0" value={form.idade_maxima} onChange={(event) => setForm((current) => ({ ...current, idade_maxima: event.target.value }))} placeholder="Sem limite" /><Select label="Critério de sexo" name="criterio_sexo" value={form.criterio_sexo} onChange={(event) => setForm((current) => ({ ...current, criterio_sexo: event.target.value as DepartmentSexCriterion }))}><option value="todos">Todos</option><option value="masculino">Homens</option><option value="feminino">Mulheres</option></Select><Select label="Critério de estado civil" name="criterio_estado_civil" value={form.criterio_estado_civil} onChange={(event) => setForm((current) => ({ ...current, criterio_estado_civil: event.target.value as DepartmentCivilCriterion }))}><option value="todos">Qualquer estado civil</option><option value="solteiro">Solteiros</option><option value="casado_ou_viuvo">Casados ou viúvos</option></Select><div className="md:col-span-2"><Textarea label="Descrição" name="descricao" rows={4} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} /></div><label className="md:col-span-2 flex items-center gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.ativo} onChange={(event) => setForm((current) => ({ ...current, ativo: event.target.checked }))} className="h-4 w-4 accent-primary-600" /><span><span className="block text-sm font-bold text-surface-900">Departamento ativo</span><span className="text-xs text-surface-500">Departamentos inativos permanecem no histórico, mas não devem receber novos vínculos.</span></span></label></div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/departamentos')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar</Button></div></Card></div>;
}
