import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { CongregationContext } from '@/contexts/CongregationProvider';
import { CurrentUserContext } from '@/contexts/CurrentUserProvider';
import type { Congregacao } from '@/types/congregation';

/** Caminho base da área de EBD: painel ou Portal do Membro. */
const AreaContext = createContext({ ensinoBase: '/dashboard/ensino', portal: false });
export const useAreaContext = () => useContext(AreaContext);

/**
 * Reaproveita as telas do painel dentro do Portal, limitadas ao grupo que o
 * membro lidera. Isso só ajusta a interface: quem decide o acesso são as
 * regras do banco (lidera_louvor, lidera_coral, lidera_turma...).
 */
export function LeaderScope({ congregation, permissions, base = '/membro/lideranca', children }: { congregation: string; permissions: string[]; base?: string; children: ReactNode }) {
  const parent = useContext(CongregationContext);
  const current = useMemo<Congregacao>(() => parent?.congregacoes.find((item) => item.id === congregation)
    ?? { id: congregation, nome: '', nome_curto: null, cidade: null, estado: null, endereco: null, ativo: true, created_at: '', updated_at: '' }, [congregation, parent?.congregacoes]);
  const congregationValue = useMemo(() => ({
    congregacoes: [current], congregacaoAtual: current, congregacaoAtualId: congregation, setCongregacaoAtual: () => undefined,
    loading: false, error: null, refreshCongregacoes: async () => undefined,
  }), [congregation, current]);
  const userValue = useMemo(() => ({
    usuario: null, permissoes: [], permissaoCodes: permissions, accessStatus: 'authorized' as const,
    resolvedUserId: null, error: null, refresh: async () => undefined,
  }), [permissions]);
  return <AreaContext.Provider value={{ ensinoBase: base, portal: true }}>
    <CongregationContext.Provider value={congregationValue}>
      <CurrentUserContext.Provider value={userValue}>{children}</CurrentUserContext.Provider>
    </CongregationContext.Provider>
  </AreaContext.Provider>;
}
