import { useEffect, useMemo, useState } from 'react';
import { Check, KeyRound, Loader2, Save, ShieldCheck, UserCog, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import {
  getPersonAdministrativeAccess,
  listPermissionCatalog,
  savePersonAdministrativeAccess,
} from '@/services/usuarios';
import type { Permissao, PersonAdministrativeAccess } from '@/types/usuario';

interface AdministrativeAccessManagerProps {
  pessoaId: string;
  personName: string;
  onClose: () => void;
}

const MODULE_LABELS: Record<string, string> = {
  pessoas: 'Pessoas e pré-cadastros',
  departamentos: 'Departamentos',
  grupos: 'Grupos',
  louvor: 'Louvor',
  coral: 'Coral',
  diaconato: 'Diaconato',
  cartoes: 'Cartões de membro',
  ensino: 'EBD',
  patrimonio: 'Patrimônio',
  agenda: 'Agenda e eventos',
  comunicacao: 'Comunicação',
  documentos: 'Documentos',
  relatorios: 'Relatórios',
  configuracoes: 'Configurações institucionais',
  financeiro: 'Financeiro',
};

function publicErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) return cause.message;
  return 'Não foi possível concluir a operação.';
}

export function AdministrativeAccessManager({ pessoaId, personName, onClose }: AdministrativeAccessManagerProps) {
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<Permissao[]>([]);
  const [access, setAccess] = useState<PersonAdministrativeAccess | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      listPermissionCatalog(),
      getPersonAdministrativeAccess(pessoaId),
    ])
      .then(([permissions, currentAccess]) => {
        if (!mounted) return;
        setCatalog(permissions);
        setAccess(currentAccess);
        setSelected(new Set(currentAccess.permissoes));
        setActive(currentAccess.ativo);
      })
      .catch((cause) => {
        if (mounted) setError(publicErrorMessage(cause));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [pessoaId]);

  const groupedPermissions = useMemo(() => catalog.reduce<Record<string, Permissao[]>>((groups, permission) => {
    (groups[permission.modulo] ??= []).push(permission);
    return groups;
  }, {}), [catalog]);

  const togglePermission = (code: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleModule = (permissions: Permissao[]) => {
    setSelected((current) => {
      const next = new Set(current);
      const allSelected = permissions.every((permission) => next.has(permission.codigo));
      permissions.forEach((permission) => {
        if (allSelected) next.delete(permission.codigo);
        else next.add(permission.codigo);
      });
      return next;
    });
  };

  const selectLocalSecretaryPreset = () => {
    setSelected(new Set(catalog.filter((permission) => permission.modulo !== 'financeiro').map((permission) => permission.codigo)));
    setActive(true);
  };

  const handleSave = async () => {
    if (active && selected.size === 0) {
      showToast('Selecione pelo menos uma permissão.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await savePersonAdministrativeAccess(pessoaId, [...selected], active);
      setAccess(saved);
      setSelected(new Set(saved.permissoes));
      setActive(saved.ativo);
      showToast('Acesso administrativo atualizado com segurança.', 'success');
    } catch (cause) {
      showToast(publicErrorMessage(cause), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-surface-950/60 px-3 py-4 backdrop-blur-sm sm:px-6 sm:py-8"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="administrative-access-title"
        className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-surface-200 bg-gradient-to-r from-primary-50 to-white p-5 sm:p-6">
          <div className="flex min-w-0 gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserCog size={22} /></span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-700">Somente Administrador Geral</p>
              <h2 id="administrative-access-title" className="mt-1 text-xl font-extrabold text-surface-950">Gerenciar acesso de {personName}</h2>
              <p className="mt-1 text-sm leading-6 text-surface-600">Defina quais áreas administrativas esta pessoa poderá visualizar ou gerenciar na própria congregação.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded-lg p-2 text-surface-500 transition hover:bg-white hover:text-surface-900" aria-label="Fechar"><X size={20} /></button>
        </div>

        {loading ? (
          <div className="flex min-h-72 items-center justify-center gap-3 p-8 text-sm font-semibold text-surface-600"><Loader2 size={20} className="animate-spin text-primary-600" />Carregando permissões...</div>
        ) : error ? (
          <div className="p-6 sm:p-8"><div className="rounded-xl border border-error-200 bg-error-50 p-5 text-sm text-error-800"><p className="font-bold">Não foi possível carregar o acesso.</p><p className="mt-1 leading-6">{error}</p></div></div>
        ) : access?.protegido ? (
          <div className="p-6 sm:p-8"><div className="rounded-xl border border-warning-200 bg-warning-50 p-5 text-sm text-warning-900"><p className="font-bold">Conta protegida</p><p className="mt-1 leading-6">O acesso do Administrador Geral não pode ser alterado nesta tela, evitando que o sistema fique sem administração geral.</p></div></div>
        ) : !access?.possui_conta ? (
          <div className="p-6 sm:p-8"><div className="rounded-xl border border-warning-200 bg-warning-50 p-5"><div className="flex gap-3"><KeyRound size={20} className="mt-0.5 shrink-0 text-warning-700" /><div><p className="font-bold text-warning-950">Esta pessoa ainda não possui uma conta</p><p className="mt-1 text-sm leading-6 text-warning-900">Feche esta janela e use a área “Acesso ao Portal do Membro” para enviar o convite. Depois que a conta estiver vinculada, volte aqui para liberar o painel administrativo.</p></div></div></div></div>
        ) : (
          <>
            <div className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 rounded-xl border border-surface-200 bg-surface-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} className="mt-1 h-4 w-4 rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
                  <span><span className="block text-sm font-bold text-surface-900">Acesso administrativo ativo</span><span className="mt-0.5 block text-xs leading-5 text-surface-500">Ao desativar, o usuário não entra no painel, mas a seleção pode ser preservada para uma futura reativação.</span></span>
                </label>
                <span className="shrink-0 rounded-full bg-primary-100 px-3 py-1 text-xs font-bold text-primary-800">{selected.size} permissões selecionadas</span>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={selectLocalSecretaryPreset}><ShieldCheck size={15} />Secretaria local sem Financeiro</Button>
                <Button size="sm" variant="outline" onClick={() => setSelected(new Set(catalog.map((permission) => permission.codigo)))}>Marcar tudo</Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção</Button>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {Object.entries(groupedPermissions).map(([module, permissions]) => {
                  const moduleSelected = permissions.filter((permission) => selected.has(permission.codigo)).length;
                  return (
                    <div key={module} className={`rounded-xl border p-4 transition ${module === 'financeiro' ? 'border-warning-200 bg-warning-50/60' : 'border-surface-200 bg-white'}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div><h3 className="text-sm font-extrabold text-surface-950">{MODULE_LABELS[module] ?? module}</h3><p className="mt-0.5 text-xs text-surface-500">{moduleSelected} de {permissions.length} selecionadas</p></div>
                        <button type="button" onClick={() => toggleModule(permissions)} className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-primary-700 hover:bg-primary-50">{moduleSelected === permissions.length ? 'Desmarcar' : 'Marcar módulo'}</button>
                      </div>
                      <div className="mt-4 space-y-3">
                        {permissions.map((permission) => {
                          const checked = selected.has(permission.codigo);
                          return (
                            <label key={permission.id} className="flex cursor-pointer items-start gap-3 rounded-lg p-1.5 hover:bg-surface-50">
                              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${checked ? 'border-primary-600 bg-primary-600 text-white' : 'border-surface-300 bg-white'}`}>{checked && <Check size={14} strokeWidth={3} />}</span>
                              <input type="checkbox" checked={checked} onChange={() => togglePermission(permission.codigo)} className="sr-only" />
                              <span><span className="block text-sm font-semibold text-surface-800">{permission.nome}</span>{permission.descricao && <span className="mt-0.5 block text-xs leading-5 text-surface-500">{permission.descricao}</span>}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-surface-200 bg-white p-4 sm:flex-row sm:justify-end sm:p-5">
              <Button variant="outline" onClick={onClose}>Cancelar</Button>
              <Button onClick={() => void handleSave()} loading={saving}><Save size={17} />Salvar nível de acesso</Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
