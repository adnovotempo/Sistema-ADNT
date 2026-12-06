import { useMemo, useState, type ReactNode } from 'react';
import { CheckCheck, Search, Sparkles, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import type { DepartmentRecommendation } from '@/services/departamentos';

interface PeoplePickerProps {
  /** Pessoas do cadastro que ainda não estão no grupo. */
  people: Array<{ id: string; nome_completo: string }>;
  /** Quem combina com os critérios do departamento (idade, sexo, estado civil). */
  recommendations?: DepartmentRecommendation[];
  /** Resumo dos critérios, por exemplo "12 a 30 anos · Mulheres". */
  criteria?: string;
  hint?: string;
  /** Explica de onde vêm as recomendações. */
  recommendationNote?: string;
  /** Texto do botão, por exemplo "no grupo" ou "na classe". */
  target?: string;
  /** Conteúdo extra antes da lista (campos aplicados a todos os marcados). */
  children?: ReactNode;
  onAdd: (personIds: string[]) => Promise<void>;
}

/** Inclui várias pessoas de uma vez, com as recomendações em destaque. */
export function PeoplePicker({ people, recommendations = [], criteria, hint, recommendationNote = 'Pelo sexo, idade e estado civil do cadastro, de acordo com o perfil deste departamento.', target = 'no grupo', children, onAdd }: PeoplePickerProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const available = useMemo(() => new Set(people.map((person) => person.id)), [people]);
  const recommended = useMemo(() => recommendations.filter((item) => available.has(item.pessoa_id)), [recommendations, available]);
  const recommendedIds = useMemo(() => new Map(recommended.map((item) => [item.pessoa_id, item])), [recommended]);
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const list = useMemo(() => people
    .filter((person) => !term || person.nome_completo.toLocaleLowerCase('pt-BR').includes(term))
    // Recomendados primeiro, depois em ordem alfabética.
    .sort((a, b) => Number(recommendedIds.has(b.id)) - Number(recommendedIds.has(a.id)) || a.nome_completo.localeCompare(b.nome_completo, 'pt-BR')),
  [people, term, recommendedIds]);

  const toggle = (id: string) => setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const selectRecommended = () => setSelected((current) => new Set([...current, ...recommended.map((item) => item.pessoa_id)]));
  const submit = async () => {
    if (!selected.size || saving) return;
    setSaving(true);
    try { await onAdd([...selected]); setSelected(new Set()); setSearch(''); }
    catch { /* quem chamou já avisou; mantém a seleção para tentar de novo */ }
    finally { setSaving(false); }
  };

  return <Card className="mt-6 p-5 sm:p-6">
    <div className="flex flex-col gap-1">
      <h3 className="font-bold text-surface-950">Incluir pessoas</h3>
      <p className="text-xs leading-5 text-surface-500">Marque uma ou várias pessoas já cadastradas na igreja e inclua todas de uma vez.{hint ? ` ${hint}` : ''}</p>
    </div>

    {recommended.length > 0 && <div className="mt-4 rounded-2xl border border-primary-200 bg-primary-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-primary-900"><Sparkles size={16} />{recommended.length} recomendação(ões){criteria ? ` · ${criteria}` : ''}</p>
        <Button size="sm" variant="outline" onClick={selectRecommended}><CheckCheck size={15} />Marcar recomendados</Button>
      </div>
      <p className="mt-1 text-xs text-primary-900/75">{recommendationNote}</p>
    </div>}

    {children}
    <div className="mt-4"><Input label="Buscar no cadastro" name="buscar_pessoa_grupo" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Digite um nome" icon={<Search size={16} />} /></div>
    <ul className="mt-3 max-h-80 divide-y divide-surface-100 overflow-y-auto rounded-xl border border-surface-200" aria-label="Pessoas do cadastro">
      {!list.length && <li className="p-4 text-sm text-surface-500">{people.length ? 'Ninguém encontrado com esse nome.' : `Todas as pessoas ativas do cadastro já estão ${target === 'no grupo' ? 'neste grupo' : target.replace(/^n/, 'nest')}.`}</li>}
      {list.map((person) => {
        const recommendation = recommendedIds.get(person.id);
        return <li key={person.id}><label className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-surface-50 ${selected.has(person.id) ? 'bg-primary-50/50' : ''}`}>
          <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary-600" checked={selected.has(person.id)} onChange={() => toggle(person.id)} />
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-surface-900">{person.nome_completo}</span>
            {recommendation && <span className="block text-xs text-surface-500">{recommendation.idade !== null ? `${recommendation.idade} anos` : ''}{recommendation.departamento_atual ? `${recommendation.idade !== null ? ' · ' : ''}hoje em ${recommendation.departamento_atual}` : ''}</span>}</span>
          {recommendation && <span className="shrink-0 rounded-full bg-primary-100 px-2.5 py-0.5 text-[11px] font-bold text-primary-800">Recomendado</span>}
        </label></li>;
      })}
    </ul>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-surface-600">{selected.size ? `${selected.size} pessoa(s) marcada(s)` : 'Nenhuma pessoa marcada'}</p>
      <Button onClick={() => void submit()} loading={saving} disabled={!selected.size}><UserPlus size={17} />Incluir {selected.size || ''} {target}</Button>
    </div>
  </Card>;
}
