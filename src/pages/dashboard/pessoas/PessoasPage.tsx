import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ChevronLeft, ChevronRight, Copy, Eye, Link2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { ArchivePersonDialog } from '@/components/pessoas/ArchivePersonDialog';
import { useNavigate } from 'react-router-dom';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { CadastroIndicator } from '@/components/pessoas/CadastroIndicator';
import { PessoaStatusBadge } from '@/components/pessoas/PessoaStatusBadge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { getPrivateMemberRegistrationUrl } from '@/lib/publicRegistration';
import { listarFamiliasParaSelecao } from '@/services/familias';
import { excluirPessoa, listarPessoas } from '@/services/pessoas';
import type { Familia } from '@/types/familia';
import { PESSOA_STATUS_LABELS, type PessoaListItem, type PessoaStatus } from '@/types/pessoa';
import { isDatabaseStructurePending } from '@/utils/databaseErrors';
import { formatCongregationLabel } from '@/utils/format';

const POR_PAGINA = 12;
type PeopleLoadError = 'database-update' | 'generic' | null;

export function PessoasPage() {
  const navigate = useNavigate();
  const { congregacoes } = useCongregation();
  const { usuario } = useCurrentUser();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const isGlobal = usuario?.scope === 'global';
  const requestId = useRef(0);

  const [items, setItems] = useState<PessoaListItem[]>([]);
  const [familias, setFamilias] = useState<Array<Pick<Familia, 'id' | 'nome'>>>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState<PessoaStatus | '' | 'arquivados'>('');
  const [archiving, setArchiving] = useState<PessoaListItem | null>(null);
  const [congregacaoId, setCongregacaoId] = useState('');
  const [familiaId, setFamiliaId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<PeopleLoadError>(null);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<PessoaListItem | null>(null);

  const carregar = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listarPessoas({
        busca,
        status: status === 'arquivados' ? '' : status,
        arquivados: status === 'arquivados',
        congregacaoId: isGlobal ? congregacaoId : usuario?.congregacao_id ?? undefined,
        familiaId,
        pagina,
        porPagina: POR_PAGINA,
      });
      if (requestId.current !== currentRequest) return;
      setItems(result.items);
      setTotal(result.total);
    } catch (loadError) {
      if (requestId.current === currentRequest) {
        setError(isDatabaseStructurePending(loadError) ? 'database-update' : 'generic');
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, [busca, congregacaoId, familiaId, isGlobal, pagina, status, usuario?.congregacao_id]);

  useEffect(() => {
    const timer = window.setTimeout(() => void carregar(), busca ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [busca, carregar]);

  useEffect(() => {
    let active = true;
    void listarFamiliasParaSelecao()
      .then((items) => { if (active) setFamilias(items); })
      .catch(() => { if (active) setFamilias([]); });
    return () => { active = false; };
  }, []);

  const totalPaginas = Math.max(Math.ceil(total / POR_PAGINA), 1);
  const intervalo = useMemo(() => {
    if (!total) return 'Nenhum registro';
    const inicio = (pagina - 1) * POR_PAGINA + 1;
    const fim = Math.min(pagina * POR_PAGINA, total);
    return `${inicio}–${fim} de ${total}`;
  }, [pagina, total]);

  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await excluirPessoa(selected.id);
      showToast('Pessoa excluída com sucesso.', 'success');
      setSelected(null);
      if (items.length === 1 && pagina > 1) setPagina((current) => current - 1);
      else await carregar();
    } catch {
      showToast('Não foi possível excluir esta pessoa.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const resetPage = () => setPagina(1);

  const copyRegistrationLink = async () => {
    try {
      await navigator.clipboard.writeText(getPrivateMemberRegistrationUrl());
      showToast('Link permanente de cadastro copiado.', 'success');
    } catch {
      showToast('Não foi possível copiar o link. Verifique a permissão do navegador.', 'error');
    }
  };

  const headerAction = hasPermission('pessoas.criar') ? (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => void copyRegistrationLink()} title="Copiar formulário privado para compartilhar">
        <Link2 size={17} />
        Link de cadastro
        <Copy size={14} className="text-surface-400" />
      </Button>
      <Button onClick={() => navigate('/dashboard/pessoas/nova')}><Plus size={17} />Nova pessoa</Button>
    </div>
  ) : undefined;

  return (
    <div className="container-page py-8 sm:py-10">
      <SectionHeading
        eyebrow="Gestão de membros"
        title="Pessoas"
        description="Cadastre e acompanhe as pessoas vinculadas às congregações da AD Novo Tempo."
        action={headerAction}
      />

      <Card className="mt-7 p-4 sm:p-5">
        <div className={`grid gap-4 ${isGlobal ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          <Input
            label="Buscar por nome"
            value={busca}
            onChange={(event) => { setBusca(event.target.value); resetPage(); }}
            placeholder="Digite um nome"
            icon={<Search size={16} />}
          />
          <Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value as PessoaStatus | '' | 'arquivados'); resetPage(); }}>
            <option value="">Todos</option>
            {(Object.entries(PESSOA_STATUS_LABELS) as Array<[PessoaStatus, string]>).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            <option value="arquivados">Arquivados</option>
          </Select>
          {isGlobal && (
            <Select label="Congregação" value={congregacaoId} onChange={(event) => { setCongregacaoId(event.target.value); resetPage(); }}>
              <option value="">Todas</option>
              {congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}
            </Select>
          )}
          <Select label="Família" value={familiaId} onChange={(event) => { setFamiliaId(event.target.value); resetPage(); }}>
            <option value="">Todas</option>
            <option value="sem-familia">Sem família</option>
            {familias.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="mt-6 space-y-3" aria-label="Carregando pessoas">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-2xl bg-surface-100" />)}</div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center">
          <p className="font-bold text-surface-900">{error === 'database-update' ? 'Não foi possível consultar os cadastros.' : 'Não foi possível carregar as pessoas.'}</p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-surface-600">
            {error === 'database-update'
              ? 'A consulta encontrou uma diferença na estrutura esperada. Confira a versão publicada e as migrations antes de alterar o banco.'
              : 'Verifique sua conexão e tente novamente.'}
          </p>
          <Button className="mt-5" variant="outline" onClick={() => void carregar()}>Tentar novamente</Button>
        </Card>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState title="Nenhuma pessoa encontrada" description="Ajuste os filtros ou cadastre a primeira pessoa deste contexto." icon={Users} /></div>
      ) : (
        <>
          <Card className="mt-6 hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-surface-200 bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-4">Pessoa</th><th className="px-5 py-4">Congregação</th><th className="px-5 py-4">Família</th><th className="px-5 py-4">Contato</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Cadastro</th><th className="px-5 py-4 text-right">Ações</th></tr></thead>
                <tbody className="divide-y divide-surface-100">
                  {items.map((pessoa) => (
                    <tr key={pessoa.id} className="transition hover:bg-primary-50/35">
                      <td className="px-5 py-4"><div className="flex items-center gap-3"><PessoaAvatar nome={pessoa.nome_completo} fotoUrl={pessoa.foto_url} /><div className="min-w-0"><p className="break-words font-bold text-surface-950">{pessoa.nome_completo}</p>{pessoa.nome_preferencial && <p className="mt-0.5 truncate text-xs text-surface-500">{pessoa.nome_preferencial}</p>}</div></div></td>
                      <td className="px-5 py-4 text-surface-700">{pessoa.congregacao ? formatCongregationLabel(pessoa.congregacao.nome_curto, pessoa.congregacao.nome) : '—'}</td>
                      <td className="px-5 py-4 text-surface-700">{pessoa.familia?.nome ?? '—'}</td>
                      <td className="px-5 py-4 text-surface-700">{pessoa.whatsapp || pessoa.telefone || '—'}</td>
                      <td className="px-5 py-4"><PessoaStatusBadge status={pessoa.status} /></td><td className="px-5 py-4"><CadastroIndicator pessoa={pessoa} /></td>
                      <td className="px-5 py-4"><div className="flex justify-end gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Visualizar ${pessoa.nome_completo}`} onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}`)}><Eye size={17} /></button>{hasPermission('pessoas.editar') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${pessoa.nome_completo}`} onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}/editar`)}><Pencil size={17} /></button>}{hasPermission('pessoas.editar') && !pessoa.arquivado_em && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Arquivar ${pessoa.nome_completo}`} title="Arquivar" onClick={() => setArchiving(pessoa)}><Archive size={17} /></button>}{hasPermission('pessoas.excluir') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${pessoa.nome_completo}`} onClick={() => setSelected(pessoa)}><Trash2 size={17} /></button>}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-6 grid min-w-0 grid-cols-1 gap-4 md:hidden">
            {items.map((pessoa) => (
              <Card key={pessoa.id} className="min-w-0 max-w-full p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 flex-1 items-center gap-3"><PessoaAvatar nome={pessoa.nome_completo} fotoUrl={pessoa.foto_url} className="h-12 w-12" /><div className="min-w-0"><p className="break-words font-bold text-surface-950">{pessoa.nome_completo}</p>{pessoa.nome_preferencial && <p className="mt-1 truncate text-xs text-surface-500">{pessoa.nome_preferencial}</p>}</div></div><PessoaStatusBadge status={pessoa.status} /></div><div className="mt-4"><CadastroIndicator pessoa={pessoa} /></div><dl className="mt-4 space-y-2 text-sm"><div><dt className="text-xs font-semibold text-surface-500">Congregação</dt><dd className="mt-0.5 break-words text-surface-800">{pessoa.congregacao ? formatCongregationLabel(pessoa.congregacao.nome_curto, pessoa.congregacao.nome) : '—'}</dd></div><div><dt className="text-xs font-semibold text-surface-500">Família</dt><dd className="mt-0.5 break-words text-surface-800">{pessoa.familia?.nome ?? '—'}</dd></div></dl><div className="mt-5 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}`)}><Eye size={15} />Visualizar</Button>{hasPermission('pessoas.editar') && <Button size="sm" variant="ghost" onClick={() => navigate(`/dashboard/pessoas/${pessoa.id}/editar`)}><Pencil size={15} />Editar</Button>}{hasPermission('pessoas.editar') && !pessoa.arquivado_em && <Button size="sm" variant="ghost" onClick={() => setArchiving(pessoa)}><Archive size={15} />Arquivar</Button>}{hasPermission('pessoas.excluir') && <Button size="sm" variant="ghost" className="text-error-700" onClick={() => setSelected(pessoa)}><Trash2 size={15} />Excluir</Button>}</div></Card>
            ))}
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row"><p className="text-sm text-surface-600">{intervalo}</p><div className="flex flex-wrap justify-center items-center gap-2"><Button size="sm" variant="outline" disabled={pagina <= 1} onClick={() => setPagina((current) => Math.max(current - 1, 1))}><ChevronLeft size={16} />Anterior</Button><span className="px-2 text-xs font-semibold text-surface-600">Página {pagina} de {totalPaginas}</span><Button size="sm" variant="outline" disabled={pagina >= totalPaginas} onClick={() => setPagina((current) => Math.min(current + 1, totalPaginas))}>Próxima<ChevronRight size={16} /></Button></div></div>
        </>
      )}

      <ArchivePersonDialog person={archiving} onClose={() => setArchiving(null)} onArchived={async () => { setArchiving(null); if (items.length === 1 && pagina > 1) setPagina((current) => current - 1); else await carregar(); }} />
      <ConfirmDialog open={Boolean(selected)} title="Excluir pessoa?" description={selected ? `O cadastro de ${selected.nome_completo} será excluído permanentemente. Esta ação não pode ser desfeita.` : ''} loading={deleting} onCancel={() => setSelected(null)} onConfirm={() => void handleDelete()} />
    </div>
  );
}
