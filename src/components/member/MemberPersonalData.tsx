import { useEffect, useState, type FormEvent } from 'react';
import type { MemberPerson } from '@/types/member';
import { supabase } from '@/lib/supabase';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { IMPORTANT_FIELDS } from '@/utils/memberCompleteness';

const FIELDS = ['data_nascimento','sexo','cpf','rg','telefone','whatsapp','email','cep','endereco','numero','bairro','cidade','estado'] as const;
type PersonalFields = Pick<MemberPerson, typeof FIELDS[number] | 'dados_nao_aplicaveis'>;

/**
 * Formulário de dados pessoais. Sem `save`, o próprio membro atualiza o seu
 * cadastro; com `save`, o secretário do grupo atualiza um membro do grupo.
 */
export function MemberPersonalData({ person, refresh, save, title = 'Meus dados pessoais', description = 'Complete seus contatos e endereço. A secretaria recebe as informações no seu cadastro.', openLabel = 'Preencher meus dados', defaultOpen = false, embedded = false }: {
  person: PersonalFields; refresh: () => Promise<void>; save?: (dados: Record<string, unknown>) => Promise<void>;
  title?: string; description?: string; openLabel?: string; defaultOpen?: boolean; embedded?: boolean;
}) {
  const { showToast } = useToast();
  const [open, setOpen] = useState(defaultOpen), [busy, setBusy] = useState(false);
  const [values, setValues] = useState<Record<string,string>>({});
  const [flags, setFlags] = useState<string[]>([]);
  useEffect(() => { setValues(Object.fromEntries(FIELDS.map(key => [key, person[key] ?? '']))); setFlags(person.dados_nao_aplicaveis ?? []); }, [person]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const dados = { ...values, dados_nao_aplicaveis: flags.filter(key => key === 'contato' ? !values.telefone?.trim() && !values.whatsapp?.trim() : !values[key]?.trim()) };
      if (save) await save(dados);
      else { const { error } = await supabase.rpc('atualizar_dados_proprios_membro', { p_dados: dados }); if (error) throw error; }
      await refresh(); setOpen(defaultOpen); showToast(save ? 'Dados do membro atualizados.' : 'Seus dados foram atualizados.', 'success');
    } catch (error) { const failure = error as { code?: string; message?: string };
      showToast(failure.code === 'PGRST202' ? 'A atualização do Portal do Membro precisa ser aplicada no banco.' : failure.message?.startsWith('Confira') || failure.message?.startsWith('Sem permissão') ? failure.message : 'Não foi possível salvar. Confira os dados e tente novamente.', 'error'); }
    finally { setBusy(false); }
  };
  const Wrapper = embedded ? 'div' : Card;
  return <Wrapper className={embedded ? '' : 'mt-6 p-5 sm:p-6'}>{!embedded && <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold">{title}</h2><p className="mt-1 text-xs text-surface-500">{description}</p></div><Button variant="outline" disabled={busy} onClick={() => setOpen(!open)}>{open ? 'Fechar' : openLabel}</Button></div>}
    {open && <form className={embedded ? 'space-y-4' : 'mt-5 space-y-4'} onSubmit={submit}><div className="grid gap-4 sm:grid-cols-2">{FIELDS.map(key => {
      const label = IMPORTANT_FIELDS.find(([k]) => k === key)?.[1] ?? (key === 'telefone' ? 'Telefone' : 'WhatsApp');
      return key === 'sexo' ? <Select key={key} label="Sexo" value={values[key] ?? ''} disabled={busy} onChange={e => setValues(v => ({ ...v, [key]: e.target.value }))}><option value="">Não informado</option><option value="masculino">Masculino</option><option value="feminino">Feminino</option></Select> : <Input key={key} name={`meus-${key}`} label={label} type={key === 'data_nascimento' ? 'date' : key === 'email' ? 'email' : key === 'telefone' || key === 'whatsapp' ? 'tel' : 'text'} maxLength={key === 'endereco' ? 300 : key === 'email' ? 254 : key === 'estado' ? 2 : 100} value={values[key] ?? ''} disabled={busy} onChange={e => setValues(v => ({ ...v, [key]: e.target.value }))} />;
    })}</div><fieldset><legend className="mb-3 text-sm font-semibold">Não possuo / não se aplica</legend><div className="grid gap-2 sm:grid-cols-2">{IMPORTANT_FIELDS.filter(([key]) => key === 'contato' || FIELDS.some(k => k === key)).map(([key,label]) => {
      const empty = key === 'contato' ? !values.telefone?.trim() && !values.whatsapp?.trim() : !values[key]?.trim();
      return <label key={key} className="flex gap-2 text-sm"><input type="checkbox" checked={empty && flags.includes(key)} disabled={!empty || busy} onChange={e => setFlags(v => e.target.checked ? [...v,key] : v.filter(k => k !== key))} />{label}</label>;
    })}</div></fieldset><Button type="submit" loading={busy}>{save ? 'Salvar dados do membro' : 'Salvar meus dados'}</Button></form>}
  </Wrapper>;
}
