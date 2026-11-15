import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ReportExport } from '@/components/ui/ReportExport';
import { ReportLineChart, ReportPieChart } from '@/components/ui/ReportCharts';
import { attendanceRate, churchReportBounds, type ChurchReport, type ReportPeriod } from '@/utils/churchReport';

export function ChurchReportPage() {
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const [cid,setCid] = useState(congregacaoAtualId ?? '');
  const [period,setPeriod] = useState<ReportPeriod>('monthly'), [year,setYear] = useState(new Date().getFullYear()), [selection,setSelection] = useState(new Date().getMonth()+1);
  const [data,setData] = useState<ChurchReport | null>(null), [loading,setLoading] = useState(true), [error,setError] = useState(''), [attempt,setAttempt] = useState(0);
  const bounds = churchReportBounds(period,year,selection);
  const actualCid = usuario?.scope === 'global' ? cid : usuario?.congregacao_id;
  useEffect(() => {
    let active = true; setLoading(true); setData(null); setError('');
    void supabase.rpc('relatorio_geral_igreja', { p_congregacao: actualCid || null, p_inicio: bounds.start, p_fim: bounds.end }).then(({data,error}) => {
      if (!active) return;
      if (error) setError(error.code === 'PGRST202' ? 'A atualização do relatório geral precisa ser aplicada no banco.' : 'Não foi possível gerar o relatório. Confira suas permissões e tente novamente.'); else setData(data as ChurchReport);
      setLoading(false);
    });
    return () => { active=false; };
  },[actualCid,bounds.start,bounds.end,attempt]);
  const delta = data?.ativos_inicio != null && data?.ativos_fim != null ? data.ativos_fim-data.ativos_inicio : null;
  const date = (s: string) => s.slice(0,10).split('-').reverse().join('/');
  return <div className="container-page space-y-6 py-8"><Link className="text-sm font-semibold text-primary-700" to="/dashboard/relatorios">← Relatórios</Link><SectionHeading eyebrow="Liderança" title="Relatório geral da igreja" description="Membros, crescimento e assiduidade para as reuniões da liderança." />
    <Card className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4"><Select label="Período" value={period} onChange={e => { setPeriod(e.target.value as ReportPeriod); setSelection(1); }}><option value="monthly">Mensal</option><option value="quarterly">Trimestral</option><option value="yearly">Anual</option></Select><Input label="Ano" type="number" min={2000} max={2100} value={year} onChange={e => { const n=Number(e.target.value); if(n>=2000&&n<=2100)setYear(n); }} />{period !== 'yearly' && <Select label={period === 'monthly' ? 'Mês' : 'Trimestre'} value={selection} onChange={e => setSelection(Number(e.target.value))}>{Array.from({length:period==='monthly'?12:4},(_,i) => <option key={i} value={i+1}>{period==='monthly'?new Date(2026,i,1).toLocaleDateString('pt-BR',{month:'long'}):`${i+1}º trimestre`}</option>)}</Select>}<Select label="Congregação" disabled={usuario?.scope!=='global'} value={actualCid ?? ''} onChange={e => setCid(e.target.value)}>{usuario?.scope==='global' && <option value="">Todas as congregações</option>}{congregacoes.map(c => <option key={c.id} value={c.id}>{c.nome_curto||c.nome}</option>)}</Select></Card>
    {loading ? <p role="status">Consolidando os dados da igreja...</p> : error ? <Card className="p-6"><p role="alert">{error}</p><Button className="mt-4" onClick={() => setAttempt(n=>n+1)}>Tentar novamente</Button></Card> : data && <>
      <div id="church-general-report" className="space-y-6 bg-white p-4 sm:p-6"><header className="border-b pb-5"><p className="text-xs font-bold uppercase text-primary-700">AD Novo Tempo · Relatório da liderança</p><h2 className="mt-2 text-2xl font-extrabold">Panorama da igreja</h2><p className="mt-2 text-sm">{date(bounds.start)} a {date(bounds.end)} · {congregacoes.find(c=>c.id===actualCid)?.nome ?? 'Todas as congregações'}</p><p className="mt-1 text-xs text-surface-500">Gerado em {new Date(data.gerado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}. Períodos em andamento consideram registros até este momento.</p></header>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
          ['Membros ativos hoje',data.atual.ativos],['Cadastros no período',data.novos],['Visitantes no período',data.visitantes],['Variação de ativos',delta==null?'Sem histórico':`${delta>0?'+':''}${delta}`],
        ].map(([label,value])=><Card key={label} className="p-4"><p className="text-xs text-surface-500">{label}</p><p className="mt-2 text-2xl font-extrabold">{value}</p></Card>)}</div>
        <p className="rounded-xl bg-primary-50 p-4 text-sm">{delta==null ? `A comparação de membros ativos exige histórico desde o início do período. O acompanhamento de mudanças começou em ${new Date(data.historico_desde).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}. Os cadastros anteriores não permitem reconstruir com precisão o total de ativos de cada data.` : `O total de membros ativos passou de ${data.ativos_inicio} para ${data.ativos_fim}: ${delta>0?'aumento':delta<0?'redução':'estabilidade'} de ${Math.abs(delta)} membro(s).`}</p>
        <div className="grid gap-6 lg:grid-cols-2"><Card className="p-5"><ReportLineChart title="Evolução dos membros ativos" labels={data.serie.map(s=>s.mes.slice(5,7)+'/'+s.mes.slice(0,4))} values={data.serie.map(s=>s.ativos)} /></Card><Card className="p-5"><ReportLineChart title="Cadastros de membros por mês" labels={data.serie.map(s=>s.mes.slice(5,7)+'/'+s.mes.slice(0,4))} values={data.serie.map(s=>s.novos)} /></Card></div>
        <Card className="p-5"><ReportPieChart title="Situação atual do cadastro de membros" entries={[{label:'Ativos',value:data.atual.ativos},{label:'Inativos',value:data.atual.inativos},{label:'Transferidos',value:data.atual.transferidos},{label:'Falecidos',value:data.atual.falecidos}]} /></Card>
        <section className="space-y-4"><h3 className="text-xl font-extrabold">Assiduidade na EBD e nos ensaios</h3><p className="text-xs text-surface-500">Percentual = presenças ÷ (presenças + faltas + faltas justificadas). Registros não preenchidos ficam fora do percentual e aparecem como pendentes. Contagens representam participações, não pessoas únicas.</p><div className="grid gap-4 xl:grid-cols-3">{data.frequencia.map(row => <Card key={row.atividade} className="p-5"><h4 className="font-extrabold">{row.atividade}</h4><p className="my-2 text-2xl font-extrabold text-primary-700">{attendanceRate(row)==null?'Sem chamada':`${attendanceRate(row)}% de presença`}</p><p className="mb-4 text-xs text-surface-500">{row.eventos} evento(s) · {row.pendentes} registro(s) pendente(s)</p><ReportPieChart title={`Participação · ${row.atividade}`} entries={[{label:'Presenças',value:row.presentes},{label:'Faltas',value:row.faltas},{label:'Justificadas',value:row.justificadas}]} /></Card>)}</div>
          <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr>{['Atividade','Eventos','Presenças','Faltas','Justificadas','Pendências','Assiduidade'].map(h=><th key={h} className="border-b p-3">{h}</th>)}</tr></thead><tbody>{data.frequencia.map(r=><tr key={r.atividade}>{[r.atividade,r.eventos,r.presentes,r.faltas,r.justificadas,r.pendentes,attendanceRate(r)==null?'Sem dados':`${attendanceRate(r)}%`].map((v,i)=><td key={i} className="border-b p-3">{v}</td>)}</tr>)}</tbody></table></div>
        </section><p className="text-xs text-surface-500">Cadastros no período usam a data de cadastro e não equivalem ao saldo de membros ativos. Eventos cancelados e ensaios futuros não entram na assiduidade. A EBD considera aulas realizadas; o Coral considera ensaios, separados de participações em cultos.</p>
      </div><ReportExport target="church-general-report" filename={`relatorio-geral-${bounds.start}-${bounds.end}`} width={1400} landscape />
    </>}
  </div>;
}
