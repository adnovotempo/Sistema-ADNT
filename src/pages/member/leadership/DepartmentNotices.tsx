import { useCallback, useEffect, useState } from 'react';
import { Archive, Megaphone, Pencil, Pin, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { listDepartmentNotices, saveDepartmentNotice, type DepartmentNotice, type DepartmentNoticeInput } from '@/services/leadership';
import { COMMUNICATION_TYPE_LABELS } from '@/types/comunicacao';

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const local = (iso: string | null) => { if (!iso) return ''; const value = new Date(iso); return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const empty = (): DepartmentNoticeInput => ({ titulo: '', mensagem: '', tipo: 'informativo', publicado_em: local(new Date().toISOString()), expira_em: null, fixado: false, ativo: true, link_url: '', link_rotulo: '' });

/** Comunicados do líder de departamento, só para o próprio departamento. */
export function DepartmentNotices({ departmentId, name }: { departmentId: string; name: string }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<DepartmentNotice[] | null>(null);
  const [form, setForm] = useState<DepartmentNoticeInput | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try { setItems(await listDepartmentNotices(departmentId)); }
    catch { setItems([]); showToast('Não foi possível carregar os comunicados.', 'error'); }
  }, [departmentId, showToast]);
  useEffect(() => { void load(); }, [load]);

  const save = async (input: DepartmentNoticeInput, success: string) => {
    if (!input.titulo.trim() || !input.mensagem.trim()) { showToast('Informe o título e a mensagem.', 'error'); return; }
    if (input.link_url && !/^https?:\/\//i.test(input.link_url)) { showToast('O link deve começar com https://', 'error'); return; }
    setSaving(true);
    try {
      await saveDepartmentNotice(departmentId, { ...input, publicado_em: new Date(input.publicado_em || Date.now()).toISOString(), expira_em: input.expira_em ? new Date(input.expira_em).toISOString() : null });
      setForm(null); await load(); showToast(success, 'success');
    } catch { showToast('Não foi possível salvar o comunicado.', 'error'); }
    finally { setSaving(false); }
  };
  const set = <K extends keyof DepartmentNoticeInput>(key: K, value: DepartmentNoticeInput[K]) => setForm((current) => current && { ...current, [key]: value });

  return <div className="container-page py-6 sm:py-8">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Departamento</p><h1 className="mt-1.5 font-display text-3xl font-bold tracking-[-0.025em] text-surface-950">{name}</h1><p className="mt-2 max-w-prose text-sm text-surface-600">Os comunicados aparecem no Portal de quem participa do departamento e geram notificação.</p></div><Button onClick={() => setForm(empty())}><Plus size={17} />Novo comunicado</Button></div>
    <div className="mt-6">{items === null ? <p className="text-sm text-surface-600">Carregando...</p> : !items.length ? <EmptyState icon={Megaphone} title="Nenhum comunicado" description="Publique avisos, convites e recados para o departamento." />
      : <ul className="stagger space-y-3">{items.map((item) => <li key={item.id}><Card className={`p-5 ${item.ativo ? '' : 'opacity-60'}`}><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="flex items-center gap-2 font-display font-bold text-surface-950">{item.fixado && <Pin size={15} className="text-primary-600" />}{item.titulo}</p><p className="mt-1 text-[13px] text-surface-600">{date.format(new Date(item.publicado_em))}{item.expira_em ? ` · até ${date.format(new Date(item.expira_em))}` : ''}</p></div><div className="flex items-center gap-2"><Badge tone={item.ativo ? 'primary' : 'neutral'}>{item.ativo ? COMMUNICATION_TYPE_LABELS[item.tipo] : 'Arquivado'}</Badge><button type="button" aria-label={`Editar ${item.titulo}`} onClick={() => setForm({ ...item, publicado_em: local(item.publicado_em), expira_em: item.expira_em ? local(item.expira_em) : null, link_url: item.link_url ?? '', link_rotulo: item.link_rotulo ?? '' })} className="rounded-lg p-2 text-surface-500 transition hover:bg-surface-100 hover:text-surface-900"><Pencil size={16} /></button>{item.ativo && <button type="button" aria-label={`Arquivar ${item.titulo}`} disabled={saving} onClick={() => void save({ ...item, publicado_em: local(item.publicado_em), expira_em: item.expira_em ? local(item.expira_em) : null, link_url: item.link_url ?? '', link_rotulo: item.link_rotulo ?? '', ativo: false }, 'Comunicado arquivado.')} className="rounded-lg p-2 text-surface-500 transition hover:bg-surface-100 hover:text-surface-900"><Archive size={16} /></button>}</div></div><p className="mt-3 whitespace-pre-line text-sm leading-6 text-surface-700">{item.mensagem}</p></Card></li>)}</ul>}</div>
    <Drawer open={Boolean(form)} title={form?.id ? 'Editar comunicado' : 'Novo comunicado'} subtitle={name} onClose={() => setForm(null)} footer={<><Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button><Button loading={saving} onClick={() => form && void save(form, form.id ? 'Comunicado atualizado.' : 'Comunicado publicado.')}>Publicar</Button></>}>
      {form && <div className="space-y-4">
        <Input id="aviso-titulo" label="Título *" maxLength={160} value={form.titulo} onChange={(event) => set('titulo', event.target.value)} />
        <Textarea id="aviso-mensagem" label="Mensagem *" rows={6} maxLength={4000} value={form.mensagem} onChange={(event) => set('mensagem', event.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Tipo" value={form.tipo} onChange={(event) => set('tipo', event.target.value as DepartmentNoticeInput['tipo'])}>{Object.entries(COMMUNICATION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          <Input id="aviso-publicar" label="Publicar em" type="datetime-local" value={form.publicado_em} onChange={(event) => set('publicado_em', event.target.value)} />
          <Input id="aviso-expira" label="Sai do ar em (opcional)" type="datetime-local" value={form.expira_em ?? ''} onChange={(event) => set('expira_em', event.target.value || null)} />
          <Input id="aviso-link" label="Link (opcional)" type="url" placeholder="https://" value={form.link_url} onChange={(event) => set('link_url', event.target.value)} />
          {form.link_url && <Input id="aviso-rotulo" label="Texto do link" maxLength={60} value={form.link_rotulo} onChange={(event) => set('link_rotulo', event.target.value)} />}
        </div>
        <label className="flex items-center gap-3 text-sm text-surface-800"><input type="checkbox" checked={form.fixado} onChange={(event) => set('fixado', event.target.checked)} />Fixar no topo</label>
      </div>}
    </Drawer>
  </div>;
}
