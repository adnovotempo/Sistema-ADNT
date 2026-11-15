import { useState, type FormEvent } from 'react';
import type { DiaconatoRole } from '@/types/diaconato';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

export function RoleCatalog({ roles, canEdit, busy, onSave }: {
  roles: DiaconatoRole[]; canEdit: boolean; busy: boolean;
  onSave: (id: string | null, name: string, description: string, active: boolean, order: number, done: () => void) => void;
}) {
  const [editing, setEditing] = useState<DiaconatoRole | null>(null);
  const [open, setOpen] = useState(false), [name, setName] = useState(''), [description, setDescription] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) onSave(editing?.id ?? null, name, description, editing?.ativo ?? true, editing?.ordem ?? roles.length, () => setOpen(false));
  };
  return <div className="space-y-4">
    <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div><h2 className="font-bold">Funções do diaconato</h2><p className="mt-1 text-sm text-surface-500">Cadastre as funções e uma breve orientação. Elas poderão ser usadas em todos os cultos e eventos.</p></div>
      {canEdit && <Button disabled={busy} onClick={() => { setEditing(null); setName(''); setDescription(''); setOpen(true); }}>Cadastrar função</Button>}
    </Card>
    {open && canEdit && <Card className="p-5"><form onSubmit={submit} className="space-y-4">
      <Input label="Nome da função" name="funcao-nome" value={name} onChange={e => setName(e.target.value)} maxLength={120} required disabled={busy} placeholder="Ex.: Recepção" />
      <Textarea label="O que fazer nesta função" name="funcao-descricao" value={description} onChange={e => setDescription(e.target.value)} maxLength={500} required disabled={busy} placeholder="Ex.: Receber as pessoas, orientar visitantes e ajudar a encontrar lugares." />
      <div className="flex gap-2"><Button type="submit" disabled={busy || !name.trim() || !description.trim()}>Salvar função</Button><Button variant="outline" disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button></div>
    </form></Card>}
    <div className="grid gap-4 md:grid-cols-2">{roles.map(role => <Card key={role.id} className="p-5">
      <h3 className="font-bold">{role.nome} {!role.ativo && <span className="text-xs text-surface-500">· Inativa</span>}</h3>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-surface-600">{role.descricao}</p>
      {canEdit && <div className="mt-4 flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => { setEditing(role); setName(role.nome); setDescription(role.descricao); setOpen(true); }}>Editar</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => onSave(role.id, role.nome, role.descricao, !role.ativo, role.ordem, () => {})}>{role.ativo ? 'Desativar' : 'Reativar'}</Button></div>}
    </Card>)}</div>
    {!roles.length && <Card className="p-6 text-sm text-surface-500">Nenhuma função cadastrada.</Card>}
    <p className="text-xs text-surface-500">Alterações no cadastro valem para novas inclusões na escala. Escalas já salvas preservam o nome e as orientações anteriores.</p>
  </div>;
}
