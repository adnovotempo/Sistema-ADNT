import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Eye, HeartHandshake, Pencil, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { PessoaStatusBadge } from '@/components/pessoas/PessoaStatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { buscarFamiliaPorId, excluirFamilia, listarPessoasDaFamilia, removerPessoaFamilia, vincularPessoaFamilia } from '@/services/familias';
import { listarPessoasParaFamilia } from '@/services/pessoas';
import type { Familia } from '@/types/familia';
import { PESSOA_PAPEL_FAMILIA_LABELS, type PessoaListItem, type PessoaPapelFamilia, type PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';

export function FamiliaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [familia, setFamilia] = useState<Familia | null>(null);
  const [pessoas, setPessoas] = useState<PessoaListItem[]>([]);
  const [opcoesPessoas, setOpcoesPessoas] = useState<PessoaSelectOption[]>([]);
  const [pessoaId, setPessoaId] = useState('');
  const [papel, setPapel] = useState<PessoaPapelFamilia>('filho');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savingMember, setSavingMember] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(false);
    try {
      const [familiaResult, pessoasResult, optionsResult] = await Promise.all([
        buscarFamiliaPorId(id),
        listarPessoasDaFamilia(id),
        listarPessoasParaFamilia(),
      ]);
      setFamilia(familiaResult);
      setPessoas(pessoasResult);
      setOpcoesPessoas(optionsResult);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const availablePeople = useMemo(() => {
    const linkedIds = new Set(pessoas.map((pessoa) => pessoa.id));
    return opcoesPessoas.filter((pessoa) => !linkedIds.has(pessoa.id));
  }, [opcoesPessoas, pessoas]);

  const addMember = async () => {
    if (!id || !pessoaId) return;
    setSavingMember(true);
    try {
      await vincularPessoaFamilia(pessoaId, id, papel);
      setPessoaId('');
      await load();
      showToast('Pessoa vinculada à família.', 'success');
    } catch {
      showToast('Não foi possível vincular a pessoa. Verifique se já existe pai ou mãe definido.', 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const removeMember = async (pessoaIdToRemove: string) => {
    setSavingMember(true);
    try {
      await removerPessoaFamilia(pessoaIdToRemove);
      await load();
      showToast('Pessoa removida da família.', 'success');
    } catch {
      showToast('Não foi possível remover a pessoa da família.', 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await excluirFamilia(id);
      showToast('Família excluída com sucesso.', 'success');
      navigate('/dashboard/familias', { replace: true });
    } catch {
      showToast('Não foi possível excluir esta família.', 'error');
      setDeleting(false);
    }
  };

  if (loading) return <div className="container-page py-10"><div className="h-9 w-56 animate-pulse rounded-lg bg-surface-200" /><div className="mt-7 h-40 animate-pulse rounded-2xl bg-surface-100" /><div className="mt-6 h-72 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error || !familia) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold text-surface-950">Família não encontrada</h1><p className="mt-2 text-sm text-surface-600">O registro pode ter sido removido ou não está disponível para o seu acesso.</p><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/familias')}>Voltar para Famílias</Button></Card></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <button type="button" onClick={() => navigate('/dashboard/familias')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar para Famílias</button>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><HeartHandshake size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Família</p><h1 className="mt-1 text-3xl font-extrabold tracking-tight text-surface-950">{String(familia.codigo).padStart(3, '0')} · {familia.nome}</h1></div></div>
        <div className="flex flex-wrap gap-2">{hasPermission('pessoas.editar') && <Button variant="outline" onClick={() => navigate(`/dashboard/familias/${familia.id}/editar`)}><Pencil size={16} />Editar</Button>}{hasPermission('pessoas.excluir') && <Button variant="danger" onClick={() => setConfirmOpen(true)}><Trash2 size={16} />Excluir</Button>}</div>
      </div>

      <Card className="mt-8 p-5 sm:p-6"><h2 className="text-lg font-bold text-surface-950">Observações</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-surface-700">{familia.observacoes || 'Nenhuma observação cadastrada.'}</p></Card>

      {hasPermission('pessoas.editar') && (
        <Card className="mt-6 border-primary-200 p-5 sm:p-6">
          <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserPlus size={21} /></span><div><h2 className="text-lg font-extrabold text-surface-950">Adicionar pessoa cadastrada</h2><p className="mt-1 text-sm leading-6 text-surface-600">Selecione uma pessoa já existente e defina se ela é pai, mãe ou filho(a) nesta família.</p></div></div>
          <div className="mt-5 grid gap-3 md:grid-cols-[1fr_190px_auto] md:items-end">
            <Select label="Pessoa cadastrada" name="pessoa_familia" value={pessoaId} onChange={(event) => setPessoaId(event.target.value)}><option value="">Selecione uma pessoa</option>{availablePeople.map((pessoa) => <option key={pessoa.id} value={pessoa.id}>{pessoa.nome_completo}{pessoa.familia_id ? ' · já está em outra família' : ''}</option>)}</Select>
            <Select label="Papel na família" name="papel_familia" value={papel} onChange={(event) => setPapel(event.target.value as PessoaPapelFamilia)}>{Object.entries(PESSOA_PAPEL_FAMILIA_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
            <Button onClick={() => void addMember()} loading={savingMember} disabled={!pessoaId}><Plus size={16} />Adicionar</Button>
          </div>
        </Card>
      )}

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Vínculos</p><h2 className="mt-2 text-2xl font-bold text-surface-950">Pessoas da família</h2><p className="mt-2 text-sm text-surface-600">{pessoas.length === 1 ? '1 pessoa visível vinculada.' : `${pessoas.length} pessoas visíveis vinculadas.`}</p></div>{hasPermission('pessoas.criar') && <Button variant="outline" onClick={() => navigate('/dashboard/pessoas/nova')}><Plus size={16} />Nova pessoa</Button>}</div>

      {pessoas.length === 0 ? (
        <div className="mt-6"><EmptyState title="Nenhuma pessoa vinculada" description="Edite ou cadastre uma pessoa para vinculá-la a esta família." icon={Users} /></div>
      ) : (
        <>
          <Card className="mt-6 hidden overflow-hidden md:block">
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-surface-200 bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-4">Pessoa</th><th className="px-5 py-4">Papel</th><th className="px-5 py-4">Congregação</th><th className="px-5 py-4">Contato</th><th className="px-5 py-4">Status</th><th className="px-5 py-4 text-right">Ações</th></tr></thead><tbody className="divide-y divide-surface-100">{pessoas.map((pessoa) => <tr key={pessoa.id} className="transition hover:bg-primary-50/35"><td className="px-5 py-4"><div className="flex items-center gap-3"><PessoaAvatar nome={pessoa.nome_completo} fotoUrl={pessoa.foto_url} /><span className="font-bold text-surface-950">{pessoa.nome_completo}</span></div></td><td className="px-5 py-4"><span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-800">{pessoa.papel_familia ? PESSOA_PAPEL_FAMILIA_LABELS[pessoa.papel_familia] : 'Não definido'}</span></td><td className="px-5 py-4 text-surface-700">{pessoa.congregacao ? formatCongregationLabel(pessoa.congregacao.nome_curto, pessoa.congregacao.nome) : '—'}</td><td className="px-5 py-4 text-surface-700">{pessoa.whatsapp || pessoa.telefone || pessoa.email || '—'}</td><td className="px-5 py-4"><PessoaStatusBadge status={pessoa.status} /></td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Visualizar ${pessoa.nome_completo}`} onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}`)}><Eye size={17} /></button>{hasPermission('pessoas.editar') && <button type="button" disabled={savingMember} className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700 disabled:opacity-50" aria-label={`Remover ${pessoa.nome_completo} da família`} onClick={() => void removeMember(pessoa.id)}><Trash2 size={17} /></button>}</div></td></tr>)}</tbody></table></div>
          </Card>
          <div className="mt-6 grid gap-4 md:hidden">{pessoas.map((pessoa) => <Card key={pessoa.id} className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><PessoaAvatar nome={pessoa.nome_completo} fotoUrl={pessoa.foto_url} className="h-11 w-11" /><div><p className="font-bold text-surface-950">{pessoa.nome_completo}</p><p className="mt-1 text-xs font-semibold text-primary-700">{pessoa.papel_familia ? PESSOA_PAPEL_FAMILIA_LABELS[pessoa.papel_familia] : 'Papel não definido'}</p></div></div><PessoaStatusBadge status={pessoa.status} /></div><p className="mt-3 text-sm text-surface-600">{pessoa.congregacao ? formatCongregationLabel(pessoa.congregacao.nome_curto, pessoa.congregacao.nome) : 'Congregação não informada'}</p><div className="mt-4 flex gap-2"><Button size="sm" variant="outline" onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}`)}><Eye size={15} />Visualizar</Button>{hasPermission('pessoas.editar') && <Button size="sm" variant="ghost" className="text-error-700" onClick={() => void removeMember(pessoa.id)} disabled={savingMember}><Trash2 size={15} />Remover</Button>}</div></Card>)}</div>
        </>
      )}

      <ConfirmDialog open={confirmOpen} title="Excluir família?" description={`A família ${familia.nome} será excluída. As pessoas vinculadas permanecerão cadastradas, mas ficarão sem família.`} loading={deleting} onCancel={() => setConfirmOpen(false)} onConfirm={() => void handleDelete()} />
    </div>
  );
}
