import type { DiaconatoDuty, DiaconatoRole } from '@/types/diaconato';
import { groupDuties, roleKey } from '@/utils/diaconato';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

export function DutyEditor({ duties, roles, members, disabled, onChange }: {
  duties: DiaconatoDuty[]; roles: DiaconatoRole[]; members: { id: string; name: string; active: boolean }[];
  disabled: boolean; onChange: (duties: DiaconatoDuty[]) => void;
}) {
  const groups = groupDuties(duties);
  const replace = (rows: DiaconatoDuty[], next: DiaconatoDuty[]) => {
    const ids = new Set(rows.map(r => r.id));
    const index = duties.findIndex(d => ids.has(d.id));
    const result = duties.filter(d => !ids.has(d.id));
    result.splice(index, 0, ...next);
    if (result.length <= 200) onChange(result);
  };
  return <div className="space-y-4">
    {!disabled && <Select label="Adicionar função cadastrada" name="escala-funcao-cadastro" value="" disabled={duties.length >= 200} onChange={e => {
      const role = roles.find(r => r.id === e.target.value);
      if (role) onChange([...duties, { id: crypto.randomUUID(), funcao: role.nome, observacoes: role.descricao, integrante_id: null, ordem: duties.length }]);
    }}><option value="">Selecione uma função</option>{roles.filter(r => r.ativo && !duties.some(d => roleKey(d.funcao) === roleKey(r.nome))).map(r => <option key={r.id} value={r.id}>{r.nome}</option>)}</Select>}
    {groups.map((rows, index) => {
      const first = rows[0];
      const selected = rows.flatMap(r => r.integrante_id ? [r.integrante_id] : []);
      return <div key={first.id} className="space-y-4 rounded-xl border border-surface-200 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Função {index + 1}</h3>{!disabled && <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={index === 0} aria-label="Mover função para cima" onClick={() => { const next = [...groups]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next.flat()); }}>↑</Button>
          <Button size="sm" variant="ghost" disabled={index === groups.length - 1} aria-label="Mover função para baixo" onClick={() => { const next = [...groups]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; onChange(next.flat()); }}>↓</Button>
          <Button size="sm" variant="ghost" onClick={() => replace(rows, [])}>Remover</Button>
        </div>}</div>
        <Input name={`funcao-${first.id}`} label="Função" required maxLength={120} value={first.funcao} disabled={disabled} onChange={e => replace(rows, rows.map(r => ({ ...r, funcao: e.target.value })))} />
        <Input name={`orientacao-${first.id}`} label="O que fazer nesta função" maxLength={500} value={first.observacoes} disabled={disabled} onChange={e => replace(rows, rows.map(r => ({ ...r, observacoes: e.target.value })))} />
        <fieldset disabled={disabled}><legend className="mb-2 text-sm font-semibold">Obreiros responsáveis · {selected.length} selecionado(s)</legend>
          <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">{members.filter(m => m.active || selected.includes(m.id)).map(m => <label key={m.id} className="flex items-center gap-2 rounded-lg border border-surface-200 p-2 text-sm">
            <input type="checkbox" checked={selected.includes(m.id)} disabled={!selected.includes(m.id) && duties.length >= 200} onChange={e => {
              const ids = e.target.checked ? [...selected, m.id] : selected.filter(id => id !== m.id);
              replace(rows, ids.length ? ids.map(id => rows.find(r => r.integrante_id === id) ?? { ...first, id: crypto.randomUUID(), integrante_id: id }) : [{ ...first, integrante_id: null }]);
            }} />{m.name}{!m.active ? ' · Inativo' : ''}
          </label>)}</div>
          {!members.some(m => m.active) && <p className="text-sm text-surface-500">Cadastre os integrantes em Obreiros e diáconos.</p>}
          {!selected.length && <p className="mt-2 text-sm text-amber-800">Pendente: selecione pelo menos um obreiro.</p>}
        </fieldset>
        {new Set(rows.map(r => r.observacoes)).size > 1 && <ul className="text-xs text-surface-500">{rows.map(r => <li key={r.id}>{members.find(m => m.id === r.integrante_id)?.name ?? 'A definir'}: {r.observacoes || 'Sem orientação'}</li>)}</ul>}
      </div>;
    })}
    {!duties.length && <p className="p-5 text-center text-sm text-surface-500">Adicione funções cadastradas ou personalize as funções deste evento.</p>}
  </div>;
}
