import { atualizarPessoa } from '@/services/pessoas';
import { excluirFotoPessoa, uploadFotoPessoa } from '@/services/pessoaFotos';
import { PageTransition } from '@/components/common/PageTransition';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardList, Clock3, Loader2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { PreRegistrationInbox } from '@/components/pessoas/PreRegistrationInbox';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { evaluatePreRegistration, listPreRegistrations } from '@/services/membership';
import type { PreRegistration } from '@/types/membership';
import { formatCongregationLabel } from '@/utils/format';

const createdAt = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function PreRegistrationsPage() {
  const navigate = useNavigate();
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canApprove = hasPermission('pre_cadastros.aprovar');
  const [status, setStatus] = useState('pendente');
  const [section, setSection] = useState<'membros' | 'visitantes' | 'oracao'>('membros');
  const [items, setItems] = useState<PreRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PreRegistration | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listPreRegistrations(congregacaoAtualId ?? undefined, status)); }
    catch { showToast('Não foi possível carregar os pré-cadastros.', 'error'); }
    finally { setLoading(false); }
  }, [congregacaoAtualId, showToast, status]);
  useEffect(() => { void load(); }, [load]);

  const evaluate = async (action: 'aprovar' | 'rejeitar') => {
    if (!selected || !canApprove) return;
    setSaving(true);
    let photoPath: string | null = null;
    try {
      // A foto é gravada antes: se falhar, o pré-cadastro continua pendente e nada se perde.
      if (action === 'aprovar' && selected.foto_base64) {
        const blob = await (await fetch(selected.foto_base64)).blob();
        photoPath = await uploadFotoPessoa(new File([blob], 'foto.jpg', { type: 'image/jpeg' }), selected.congregacao_id);
      }
      let personId: string | null;
      try { personId = await evaluatePreRegistration(selected.id, action, reason); }
      catch (cause) {
        if (photoPath) await excluirFotoPessoa(photoPath).catch(() => undefined);
        throw cause;
      }
      let photoLinked = true;
      if (personId && photoPath) {
        try { await atualizarPessoa(personId, { foto_url: photoPath }); } catch { photoLinked = false; }
      }
      showToast(action === 'aprovar' ? 'Cadastro aprovado e membro criado.' : 'Pré-cadastro rejeitado.', 'success');
      if (!photoLinked) showToast('O membro foi criado, mas a foto não foi vinculada. Adicione-a no cadastro da pessoa.', 'error');
      setSelected(null); setReason(''); await load();
      if (personId) navigate(`/dashboard/pessoas/${personId}`);
    } catch { showToast('Não foi possível concluir a avaliação. Confira sua função e permissão.', 'error'); }
    finally { setSaving(false); }
  };

  return <div className="container-page py-8 sm:py-10">
    <SegmentedTabs className="mb-6" label="Áreas de pré-cadastro" value={section} onChange={setSection} items={[{ id: 'membros', label: 'Membros' }, { id: 'visitantes', label: 'Visitantes' }, { id: 'oracao', label: 'Pedidos de oração' }]} />
    <PageTransition transitionKey={section}>
    {section !== 'membros' && <PreRegistrationInbox key={`${section}:${congregacaoAtualId}`} kind={section} congregation={congregacaoAtualId ?? undefined} />}
    <div hidden={section !== 'membros'}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><SectionHeading eyebrow="Secretaria" title="Pré-cadastros pendentes" description="Analise os dados enviados pelo link público antes que a pessoa seja incluída no cadastro geral." /><Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full sm:w-52"><option value="pendente">Pendentes</option><option value="aprovado">Aprovados</option><option value="rejeitado">Rejeitados</option></Select></div>
    {loading ? <div className="mt-8 flex justify-center py-16"><Loader2 className="animate-spin text-primary-600" /></div> : items.length === 0 ? <div className="mt-8"><EmptyState icon={ClipboardList} title="Nenhum pré-cadastro" description="Não existem registros com a situação selecionada." /></div> : <div className="mt-8 grid gap-4 lg:grid-cols-2">{items.map((item) => <Card key={item.id} className="p-5"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-primary-600">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : 'Congregação'}</p><h2 className="mt-1 text-lg font-extrabold text-surface-950">{item.nome_completo}</h2></div><Badge tone={item.status === 'pendente' ? 'warning' : item.status === 'aprovado' ? 'success' : 'neutral'}>{item.status}</Badge></div><div className="mt-4 grid gap-2 text-sm text-surface-600 sm:grid-cols-2"><p>{item.email || 'E-mail não informado'}</p><p>{item.whatsapp || item.telefone || 'Telefone não informado'}</p><p className="flex items-center gap-1.5"><Clock3 size={14} />{createdAt.format(new Date(item.created_at))}</p><p>{item.batizado_aguas ? 'Batizado nas águas' : 'Não batizado / não informado'}</p></div>{item.dons_musicais.length > 0 && <p className="mt-3 text-xs text-surface-500"><strong>Dons:</strong> {item.dons_musicais.join(', ')}</p>}<Button className="mt-5" variant="outline" onClick={() => setSelected(item)}>Ver cadastro completo</Button></Card>)}</div>}
    {selected && <div className="fixed inset-0 z-[110] flex items-end justify-center bg-surface-950/60 p-0 sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSelected(null); }}><Card className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-b-none p-6 sm:rounded-2xl"><div className="flex items-start justify-between"><div>{selected.foto_base64 && <img src={selected.foto_base64} alt={`Foto enviada por ${selected.nome_completo}`} className="mb-4 h-28 w-28 rounded-full object-cover ring-1 ring-black/[0.06]" />}<p className="text-xs font-bold uppercase tracking-wide text-primary-600">Análise de cadastro</p><h2 className="mt-1 text-2xl font-extrabold text-surface-950">{selected.nome_completo}</h2></div><button type="button" onClick={() => setSelected(null)} className="rounded-lg p-2 text-surface-500 hover:bg-surface-100"><X size={20} /></button></div><div className="mt-6 grid gap-4 rounded-xl bg-surface-50 p-4 text-sm sm:grid-cols-2"><Info label="Nascimento" value={selected.data_nascimento || 'Não informado'} /><Info label="Estado civil" value={selected.estado_civil === 'casado' ? 'Casado(a)' : selected.estado_civil === 'nao_casado' ? 'Não casado(a)' : 'Não informado'} />{selected.estado_civil === 'casado' && <Info label="Cônjuge convertido" value={selected.conjuge_convertido === null ? 'Não informado' : selected.conjuge_convertido ? 'Sim' : 'Não'} />}<Info label="CPF" value={selected.cpf || 'Não informado'} /><Info label="RG" value={selected.rg || 'Não informado'} /><Info label="Contato" value={selected.whatsapp || selected.telefone || 'Não informado'} /><Info label="E-mail" value={selected.email || 'Não informado'} /><Info label="Endereço" value={[selected.endereco, selected.numero, selected.bairro, selected.cidade, selected.estado].filter(Boolean).join(', ') || 'Não informado'} /></div><Details label="Dom ou habilidade" values={selected.dons_musicais.map((item) => selected.instrumento_musical ? `${item} — ${selected.instrumento_musical}` : item)} /><Details label="Cargo eclesiástico" values={selected.cargos_eclesiasticos} /><Details label="Cargos administrativos" values={selected.cargos_administrativos} />{selected.status === 'pendente' && canApprove && <><div className="mt-6"><Textarea label="Observação ou motivo da rejeição" value={reason} onChange={(event) => setReason(event.target.value)} /></div><div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => void evaluate('rejeitar')} loading={saving}><X size={16} />Rejeitar</Button><Button onClick={() => void evaluate('aprovar')} loading={saving}><Check size={16} />Aprovar e criar membro</Button></div></>}</Card></div>}
    </div>
    </PageTransition>
  </div>;
}

function Info({ label, value }: { label: string; value: string }) { return <div><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1 font-semibold text-surface-800">{value}</p></div>; }
function Details({ label, values }: { label: string; values: string[] }) { return <div className="mt-5"><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1 text-sm text-surface-700">{values.length ? values.join(', ') : 'Nenhum informado'}</p></div>; }
