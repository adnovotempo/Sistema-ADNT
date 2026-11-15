const COLORS = ['#176b87','#ef8e3b','#b64e63','#7b78b6'];
export function ReportLineChart({ labels, values, title }: { labels: string[]; values: (number | null)[]; title: string }) {
  const max = Math.max(1,...values.flatMap(v => v == null ? [] : [v]));
  const x = (i: number) => 55 + i * 600 / Math.max(1, labels.length - 1);
  const y = (v: number) => 235 - v / max * 185;
  const segments: string[][] = [[]];
  values.forEach((v,i) => { if (v == null) segments.push([]); else segments[segments.length-1].push(`${x(i)},${y(v)}`); });
  return <figure><figcaption className="mb-3 font-bold">{title}</figcaption><svg viewBox="0 0 720 290" role="img" aria-label={title} className="w-full"><title>{title}</title>{[0,.25,.5,.75,1].map(r => <g key={r}><line x1="55" x2="660" y1={y(max*r)} y2={y(max*r)} stroke="#e1e7ec" /><text x="45" y={y(max*r)+4} textAnchor="end" fill="#64748b" fontSize="11">{Math.round(max*r)}</text></g>)}{segments.filter(s => s.length).map((points,i) => <polyline key={i} points={points.join(' ')} fill="none" stroke="#176b87" strokeWidth="3" />)}{labels.map((label,i) => <g key={label}><text x={x(i)} y="260" textAnchor="middle" fill="#64748b" fontSize="11">{label}</text>{values[i] != null && <><circle cx={x(i)} cy={y(values[i]!)} r="5" fill="#176b87"><title>{label}: {values[i]}</title></circle><text x={x(i)} y={y(values[i]!)-12} textAnchor="middle" fill="#134d62" fontSize="12">{values[i]}</text></>}</g>)}</svg>{values.every(v => v == null) && <p className="text-xs text-surface-500">Sem histórico suficiente para este período.</p>}</figure>;
}
export function ReportPieChart({ title, entries }: { title: string; entries: { label: string; value: number }[] }) {
  const total = entries.reduce((n,e) => n+e.value,0); let angle = -Math.PI/2;
  return <figure><figcaption className="mb-3 font-bold">{title}</figcaption><div className="flex flex-wrap items-center justify-center gap-6"><svg viewBox="0 0 220 220" className="h-48 w-48" role="img" aria-label={title}><title>{title}</title>{!total ? <circle cx="110" cy="110" r="90" fill="#e2e8f0" /> : entries.map((entry,i) => {
    const start = angle; angle += entry.value/total*Math.PI*2;
    const path = `M 110 110 L ${110+90*Math.cos(start)} ${110+90*Math.sin(start)} A 90 90 0 ${entry.value/total>.5?1:0} 1 ${110+90*Math.cos(angle)} ${110+90*Math.sin(angle)} Z`;
    return entry.value === total ? <circle key={entry.label} cx="110" cy="110" r="90" fill={COLORS[i%COLORS.length]}><title>{entry.label}: {entry.value}</title></circle> : entry.value > 0 ? <path key={entry.label} d={path} fill={COLORS[i%COLORS.length]} stroke="white" strokeWidth="2"><title>{entry.label}: {entry.value}</title></path> : null;
  })}</svg><ul className="space-y-2 text-sm">{entries.map((e,i) => <li key={e.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{backgroundColor:COLORS[i%COLORS.length]}} />{e.label}: <strong>{e.value}</strong>{total ? ` (${Math.round(e.value/total*100)}%)` : ''}</li>)}</ul></div>{!total && <p className="mt-3 text-center text-xs text-surface-500">Sem registros neste período.</p>}</figure>;
}
