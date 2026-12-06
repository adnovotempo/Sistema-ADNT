import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { isStandaloneDisplay } from '@/lib/appPaths';
import { AdminAppHome } from '@/pages/dashboard/AdminAppHome';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';

/** No aplicativo instalado abre a tela inicial em atalhos; no navegador, o painel completo. */
export function DashboardIndex() {
  const [params] = useSearchParams();
  const [standalone] = useState(isStandaloneDisplay);
  return standalone && params.get('painel') !== '1' ? <AdminAppHome /> : <DashboardPage />;
}
