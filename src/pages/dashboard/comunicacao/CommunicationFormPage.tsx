import { useEffect, useState } from 'react';
import { ArrowLeft, Megaphone, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import {
  createCommunicationNotice,
  dispatchCommunicationPushNotifications,
  getCommunicationNoticeById,
  updateCommunicationNotice,
} from '@/services/comunicacao';
import { listDepartments } from '@/services/departamentos';
import { listGroups } from '@/services/grupos';
import type { CommunicationAudience, CommunicationInput, CommunicationType } from '@/types/comunicacao';
import { COMMUNICATION_AUDIENCE_LABELS, COMMUNICATION_TYPE_LABELS } from '@/types/comunicacao';
import type { Department, Group } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

function toLocalInput(value: Date) {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

const empty = { congregacao_id: '', departamento_id: '', grupo_id: '', titulo: '', mensagem: '', tipo: 'informativo' as CommunicationType, publico_alvo: 'todos' as CommunicationAudience, publicado_em: toLocalInput(new Date()), expira_em: '', fixado: false, ativo: true, link_url: '', link_rotulo: '' };
const nullable = (value: string) => value.trim() || null;

export function CommunicationFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { showToast } = useToast();
  const isGlobal = usuario?.scope === 'global';
  const [form, setForm] = useState({ ...empty, congregacao_id: isGlobal ? congregacaoAtualId ?? '' : usuario?.congregacao_id ?? '' });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getCommunicationNoticeById(id).then((item) => {
      if (!active || !item) { if (active) setLoadError(true); return; }
      setForm({ congregacao_id: item.congregacao_id, departamento_id: item.departamento_id ?? '', grupo_id: item.grupo_id ?? '', titulo: item.titulo, mensagem: item.mensagem, tipo: item.tipo, publico_alvo: item.publico_alvo, publicado_em: toLocalInput(new Date(item.publicado_em)), expira_em: item.expira_em ? toLocalInput(new Date(item.expira_em)) : '', fixado: item.fixado, ativo: item.ativo, link_url: item.link_url ?? '', link_rotulo: item.link_rotulo ?? '' });
    }).catch(() => { if (active) setLoadError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!form.congregacao_id) { setDepartments([]); setGroups([]); return; }
    let active = true;
    void Promise.allSettled([listDepartments(form.congregacao_id), listGroups(form.congregacao_id)]).then((results) => {
      if (!active) return;
      setDepartments(results[0].status === 'fulfilled' ? results[0].value.filter((item) => item.ativo) : []);
      setGroups(results[1].status === 'fulfilled' ? results[1].value.filter((item) => item.ativo) : []);
    });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const submit = async () => {
    if (!form.congregacao_id || !form.titulo.trim() || !form.mensagem.trim() || !form.publicado_em) { showToast('Informe a congregação, o título, a mensagem e a publicação.', 'error'); return; }
    if (form.publico_alvo === 'departamento' && !form.departamento_id) { showToast('Selecione o departamento destinatário.', 'error'); return; }
    if (form.publico_alvo === 'grupo' && !form.grupo_id) { showToast('Selecione o grupo destinatário.', 'error'); return; }
    const published = new Date(form.publicado_em);
    const expires = form.expira_em ? new Date(form.expira_em) : null;
    if (expires && expires <= published) { showToast('A expiração deve ser posterior à publicação.', 'error'); return; }
    if (form.link_url && !/^https?:\/\//i.test(form.link_url)) { showToast('O link deve começar com http:// ou https://.', 'error'); return; }
    const payload: CommunicationInput = { congregacao_id: form.congregacao_id, departamento_id: form.publico_alvo === 'departamento' ? form.departamento_id : null, grupo_id: form.publico_alvo === 'grupo' ? form.grupo_id : null, titulo: form.titulo.trim(), mensagem: form.mensagem.trim(), tipo: form.tipo, publico_alvo: form.publico_alvo, publicado_em: published.toISOString(), expira_em: expires?.toISOString() ?? null, fixado: form.fixado, ativo: form.ativo, link_url: nullable(form.link_url), link_rotulo: nullable(form.link_rotulo) };
    setSaving(true);
    try {
      const notice = id
        ? await updateCommunicationNotice(id, payload)
        : await createCommunicationNotice(payload);
      const isPublished = payload.ativo && published.getTime() <= Date.now();
      let pushPending = false;

      if (isPublished) {
        try {
          await dispatchCommunicationPushNotifications(notice.id);
        } catch {
          pushPending = true;
        }
      }

      if (!isPublished && payload.ativo) {
        showToast('Comunicado agendado. As notificações serão enviadas após o horário programado.', 'success');
      } else if (pushPending) {
        showToast('Comunicado salvo. As notificações serão processadas automaticamente.', 'info');
      } else {
        showToast(id ? 'Comunicado atualizado.' : 'Comunicado publicado e notificações processadas.', 'success');
      }
      navigate('/dashboard/comunicacao', { replace: true });
    }
    catch { showToast('Não foi possível salvar o comunicado. Verifique os dados e as permissões.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[620px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Comunicado não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/comunicacao')}>Voltar</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/comunicacao')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar à comunicação</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Megaphone size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Comunicação</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{id ? 'Editar comunicado' : 'Novo comunicado'}</h1></div></div>

    <Card className="mt-8 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Conteúdo</h2><div className="mt-5 grid gap-5 md:grid-cols-2">{isGlobal ? <Select label="Congregação *" name="congregacao" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value, departamento_id: '', grupo_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select> : <Input label="Congregação" value={congregacoes.find((item) => item.id === form.congregacao_id)?.nome_curto || 'Congregação do usuário'} disabled />}<Select label="Tipo" name="tipo" value={form.tipo} onChange={(event) => setForm((current) => ({ ...current, tipo: event.target.value as CommunicationType }))}>{Object.entries(COMMUNICATION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Input label="Título *" value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} placeholder="Ex.: Reunião geral no próximo sábado" containerClassName="md:col-span-2" /><div className="md:col-span-2"><Textarea label="Mensagem *" rows={7} value={form.mensagem} onChange={(event) => setForm((current) => ({ ...current, mensagem: event.target.value }))} placeholder="Escreva o comunicado completo." /></div></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Público-alvo</h2><p className="mt-1 text-sm text-surface-500">A segmentação é aplicada automaticamente no Portal do Membro.</p><div className="mt-5 grid gap-5 md:grid-cols-2"><Select label="Destinatários" name="publico_alvo" value={form.publico_alvo} onChange={(event) => setForm((current) => ({ ...current, publico_alvo: event.target.value as CommunicationAudience, departamento_id: '', grupo_id: '' }))}>{Object.entries(COMMUNICATION_AUDIENCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>{form.publico_alvo === 'departamento' && <Select label="Departamento *" name="departamento" value={form.departamento_id} onChange={(event) => setForm((current) => ({ ...current, departamento_id: event.target.value }))}><option value="">Selecione</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select>}{form.publico_alvo === 'grupo' && <Select label="Grupo *" name="grupo" value={form.grupo_id} onChange={(event) => setForm((current) => ({ ...current, grupo_id: event.target.value }))}><option value="">Selecione</option>{groups.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select>}</div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Publicação</h2><div className="mt-5 grid gap-5 md:grid-cols-2"><Input label="Publicar em *" type="datetime-local" value={form.publicado_em} onChange={(event) => setForm((current) => ({ ...current, publicado_em: event.target.value }))} /><Input label="Expirar em" type="datetime-local" value={form.expira_em} onChange={(event) => setForm((current) => ({ ...current, expira_em: event.target.value }))} /><Input label="Link complementar" type="url" value={form.link_url} onChange={(event) => setForm((current) => ({ ...current, link_url: event.target.value }))} placeholder="https://..." /><Input label="Texto do link" value={form.link_rotulo} onChange={(event) => setForm((current) => ({ ...current, link_rotulo: event.target.value }))} placeholder="Ex.: Ver formulário" /></div><div className="mt-5 grid gap-4 md:grid-cols-2"><label className="flex items-start gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.fixado} onChange={(event) => setForm((current) => ({ ...current, fixado: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-primary-600" /><span><span className="block text-sm font-bold text-surface-900">Fixar comunicado</span><span className="mt-1 block text-xs text-surface-500">Comunicados fixados aparecem primeiro.</span></span></label><label className="flex items-start gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.ativo} onChange={(event) => setForm((current) => ({ ...current, ativo: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-primary-600" /><span><span className="block text-sm font-bold text-surface-900">Comunicado ativo</span><span className="mt-1 block text-xs text-surface-500">Desmarque para manter apenas no histórico.</span></span></label></div></Card>

    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/comunicacao')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar comunicado</Button></div>
  </div>;
}
