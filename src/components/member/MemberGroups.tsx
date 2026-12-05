import { CalendarDays, HandHelping, MapPin, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import type { MyGroups } from '@/services/leadership';

const TZ = 'America/Sao_Paulo';
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const when = (iso: string, allDay: boolean) => capitalize(new Date(iso).toLocaleString('pt-BR', allDay
  ? { weekday: 'long', day: '2-digit', month: 'long', timeZone: TZ }
  : { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ }));

/** Escalas do diaconato em que o membro está, nos próximos 90 dias. */
export function MemberDiaconatoGroup({ data }: { data: NonNullable<MyGroups['diaconato']> }) {
  return <section className="mt-6 space-y-4">
    <Card className="flex items-center gap-4 p-5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-950 text-white"><HandHelping size={22} /></span>
      <div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-600">Diaconato</p><p className="font-display text-lg font-bold text-surface-950">Você serve como {data.classificacao}</p><p className="text-sm text-surface-600">As escalas são montadas pelo Líder do Diaconato.</p></div>
    </Card>
    <h2 className="font-display text-lg font-bold text-surface-950">Minhas próximas escalas</h2>
    {!data.escalas.length ? <EmptyState icon={CalendarDays} title="Nenhuma escala próxima" description="Quando o líder escalar você em um culto, ele aparece aqui." />
      : <ul className="stagger grid gap-3 sm:grid-cols-2">{data.escalas.map((item) => <li key={item.evento_id}><Card className="h-full overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 bg-surface-950 px-5 py-3 text-white"><p className="text-sm font-semibold">{when(item.data_inicio, item.dia_inteiro)}</p>{item.status === 'rascunho' && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]">Rascunho</span>}</div>
        <div className="space-y-3 p-5">
          <p className="font-display text-lg font-bold text-surface-950">{item.titulo}</p>
          {item.local && <p className="flex items-center gap-1.5 text-sm text-surface-600"><MapPin size={14} />{item.local}</p>}
          <div className="flex flex-wrap gap-1.5">{(item.funcoes ?? []).map((duty, index) => <span key={index} className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-800 ring-1 ring-primary-100">{duty.funcao}</span>)}</div>
          {(item.funcoes ?? []).some((duty) => duty.observacoes) && <p className="text-xs leading-5 text-surface-600">{(item.funcoes ?? []).map((duty) => duty.observacoes).filter(Boolean).join(' · ')}</p>}
          {item.observacoes && <p className="whitespace-pre-wrap rounded-xl bg-surface-50 p-3 text-xs leading-5 text-surface-700">{item.observacoes}</p>}
        </div>
      </Card></li>)}</ul>}
  </section>;
}

/** Departamento de que o membro participa: função e liderança. */
export function MemberDepartmentGroup({ department }: { department: MyGroups['departamentos'][number] }) {
  return <section className="mt-6 space-y-4">
    <Card className="p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-600 text-white"><Users size={22} /></span>
        <div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-600">Departamento</p><p className="font-display text-xl font-bold text-surface-950">{department.nome}</p><p className="text-sm text-surface-600">Sua participação: {department.funcao || 'Membro'}</p></div>
      </div>
      {department.descricao && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-surface-700">{department.descricao}</p>}
    </Card>
    {department.lideranca.length > 0 && <Card className="p-5">
      <h2 className="font-display font-bold text-surface-950">Liderança</h2>
      <ul className="mt-3 divide-y divide-surface-100">{department.lideranca.map((person, index) => <li key={index} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="font-semibold text-surface-900">{person.nome}</span><span className="text-surface-500">{person.funcao}</span></li>)}</ul>
    </Card>}
    <p className="text-xs text-surface-500">Os comunicados do departamento chegam na aba Canal e no sino de notificações.</p>
  </section>;
}
