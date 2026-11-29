import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, ClipboardCheck, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { sendPublicPreRegistration } from '@/services/membership';
import { ADMINISTRATIVE_OFFICES, ECCLESIASTICAL_OFFICES, GIFTS_AND_SKILLS, MUSICAL_INSTRUMENTS } from '@/types/membership';
import { PESSOA_ESTADO_CIVIL_LABELS } from '@/types/pessoa';
import { formatCep, formatCpf, formatPhoneBr, formatRg, isValidEmail } from '@/utils/masks';
import { formatCongregationLabel } from '@/utils/format';
import { parseBrazilianDate } from '@/utils/date';
import { ConsentCheckbox } from '@/components/legal/ConsentCheckbox';
import { LEGAL_ENTITY } from '@/config/legal';

const emptyForm = {
  congregacao_id: '', nome_completo: '', nome_preferencial: '', data_nascimento: '', sexo: '',
  estado_civil: '', conjuge_convertido: '',
  cpf: '', rg: '', telefone: '', whatsapp: '', email: '', cep: '', endereco: '', numero: '',
  complemento: '', bairro: '', cidade: '', estado: '', batizado_aguas: false, data_batismo: '',
  dons_musicais: [] as string[], instrumento_musical: '', cargos_eclesiasticos: [] as string[], cargos_administrativos: [] as string[],
  observacoes: '',
};

export function PublicRegistrationPage() {
  const { congregacoes } = useCongregation();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [birthDateError, setBirthDateError] = useState('');
  const [protocol, setProtocol] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const setField = (field: keyof typeof form, value: string | boolean | string[]) => setForm((current) => ({ ...current, [field]: value }));

  useEffect(() => {
    const previousTitle = document.title;
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousContent = existing?.content;
    const robots = existing ?? document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow, noarchive';
    if (!existing) document.head.appendChild(robots);
    document.title = 'Pré-cadastro de membro | AD Novo Tempo';

    return () => {
      document.title = previousTitle;
      if (existing && previousContent !== undefined) existing.content = previousContent;
      else robots.remove();
    };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.congregacao_id || form.nome_completo.trim().length < 3) { setError('Selecione a congregação e informe seu nome completo.'); return; }
    if (form.email && !isValidEmail(form.email)) { setError('Informe um e-mail válido.'); return; }
    const birthDate = parseBrazilianDate(form.data_nascimento);
    if (birthDate.error) { setBirthDateError(birthDate.error); setError('Corrija a data de nascimento antes de continuar.'); return; }
    const baptismDate = parseBrazilianDate(form.data_batismo);
    if (form.data_batismo && baptismDate.error) { setError(baptismDate.error.replace('nascimento', 'batismo')); return; }
    if (form.estado_civil === 'casado' && !form.conjuge_convertido) { setError('Informe se o cônjuge é convertido.'); return; }
    if (form.dons_musicais[0] === 'Instrumento Musical' && !form.instrumento_musical) { setError('Selecione o instrumento musical.'); return; }
    if (!consent) { setConsentError(true); setError('Para enviar, confirme a autorização de uso dos dados.'); return; }
    setSaving(true); setError('');
    try {
      const id = await sendPublicPreRegistration({ ...form, data_nascimento: birthDate.iso ?? '', data_batismo: baptismDate.iso ?? '' });
      setProtocol(id);
      setForm(emptyForm);
      setConsent(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível enviar o cadastro. Tente novamente.');
    } finally { setSaving(false); }
  };

  if (protocol) return <div className="container-page py-16 sm:py-24"><Card className="mx-auto max-w-2xl p-8 text-center sm:p-12"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success-100 text-success-700"><CheckCircle2 size={32} /></div><h1 className="mt-6 font-display text-3xl font-extrabold text-surface-950">Cadastro enviado!</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-surface-600">Seus dados ficaram pendentes e serão analisados pela secretaria da igreja. O cadastro só se tornará ativo depois dessa aprovação.</p><p className="mt-5 rounded-xl bg-surface-50 p-3 text-xs text-surface-500">Protocolo: <strong className="text-surface-800">{protocol}</strong></p><Button className="mt-6" variant="outline" onClick={() => setProtocol('')}>Enviar outro cadastro</Button></Card></div>;

  return <div className="container-page py-14 sm:py-20">
    <SectionHeading eyebrow="Formulário por convite" title="Pré-cadastro de membro" description="Preencha seus dados com tranquilidade. A secretaria da AD Novo Tempo analisará o cadastro antes da liberação no sistema." />
    <div className="mt-7 flex gap-3 rounded-xl border border-primary-100 bg-primary-50 p-4 text-sm leading-6 text-primary-900"><ClipboardCheck size={20} className="mt-0.5 shrink-0" /><p>Este formulário não cria acesso administrativo e não ativa automaticamente o cadastro. Somente a secretaria autorizada pode aprová-lo.</p></div>
    <form className="mt-7 space-y-6" onSubmit={(event) => void submit(event)} noValidate>
      <FormCard title="Identificação"><div className="grid gap-4 md:grid-cols-2"><Select label="Congregação *" value={form.congregacao_id} onChange={(event) => setField('congregacao_id', event.target.value)}><option value="">Selecione</option>{congregacoes.filter((item) => item.ativo).map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Input label="Nome completo *" value={form.nome_completo} onChange={(event) => setField('nome_completo', event.target.value)} /><Input label="Nome preferencial" value={form.nome_preferencial} onChange={(event) => setField('nome_preferencial', event.target.value)} /><BrazilianDateInput value={form.data_nascimento} error={birthDateError} onChange={(value) => { setField('data_nascimento', value); setBirthDateError(''); }} /><Select label="Sexo" value={form.sexo} onChange={(event) => setField('sexo', event.target.value)}><option value="">Não informado</option><option value="masculino">Masculino</option><option value="feminino">Feminino</option></Select><Select label="Estado civil" value={form.estado_civil} onChange={(event) => { const value = event.target.value; setForm((current) => ({ ...current, estado_civil: value, conjuge_convertido: value === 'casado' ? current.conjuge_convertido : '' })); }}><option value="">Não informado</option>{Object.entries(PESSOA_ESTADO_CIVIL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>{form.estado_civil === 'casado' && <Select label="O cônjuge é convertido? *" value={form.conjuge_convertido} onChange={(event) => setField('conjuge_convertido', event.target.value)}><option value="">Selecione</option><option value="sim">Sim</option><option value="nao">Não</option></Select>}<Input label="CPF" value={form.cpf} onChange={(event) => setField('cpf', formatCpf(event.target.value))} placeholder="000.000.000-00" /><Input label="RG" value={form.rg} onChange={(event) => setField('rg', formatRg(event.target.value))} placeholder="00.000.000-0" /></div></FormCard>
      <FormCard title="Contato"><div className="grid gap-4 md:grid-cols-3"><Input label="Telefone" value={form.telefone} onChange={(event) => setField('telefone', formatPhoneBr(event.target.value))} placeholder="+55 (19) 99999-9999" /><Input label="WhatsApp" value={form.whatsapp} onChange={(event) => setField('whatsapp', formatPhoneBr(event.target.value))} placeholder="+55 (19) 99999-9999" /><Input label="E-mail" type="email" value={form.email} onChange={(event) => setField('email', event.target.value)} placeholder="nome@exemplo.com" /></div></FormCard>
      <FormCard title="Endereço"><div className="grid gap-4 md:grid-cols-6"><Input label="CEP" value={form.cep} onChange={(event) => setField('cep', formatCep(event.target.value))} placeholder="00000-000" containerClassName="md:col-span-2" /><Input label="Endereço" value={form.endereco} onChange={(event) => setField('endereco', event.target.value)} containerClassName="md:col-span-4" /><Input label="Número" value={form.numero} onChange={(event) => setField('numero', event.target.value)} /><Input label="Complemento" value={form.complemento} onChange={(event) => setField('complemento', event.target.value)} containerClassName="md:col-span-2" /><Input label="Bairro" value={form.bairro} onChange={(event) => setField('bairro', event.target.value)} containerClassName="md:col-span-3" /><Input label="Cidade" value={form.cidade} onChange={(event) => setField('cidade', event.target.value)} containerClassName="md:col-span-4" /><Input label="UF" value={form.estado} maxLength={2} onChange={(event) => setField('estado', event.target.value.toUpperCase())} containerClassName="md:col-span-2" /></div></FormCard>
      <FormCard title="Vida na igreja"><label className="mb-6 flex items-center gap-3 rounded-xl border border-surface-200 bg-surface-50 p-4"><input type="checkbox" checked={form.batizado_aguas} onChange={(event) => setForm((current) => ({ ...current, batizado_aguas: event.target.checked, data_batismo: event.target.checked ? current.data_batismo : '' }))} className="h-4 w-4 accent-primary-600" /><span className="text-sm font-bold text-surface-900">Sou batizado(a) nas águas</span></label>{form.batizado_aguas && <BrazilianDateInput name="pre_data_batismo" label="Data de batismo" value={form.data_batismo} onChange={(value) => setField('data_batismo', value)} containerClassName="mb-6 max-w-sm" autoComplete="off" />}<div className="grid gap-4 md:grid-cols-2"><Select label="Dom ou habilidade principal" value={form.dons_musicais[0] ?? ''} onChange={(event) => setForm((current) => ({ ...current, dons_musicais: event.target.value ? [event.target.value] : [], instrumento_musical: event.target.value === 'Instrumento Musical' ? current.instrumento_musical : '' }))}><option value="">Não informado</option>{GIFTS_AND_SKILLS.map((skill) => <option key={skill}>{skill}</option>)}</Select>{form.dons_musicais[0] === 'Instrumento Musical' && <Select label="Instrumento musical *" value={form.instrumento_musical} onChange={(event) => setField('instrumento_musical', event.target.value)}><option value="">Selecione</option>{MUSICAL_INSTRUMENTS.map((instrument) => <option key={instrument}>{instrument}</option>)}</Select>}<Select label="Cargo eclesiástico" value={form.cargos_eclesiasticos[0] ?? ''} onChange={(event) => setField('cargos_eclesiasticos', event.target.value ? [event.target.value] : [])}><option value="">Nenhum cargo eclesiástico</option>{ECCLESIASTICAL_OFFICES.map((office) => <option key={office}>{office}</option>)}</Select></div><div className="mt-6"><MultiChoice title="Cargos administrativos" options={ADMINISTRATIVE_OFFICES} selected={form.cargos_administrativos} onChange={(items) => setField('cargos_administrativos', items)} /></div></FormCard>
      <FormCard title="Observações"><Textarea label="Conte algo que a secretaria deva saber" value={form.observacoes} onChange={(event) => setField('observacoes', event.target.value)} /></FormCard>
      <ConsentCheckbox checked={consent} error={consentError} onChange={(value) => { setConsent(value); setConsentError(false); }}>Autorizo a {LEGAL_ENTITY.shortName} a tratar os dados deste formulário, <strong className="text-surface-900">inclusive informações sobre minha vida religiosa</strong> (batismo, cargos e dons), para análise do cadastro e manutenção do rol de membros, conforme a Política de Privacidade. Declaro que as informações são verdadeiras.</ConsentCheckbox>
      {error && <p className="rounded-xl border border-error-200 bg-error-50 p-4 text-sm font-semibold text-error-800">{error}</p>}
      <div className="flex justify-end"><Button type="submit" size="lg" loading={saving}><Send size={18} />Enviar para análise</Button></div>
    </form>
  </div>;
}

function FormCard({ title, children }: { title: string; children: ReactNode }) { return <Card className="p-5 sm:p-6"><h2 className="mb-5 text-lg font-extrabold text-surface-950">{title}</h2>{children}</Card>; }
function MultiChoice({ title, options, selected, onChange }: { title: string; options: readonly string[]; selected: string[]; onChange: (items: string[]) => void }) { return <fieldset><legend className="mb-3 text-sm font-bold text-surface-800">{title}</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{options.map((option) => <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm font-semibold ${selected.includes(option) ? 'border-primary-300 bg-primary-50 text-primary-900' : 'border-surface-200 text-surface-700 hover:bg-surface-50'}`}><input type="checkbox" checked={selected.includes(option)} onChange={() => onChange(selected.includes(option) ? selected.filter((item) => item !== option) : [...selected, option])} className="h-4 w-4 accent-primary-600" />{option}</label>)}</div></fieldset>; }
