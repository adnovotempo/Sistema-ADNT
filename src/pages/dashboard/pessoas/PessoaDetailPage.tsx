import { RequestMissingInformation } from '@/components/pessoas/RequestMissingInformation';
import { IMPORTANT_FIELDS } from '@/utils/memberCompleteness';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, CalendarDays, Church, Mail, MapPin, Pencil, Phone, Trash2, UserCog, UserRound } from 'lucide-react';
import { ArchivePersonDialog } from '@/components/pessoas/ArchivePersonDialog';
import { useNavigate, useParams } from 'react-router-dom';
import { AdministrativeAccessManager } from '@/components/pessoas/AdministrativeAccessManager';
import { PessoaStatusBadge } from '@/components/pessoas/PessoaStatusBadge';
import { MemberPortalAccessCard } from '@/components/pessoas/MemberPortalAccessCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { criarUrlFotoPessoa, excluirFotoPessoa } from '@/services/pessoaFotos';
import { buscarPessoaPorId, desarquivarPessoa, excluirPessoa } from '@/services/pessoas';
import type { PessoaListItem } from '@/types/pessoa';
import { PESSOA_ESTADO_CIVIL_LABELS, PESSOA_PAPEL_FAMILIA_LABELS } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';
import { phoneToE164Digits } from '@/utils/masks';

const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : '—';

export function PessoaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useCurrentUser();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [pessoa, setPessoa] = useState<PessoaListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [accessManagerOpen, setAccessManagerOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const isGeneralAdministrator = usuario?.role === 'secretaria_geral' && usuario.scope === 'global';

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(false);
    void buscarPessoaPorId(id)
      .then((data) => { if (active) setPessoa(data); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, reloadKey]);

  const restore = async () => {
    if (!id) return;
    setRestoring(true);
    try { await desarquivarPessoa(id); showToast('Cadastro desarquivado.', 'success'); setReloadKey((key) => key + 1); }
    catch { showToast('Não foi possível desarquivar este cadastro.', 'error'); }
    finally { setRestoring(false); }
  };

  useEffect(() => {
    if (!pessoa?.foto_url) {
      setFotoPreview(null);
      return;
    }
    let active = true;
    void criarUrlFotoPessoa(pessoa.foto_url)
      .then((url) => { if (active) setFotoPreview(url); })
      .catch(() => { if (active) setFotoPreview(null); });
    return () => { active = false; };
  }, [pessoa?.foto_url]);

  const endereco = useMemo(() => {
    if (!pessoa) return '—';
    const linha = [pessoa.endereco, pessoa.numero].filter(Boolean).join(', ');
    const local = [pessoa.bairro, pessoa.cidade, pessoa.estado].filter(Boolean).join(' · ');
    return [linha, pessoa.complemento, local, pessoa.cep ? `CEP ${pessoa.cep}` : null].filter(Boolean).join(' — ') || '—';
  }, [pessoa]);

  const handleDelete = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      const fotoPath = pessoa?.foto_url;
      await excluirPessoa(id);
      if (fotoPath) {
        try {
          await excluirFotoPessoa(fotoPath);
        } catch {
          // A exclusão do cadastro foi concluída; a limpeza da foto é secundária.
        }
      }
      showToast('Pessoa excluída com sucesso.', 'success');
      navigate('/dashboard/pessoas', { replace: true });
    } catch {
      showToast('Não foi possível excluir esta pessoa.', 'error');
      setDeleting(false);
    }
  };

  if (loading) return <div className="container-page py-10"><div className="h-9 w-56 animate-pulse rounded-lg bg-surface-200" /><div className="mt-7 grid gap-6 lg:grid-cols-2"><div className="h-72 animate-pulse rounded-2xl bg-surface-100" /><div className="h-72 animate-pulse rounded-2xl bg-surface-100" /></div></div>;
  if (error || !pessoa) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold text-surface-950">Pessoa não encontrada</h1><p className="mt-2 text-sm text-surface-600">O registro pode ter sido removido ou não está disponível para o seu acesso.</p><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/pessoas')}>Voltar para Pessoas</Button></Card></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <button type="button" onClick={() => navigate('/dashboard/pessoas')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar para Pessoas</button>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4"><div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-100 text-primary-700">{fotoPreview ? <img src={fotoPreview} alt={`Foto de ${pessoa.nome_completo}`} className="h-full w-full object-cover" /> : <UserRound size={28} />}</div><div><div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-extrabold tracking-tight text-surface-950">{pessoa.nome_completo}</h1><PessoaStatusBadge status={pessoa.status} /></div>{pessoa.nome_preferencial && <p className="mt-2 text-sm text-surface-600">Prefere ser chamado(a) de {pessoa.nome_preferencial}</p>}</div></div>
        <div className="flex flex-wrap gap-2">{isGeneralAdministrator && <Button variant="secondary" onClick={() => setAccessManagerOpen(true)}><UserCog size={17} />Gerenciar acesso</Button>}{hasPermission('pessoas.editar') && <Button variant="outline" onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}/editar`)}><Pencil size={16} />Editar</Button>}{hasPermission('pessoas.editar') && !pessoa.arquivado_em && <Button variant="outline" onClick={() => setArchiveOpen(true)}><Archive size={16} />Arquivar</Button>}{hasPermission('pessoas.excluir') && <Button variant="danger" onClick={() => setConfirmOpen(true)}><Trash2 size={16} />Excluir</Button>}</div>
      </div>

      {pessoa.arquivado_em && <Card className="mt-6 flex flex-col gap-4 border-surface-300 bg-surface-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-950 text-white"><Archive size={18} /></span><div><p className="font-bold text-surface-950">Cadastro arquivado em {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date(pessoa.arquivado_em))}</p><p className="mt-1 text-sm text-surface-600">{pessoa.motivo_arquivamento ? `Motivo: ${pessoa.motivo_arquivamento}` : 'Sem motivo informado.'} A pessoa não aparece nas listas enquanto estiver arquivada.</p></div></div>
        {hasPermission('pessoas.editar') && <Button onClick={() => void restore()} loading={restoring}><ArchiveRestore size={16} />Desarquivar</Button>}
      </Card>}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <DetailCard icon={UserRound} title="Identificação"><Info label="Nome completo" value={pessoa.nome_completo} /><Info label="Nome preferencial" value={pessoa.nome_preferencial} /><Info label="Data de nascimento" value={formatDate(pessoa.data_nascimento)} /><Info label="Sexo" value={pessoa.sexo} /><Info label="Estado civil" value={pessoa.estado_civil ? PESSOA_ESTADO_CIVIL_LABELS[pessoa.estado_civil] : null} /><Info label="Cônjuge convertido" value={pessoa.estado_civil === 'casado' && pessoa.conjuge_convertido !== null ? pessoa.conjuge_convertido ? 'Sim' : 'Não' : null} /><Info label="Cônjuge cadastrado" value={pessoa.conjuge?.nome_preferencial || pessoa.conjuge?.nome_completo} /><Info label="Pai" value={pessoa.pai?.nome_completo} /><Info label="Mãe" value={pessoa.mae?.nome_completo} /><Info label="CPF" value={pessoa.cpf} /><Info label="RG" value={pessoa.rg} /></DetailCard>
        <DetailCard icon={Church} title="Igreja"><Info label="Congregação" value={pessoa.congregacao ? formatCongregationLabel(pessoa.congregacao.nome_curto, pessoa.congregacao.nome) : null} /><Info label="Família" value={pessoa.familia?.nome} /><Info label="Papel na família" value={pessoa.papel_familia ? PESSOA_PAPEL_FAMILIA_LABELS[pessoa.papel_familia] : null} /><Info label="Data de cadastro" value={formatDate(pessoa.data_cadastro)} /><Info label="Batizado nas águas" value={pessoa.batizado_aguas ? 'Sim' : 'Não'} /><Info label="Data de batismo" value={formatDate(pessoa.data_batismo)} /><Info label="Cargo eclesiástico" value={pessoa.cargos_eclesiasticos[0]} /><Info label="Cargos administrativos" value={pessoa.cargos_administrativos.join(', ')} /></DetailCard>
        <DetailCard icon={Phone} title="Contato"><Info label="Telefone" value={pessoa.telefone} /><Info label="WhatsApp" value={pessoa.whatsapp} /><Info label="E-mail" value={pessoa.email} /></DetailCard>
        <DetailCard icon={MapPin} title="Endereço"><Info label="Endereço completo" value={endereco} /></DetailCard>
      </div>

      <Card className="mt-6 p-5 sm:p-6"><div className="flex items-center gap-3"><Church size={20} className="text-primary-600" /><h2 className="text-lg font-bold text-surface-950">Dons e Habilidades</h2></div><p className="mt-4 text-sm leading-6 text-surface-700">{pessoa.dons_musicais[0] ? `${pessoa.dons_musicais[0]}${pessoa.instrumento_musical ? ` — ${pessoa.instrumento_musical}` : ''}` : 'Nenhum dom ou habilidade informado.'}</p></Card>

      <Card className="mt-6 p-5 sm:p-6"><div className="flex items-center gap-3"><CalendarDays size={20} className="text-primary-600" /><h2 className="text-lg font-bold text-surface-950">Informações adicionais</h2></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-surface-700">{pessoa.observacoes || 'Nenhuma observação cadastrada.'}</p></Card>

      <div className="mt-5"><RequestMissingInformation pessoa={pessoa} /></div>
      {!!pessoa.dados_nao_aplicaveis?.length && <Card className="mt-5 p-5"><h2 className="font-bold">Não possui / não se aplica</h2><p className="mt-2 text-sm text-surface-600">{IMPORTANT_FIELDS.filter(([key]) => pessoa.dados_nao_aplicaveis?.includes(key)).map(([, label]) => label).join(', ')}</p></Card>}
      {hasPermission('pessoas.editar') && <MemberPortalAccessCard pessoaId={pessoa.id} email={pessoa.email} />}

      {(pessoa.telefone || pessoa.whatsapp || pessoa.email) && <Card className="mt-6 flex flex-wrap gap-3 p-5">{pessoa.telefone && <a href={`tel:${pessoa.telefone}`} className="inline-flex items-center gap-2 rounded-lg border border-surface-300 px-3 py-2 text-sm font-semibold text-surface-700 hover:border-primary-400 hover:text-primary-700"><Phone size={16} />Ligar</a>}{pessoa.whatsapp && <a href={`https://wa.me/${phoneToE164Digits(pessoa.whatsapp)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-surface-300 px-3 py-2 text-sm font-semibold text-surface-700 hover:border-primary-400 hover:text-primary-700"><Phone size={16} />WhatsApp</a>}{pessoa.email && <a href={`mailto:${pessoa.email}`} className="inline-flex items-center gap-2 rounded-lg border border-surface-300 px-3 py-2 text-sm font-semibold text-surface-700 hover:border-primary-400 hover:text-primary-700"><Mail size={16} />E-mail</a>}</Card>}

      <ConfirmDialog open={confirmOpen} title="Excluir pessoa?" description={`O cadastro de ${pessoa.nome_completo} será excluído permanentemente. Esta ação não pode ser desfeita.`} loading={deleting} onCancel={() => setConfirmOpen(false)} onConfirm={() => void handleDelete()} />
      <ArchivePersonDialog person={archiveOpen ? pessoa : null} onClose={() => setArchiveOpen(false)} onArchived={() => { setArchiveOpen(false); setReloadKey((key) => key + 1); }} />
      {accessManagerOpen && <AdministrativeAccessManager pessoaId={pessoa.id} personName={pessoa.nome_preferencial || pessoa.nome_completo} onClose={() => setAccessManagerOpen(false)} />}
    </div>
  );
}

function DetailCard({ icon: Icon, title, children }: { icon: typeof UserRound; title: string; children: ReactNode }) {
  return <Card className="p-5 sm:p-6"><div className="flex items-center gap-3"><Icon size={20} className="text-primary-600" /><h2 className="text-lg font-bold text-surface-950">{title}</h2></div><dl className="mt-5 grid gap-4 sm:grid-cols-2">{children}</dl></Card>;
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return <div><dt className="text-xs font-bold uppercase tracking-wide text-surface-500">{label}</dt><dd className="mt-1 text-sm leading-6 text-surface-800">{value?.trim() || '—'}</dd></div>;
}
