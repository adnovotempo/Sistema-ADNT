import { BarChart3, ChevronRight, UsersRound, WalletCards } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { usePermissions } from '@/hooks/usePermissions';

export function ReportsHubPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  return <div className="container-page py-8 sm:py-10"><SectionHeading eyebrow="Análises e documentos" title="Relatórios" description="Escolha o tipo de relatório, aplique os filtros desejados e exporte ou imprima o resultado." /><div className="mt-8 grid gap-5 md:grid-cols-2">{hasPermission('relatorios.geral') && <ReportCard icon={BarChart3} title="Relatório geral da igreja" description="Panorama mensal, trimestral ou anual de membros, crescimento, visitantes e assiduidade na EBD e nos ensaios." onClick={() => navigate('/dashboard/relatorios/geral')} />}{hasPermission('financeiro.visualizar') && <ReportCard icon={WalletCards} title="Relatório financeiro" description="Entradas, saídas, dízimos, ofertas e contribuições por período, categoria, pessoa, origem ou congregação." onClick={() => navigate('/dashboard/relatorios/financeiro')} />}{hasPermission('pessoas.visualizar') && <ReportCard icon={UsersRound} title="Relatório de membros" description="Pessoas cadastradas por status, idade, sexo, departamento, grupo, família e congregação." onClick={() => navigate('/dashboard/relatorios/membros')} />}</div></div>;
}

function ReportCard({ icon: Icon, title, description, onClick }: { icon: typeof BarChart3; title: string; description: string; onClick: () => void }) {
  return <Card className="group p-6 transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-soft"><button type="button" onClick={onClick} className="w-full text-left"><div className="flex items-start gap-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Icon size={23} /></span><span className="min-w-0 flex-1"><span className="block text-xl font-bold text-surface-950">{title}</span><span className="mt-2 block text-sm leading-6 text-surface-600">{description}</span><span className="mt-5 inline-flex items-center gap-1 text-sm font-bold text-primary-700">Abrir relatório <ChevronRight size={16} className="transition group-hover:translate-x-1" /></span></span></div></button></Card>;
}
