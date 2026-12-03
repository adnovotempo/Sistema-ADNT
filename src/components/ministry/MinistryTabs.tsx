import { useState, type ReactNode } from 'react';
import { BarChart3, CalendarDays, CalendarX2, ListMusic, RefreshCw, Users } from 'lucide-react';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { PageTransition } from '@/components/common/PageTransition';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { useMinistryEvents } from '@/hooks/useMinistryEvents';
import type { MinistryModule, MinistrySong, MinistryTeamMember } from '@/services/ministry';
import { AvailabilitySection, ReportsSection } from './MinistryInsights';
import { SchedulesSection, type MinistryData } from './SchedulesSection';

interface MinistryTabsProps {
  module: MinistryModule;
  congregation: string;
  team: MinistryTeamMember[];
  songs: MinistrySong[];
  canManage: boolean;
  repertoire: ReactNode;
  teamContent: ReactNode;
  renderMaterials?: (songId: string) => ReactNode;
}

type Tab = 'escalas' | 'repertorio' | 'equipe' | 'disponibilidade' | 'relatorios';

/** Estrutura comum do Louvor e do Coral. */
export function MinistryTabs({ module, congregation, team, songs, canManage, repertoire, teamContent, renderMaterials }: MinistryTabsProps) {
  const [tab, setTab] = useState<Tab>('escalas');
  const { events, unavailable, status, reload } = useMinistryEvents(module, congregation, team);
  const data: MinistryData = { module, congregation, events, team, songs, unavailable, canManage, reload, renderMaterials };
  const needsEvents = tab !== 'repertorio' && tab !== 'equipe';

  return <>
    <SegmentedTabs className="mt-7" label={module === 'louvor' ? 'Áreas do Louvor' : 'Áreas do Coral'} value={tab} onChange={setTab} items={[
      { id: 'escalas', label: 'Escalas', icon: <CalendarDays size={17} /> },
      { id: 'repertorio', label: module === 'louvor' ? 'Repertório' : 'Hinos', icon: <ListMusic size={17} /> },
      { id: 'equipe', label: 'Equipe', icon: <Users size={17} /> },
      { id: 'disponibilidade', label: 'Disponibilidade', icon: <CalendarX2 size={17} /> },
      { id: 'relatorios', label: 'Relatórios', icon: <BarChart3 size={17} /> },
    ]} />
    <PageTransition transitionKey={tab} className="mt-6">
      {needsEvents && status === 'loading' ? <LoadingScreen fullPage={false} message="Carregando escalas..." />
        : needsEvents && status !== 'ready' ? <Card className="p-8 text-center"><p className="text-lg font-bold text-surface-950">{status === 'pending' ? 'Atualização do banco pendente' : 'Não foi possível carregar as escalas'}</p><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-surface-600">{status === 'pending' ? 'Aplique no Supabase a migração 20261202230000_escalas_louvor_coral.sql e tente novamente.' : 'Verifique sua conexão e tente novamente.'}</p><Button className="mt-5" variant="outline" onClick={() => void reload()}><RefreshCw size={16} />Tentar novamente</Button></Card>
          : tab === 'escalas' ? <SchedulesSection {...data} />
            : tab === 'repertorio' ? repertoire
              : tab === 'equipe' ? teamContent
                : tab === 'disponibilidade' ? <AvailabilitySection {...data} />
                  : <ReportsSection {...data} />}
    </PageTransition>
  </>;
}
