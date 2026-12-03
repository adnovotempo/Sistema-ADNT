import { useId } from 'react';

const integer = new Intl.NumberFormat('pt-BR');
const dashboardColors = ['#237e48', '#d97706', '#64748b', '#b64e63'];

export function RegistrationChart({ points }: { points: { key: string; label: string; value: number }[] }) {
  const gradient = useId();
  const maximum = Math.max(4, ...points.map((point) => point.value));
  const ceiling = Math.ceil(maximum / 4) * 4;
  const x = (index: number) => 52 + index * 650 / Math.max(1, points.length - 1);
  const y = (value: number) => 220 - value / ceiling * 170;
  const line = points.map((point, index) => `${x(index)},${y(point.value)}`).join(' ');
  return <figure aria-label="Cadastros de pessoas por mês">
    <div className="overflow-x-auto pb-2">
      <svg viewBox="0 0 750 270" className="w-full min-w-[480px]" role="img" aria-label="Evolução mensal dos cadastros">
        <title>Novos cadastros por mês. Os valores estão disponíveis na tabela abaixo.</title>
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ec5727" stopOpacity="0.24" /><stop offset="100%" stopColor="#ec5727" stopOpacity="0.01" /></linearGradient></defs>
        {[0, 1, 2, 3, 4].map((step) => <g key={step}><line x1="52" x2="710" y1={y(ceiling * step / 4)} y2={y(ceiling * step / 4)} stroke="#e5e8eb" strokeDasharray="4 5" /><text x="40" y={y(ceiling * step / 4) + 4} textAnchor="end" fontSize="12" fill="#6b7280">{integer.format(ceiling * step / 4)}</text></g>)}
        <polygon points={`52,220 ${line} ${x(points.length - 1)},220`} fill={`url(#${gradient})`} />
        <polyline points={line} fill="none" stroke="#dd3f15" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point, index) => <g key={point.key}>
          <circle cx={x(index)} cy={y(point.value)} r="5" fill="white" stroke="#dd3f15" strokeWidth="3"><title>{`${point.label}: ${point.value} cadastro(s)`}</title></circle>
          <text x={x(index)} y={y(point.value) - 14} textAnchor="middle" fontSize="13" fontWeight="700" fill="#922713">{integer.format(point.value)}</text>
          <text x={x(index)} y="250" textAnchor="middle" fontSize="12" fill="#6b7280">{point.label}</text>
        </g>)}
      </svg>
    </div>
    <details className="mt-2 text-sm text-surface-600"><summary className="cursor-pointer font-semibold">Ver dados do gráfico</summary><table className="mt-3 w-full text-left"><caption className="sr-only">Cadastros por mês</caption><thead><tr><th className="py-2">Mês</th><th className="py-2 text-right">Cadastros</th></tr></thead><tbody>{points.map((point) => <tr key={point.key} className="border-t border-surface-100"><td className="py-1.5">{point.label}</td><td className="text-right">{point.value}</td></tr>)}</tbody></table></details>
  </figure>;
}

export function StatusDonut({ entries }: { entries: { label: string; value: number }[] }) {
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  let offset = 0;
  return <figure aria-label="Situação atual dos membros">
    <div className="relative mx-auto h-52 w-52">
      <svg viewBox="0 0 220 220" className="h-full w-full -rotate-90" role="img" aria-label={`Situação atual: ${total} pessoas cadastradas`}>
        <title>{entries.map((entry) => `${entry.label}: ${entry.value}`).join('; ')}</title>
        <circle cx="110" cy="110" r="86" fill="none" stroke="#f1f3f5" strokeWidth="23" />
        {entries.map((entry, index) => {
          const start = offset;
          const percentage = total ? entry.value / total * 100 : 0;
          offset += percentage;
          return percentage > 0 && <circle key={entry.label} cx="110" cy="110" r="86" fill="none" stroke={dashboardColors[index]} strokeWidth="23" pathLength="100" strokeDasharray={`${percentage} ${100 - percentage}`} strokeDashoffset={-start} />;
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-4xl font-extrabold tracking-tight text-surface-950">{integer.format(total)}</span><span className="mt-1 text-center text-sm leading-5 text-surface-600">pessoas no<br />cadastro</span></div>
    </div>
    <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">{entries.map((entry, index) => <li key={entry.label} className="flex items-center gap-2 text-sm"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: dashboardColors[index] }} /><span className="flex-1 text-surface-600">{entry.label}</span><strong className="text-surface-950">{integer.format(entry.value)}</strong></li>)}</ul>
    {!total && <p className="mt-4 text-center text-sm text-surface-600">Nenhuma pessoa cadastrada nesta congregação.</p>}
  </figure>;
}

export function FinanceChart({ points }: { points: { key: string; label: string; income: number; expense: number }[] }) {
  const ceiling = Math.max(1, ...points.flatMap((point) => [point.income, point.expense]));
  const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  return <figure aria-label="Entradas e saídas financeiras por mês">
    <div className="mb-5 flex gap-5 text-sm text-surface-700"><span className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-secondary-600" />Entradas</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-primary-600" />Saídas</span></div>
    <div className="overflow-x-auto pb-2"><div className="flex min-w-[480px] items-end gap-3 border-b border-surface-200 px-2 pt-10">
      {points.map((point) => <div key={point.key} className="min-w-0 flex-1 text-center"><div className="flex h-44 items-end justify-center gap-1.5">
        <div title={`${point.label}: ${currency.format(point.income)} de entradas`} className="w-full max-w-8 rounded-t-lg bg-gradient-to-t from-secondary-700 to-secondary-400" style={{ height: `${point.income / ceiling * 100}%` }} />
        <div title={`${point.label}: ${currency.format(point.expense)} de saídas`} className="w-full max-w-8 rounded-t-lg bg-gradient-to-t from-primary-700 to-primary-400" style={{ height: `${point.expense / ceiling * 100}%` }} />
      </div><p className="py-3 text-xs text-surface-600">{point.label}</p></div>)}
    </div></div>
    <details className="mt-4 text-sm text-surface-600"><summary className="cursor-pointer font-semibold">Ver valores do gráfico</summary><div className="overflow-x-auto"><table className="mt-3 w-full text-left"><caption className="sr-only">Movimentação financeira mensal</caption><thead><tr><th className="py-2">Mês</th><th className="text-right">Entradas</th><th className="text-right">Saídas</th></tr></thead><tbody>{points.map((point) => <tr key={point.key} className="border-t border-surface-100"><td className="py-2">{point.label}</td><td className="text-right">{currency.format(point.income)}</td><td className="text-right">{currency.format(point.expense)}</td></tr>)}</tbody></table></div></details>
  </figure>;
}
