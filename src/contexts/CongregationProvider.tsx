import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getCongregacoes } from '@/services/congregacoes';
import type { Congregacao, CongregationContextValue } from '@/types/congregation';

const STORAGE_KEY = 'ad_novo_tempo_congregacao_id';
export const CongregationContext = createContext<CongregationContextValue | undefined>(undefined);

export function CongregationProvider({ children }: { children: ReactNode }) {
  const [congregacoes, setCongregacoes] = useState<Congregacao[]>([]);
  const [congregacaoAtualId, setCongregacaoAtualIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCongregacoes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await getCongregacoes();
      setCongregacoes(items);
      const savedId = localStorage.getItem(STORAGE_KEY);
      const nextId = items.some((item) => item.id === savedId) ? savedId : items[0]?.id ?? null;
      setCongregacaoAtualIdState(nextId);
      if (nextId) localStorage.setItem(STORAGE_KEY, nextId);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      setError('Não foi possível carregar as congregações.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCongregacoes();
  }, [refreshCongregacoes]);

  const setCongregacaoAtual = useCallback((id: string) => {
    if (!congregacoes.some((item) => item.id === id)) return;
    setCongregacaoAtualIdState(id);
    localStorage.setItem(STORAGE_KEY, id);
  }, [congregacoes]);

  const value = useMemo<CongregationContextValue>(() => ({
    congregacoes,
    congregacaoAtual: congregacoes.find((item) => item.id === congregacaoAtualId) ?? null,
    congregacaoAtualId,
    setCongregacaoAtual,
    loading,
    error,
    refreshCongregacoes,
  }), [congregacoes, congregacaoAtualId, error, loading, refreshCongregacoes, setCongregacaoAtual]);

  return <CongregationContext.Provider value={value}>{children}</CongregationContext.Provider>;
}
