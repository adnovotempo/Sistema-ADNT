import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, HeartHandshake, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { excluirFamilia, listarFamilias } from '@/services/familias';
import type { Familia } from '@/types/familia';

const POR_PAGINA = 12;

export function FamiliasPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const requestId = useRef(0);

  const [items, setItems] = useState<Familia[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<Familia | null>(null);

  const carregar = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(false);
    try {
      const result = await listarFamilias({ busca, pagina, porPagina: POR_PAGINA });
      if (requestId.current !== currentRequest) return;
      setItems(result.items);
      setTotal(result.total);
    } catch {
      if (requestId.current === currentRequest) setError(true);
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, [busca, pagina]);

  useEffect(() => {
    const timer = window.setTimeout(() => void carregar(), busca ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [busca, carregar]);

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
      await excluirFamilia(selected.id);
      showToast('Família excluída com sucesso.', 'success');
      setSelected(null);
      if (items.length === 1 && pagina > 1) setPagina((current) => current - 1);
      else await carregar();
    } catch {
      showToast('Não foi possível excluir esta família.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <SectionHeading
        eyebrow="Gestão de membros"
        title="Famílias"
        description="Organize os núcleos familiares e consulte as pessoas vinculadas a cada cadastro."
        action={hasPermission('pessoas.criar') ? <Button onClick={() => navigate('/dashboard/familias/nova')}><Plus size={17} />Nova família</Button> : undefined}
      />

      <Card className="mt-7 p-4 sm:p-5">
        <div className="max-w-xl">
          <Input
            label="Buscar família"
            value={busca}
            onChange={(event) => { setBusca(event.target.value); setPagina(1); }}
            placeholder="Digite o nome da família"
            icon={<Search size={16} />}
          />
        </div>
      </Card>

      {loading ? (
        <div className="mt-6 space-y-3" aria-label="Carregando famílias">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-20 animate-pulse rounded-2xl bg-surface-100" />)}</div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center"><p className="font-bold text-surface-900">Não foi possível carregar as famílias.</p><p className="mt-2 text-sm text-surface-600">Verifique sua conexão e tente novamente.</p><Button className="mt-5" variant="outline" onClick={() => void carregar()}>Tentar novamente</Button></Card>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState title="Nenhuma família encontrada" description="Ajuste a busca ou cadastre a primeira família." icon={HeartHandshake} /></div>
      ) : (
        <>
          <Card className="mt-6 hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-surface-200 bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-4">Família</th><th className="px-5 py-4">Observações</th><th className="px-5 py-4 text-right">Ações</th></tr></thead>
                <tbody className="divide-y divide-surface-100">
                  {items.map((familia) => (
                    <tr key={familia.id} className="transition hover:bg-primary-50/35">
                      <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><HeartHandshake size={18} /></span><p className="font-bold text-surface-950">{String(familia.codigo).padStart(3, '0')} · {familia.nome}</p></div></td>
                      <td className="max-w-xl px-5 py-4 text-surface-700"><p className="line-clamp-2">{familia.observacoes || '—'}</p></td>
                      <td className="px-5 py-4"><div className="flex justify-end gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Visualizar ${familia.nome}`} onClick={() => navigate(`/dashboard/familias/${familia.id}`)}><Eye size={17} /></button>{hasPermission('pessoas.editar') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${familia.nome}`} onClick={() => navigate(`/dashboard/familias/${familia.id}/editar`)}><Pencil size={17} /></button>}{hasPermission('pessoas.excluir') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${familia.nome}`} onClick={() => setSelected(familia)}><Trash2 size={17} /></button>}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="mt-6 grid gap-4 md:hidden">
            {items.map((familia) => (
              <Card key={familia.id} className="p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><HeartHandshake size={19} /></span><p className="font-bold text-surface-950">{String(familia.codigo).padStart(3, '0')} · {familia.nome}</p></div><p className="mt-4 line-clamp-3 text-sm leading-6 text-surface-600">{familia.observacoes || 'Nenhuma observação cadastrada.'}</p><div className="mt-5 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => navigate(`/dashboard/familias/${familia.id}`)}><Eye size={15} />Visualizar</Button>{hasPermission('pessoas.editar') && <Button size="sm" variant="ghost" onClick={() => navigate(`/dashboard/familias/${familia.id}/editar`)}><Pencil size={15} />Editar</Button>}{hasPermission('pessoas.excluir') && <Button size="sm" variant="ghost" className="text-error-700" onClick={() => setSelected(familia)}><Trash2 size={15} />Excluir</Button>}</div></Card>
            ))}
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row"><p className="text-sm text-surface-600">{intervalo}</p><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={pagina <= 1} onClick={() => setPagina((current) => Math.max(current - 1, 1))}><ChevronLeft size={16} />Anterior</Button><span className="px-2 text-xs font-semibold text-surface-600">Página {pagina} de {totalPaginas}</span><Button size="sm" variant="outline" disabled={pagina >= totalPaginas} onClick={() => setPagina((current) => Math.min(current + 1, totalPaginas))}>Próxima<ChevronRight size={16} /></Button></div></div>
        </>
      )}

      <ConfirmDialog open={Boolean(selected)} title="Excluir família?" description={selected ? `A família ${selected.nome} será excluída. As pessoas vinculadas permanecerão cadastradas, mas ficarão sem família.` : ''} loading={deleting} onCancel={() => setSelected(null)} onConfirm={() => void handleDelete()} />
    </div>
  );
}
