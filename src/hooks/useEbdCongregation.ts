import { useCongregation } from './useCongregation';
import { useCurrentUser } from './useCurrentUser';

export function useEbdCongregation() {
  const context = useCongregation();
  const { usuario } = useCurrentUser();
  const congregacoes = context.congregacoes.filter(c => usuario?.scope === 'global' || c.id === usuario?.congregacao_id);
  const congregacaoAtualId = congregacoes.some(c => c.id === context.congregacaoAtualId) ? context.congregacaoAtualId : congregacoes[0]?.id ?? null;
  return { ...context, congregacoes, congregacaoAtualId, setCongregacaoAtual: (id: string) => { if (congregacoes.some(c => c.id === id)) context.setCongregacaoAtual(id); } };
}
