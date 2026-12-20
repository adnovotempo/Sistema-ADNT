import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, CreditCard, ListChecks, Printer, Settings } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CardControlPanel } from '@/components/cartoes/CardControlPanel';
import { CardPrintPanel } from '@/components/cartoes/CardPrintPanel';
import { CardRequestsPanel } from '@/components/cartoes/CardRequestsPanel';
import { CardSettingsPanel } from '@/components/cartoes/CardSettingsPanel';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { countCardRequests } from '@/services/memberCardRequests';

const TABS = ['controle', 'pedidos', 'impressao', 'config'] as const;
type Tab = typeof TABS[number];
const NO_COUNTS = { aguardando: 0, pagos: 0 };

/** Cartões de membro: controle, pedidos de cartão impresso, impressão e configurações. */
export function MemberCardsPage() {
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission('cartoes.gerenciar');
  const [params, setParams] = useSearchParams();
  const requested = params.get('aba');
  const tab: Tab = TABS.includes(requested as Tab) ? requested as Tab : 'controle';
  const [counts, setCounts] = useState(NO_COUNTS);

  const refreshCounts = useCallback(() => {
    if (!congregacaoAtualId) { setCounts(NO_COUNTS); return; }
    // Sem a atualização do banco, a aba Pedidos explica o que falta; aqui o número só some.
    void countCardRequests(congregacaoAtualId).then(setCounts).catch(() => setCounts(NO_COUNTS));
  }, [congregacaoAtualId]);
  useEffect(() => { refreshCounts(); }, [refreshCounts]);

  const pending = counts.aguardando + counts.pagos;

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Secretaria" title="Cartões de membro" description="Acompanhe quem tem cartão, atenda os pedidos de cartão impresso e imprima frente e verso com os dados cadastrais." />
    <SegmentedTabs className="mt-6" label="Seções dos cartões" value={tab} onChange={(id) => setParams(id === 'controle' ? {} : { aba: id }, { replace: true })} items={[
      { id: 'controle', label: 'Controle', icon: <ListChecks size={16} /> },
      { id: 'pedidos', label: pending ? `Pedidos (${pending})` : 'Pedidos', icon: <ClipboardList size={16} /> },
      { id: 'impressao', label: 'Impressão', icon: <Printer size={16} /> },
      { id: 'config', label: 'Configurações', icon: <Settings size={16} /> },
    ] as const} />
    {tab === 'impressao' ? <CardPrintPanel canManage={canManage} />
      : !congregacaoAtualId ? <div className="mt-6"><EmptyState icon={CreditCard} title="Selecione uma congregação" description="O controle, os pedidos e as configurações dos cartões são separados por congregação." /></div>
        : tab === 'controle' ? <CardControlPanel congregacaoId={congregacaoAtualId} canManage={canManage} />
          : tab === 'pedidos' ? <CardRequestsPanel congregacaoId={congregacaoAtualId} canManage={canManage} paidCount={counts.pagos} onChanged={refreshCounts} />
            : <CardSettingsPanel congregacaoId={congregacaoAtualId} canManage={canManage} />}
  </div>;
}
