import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { registerVisit } from '@/services/memberIntake';
import { churchDate } from '@/utils/diaconato';
import { ConsentCheckbox } from '@/components/legal/ConsentCheckbox';
import { LEGAL_ENTITY } from '@/config/legal';

export function PublicVisitorRegistrationPage() {
  const { congregacao } = useParams();
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const validLink = !!congregacao && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(congregacao);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validLink || saving) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('nome')).trim();
    const phone = String(data.get('telefone')).replace(/\D/g, '');
    const address = String(data.get('endereco')).trim();
    if (name.length < 2 || !/^\d{10,13}$/.test(phone) || address.length < 5) {
      setError('Confira o nome, o telefone com DDD e o endereço.');
      return;
    }
    if (!consent) {
      setConsentError(true);
      setError('Para enviar, confirme a autorização de uso dos dados.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const visit = String(data.get('visita'));
      const age = String(data.get('idade'));
      await registerVisit(congregacao, name, phone, address, new Date(`${visit}:00-03:00`).toISOString(), age === '' ? null : Number(age));
      setSent(true);
    } catch {
      setError('Não foi possível enviar o cadastro. Confira o link com a secretaria.');
    } finally {
      setSaving(false);
    }
  }

  return <main className="container-page py-12">
    <Card className="mx-auto max-w-xl p-6 sm:p-8">
      <h1 className="text-2xl font-extrabold">Cadastro de visitante</h1>
      <p className="mt-2 text-sm text-surface-600">Seja bem-vindo à AD Novo Tempo. Seus dados serão encaminhados à secretaria da congregação.</p>
      {!validLink ? <p role="alert" className="mt-5">Link inválido. Solicite um novo link à secretaria.</p>
        : sent ? <p role="status" className="mt-5 font-semibold text-success-700">Cadastro recebido. Obrigado pela visita!</p>
        : <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
          <Input label="Nome" name="nome" autoComplete="name" required minLength={2} maxLength={160} />
          <Input label="WhatsApp (da pessoa ou responsável)" name="telefone" type="tel" autoComplete="tel" required maxLength={24} />
          <Textarea label="Endereço" name="endereco" autoComplete="street-address" required minLength={5} maxLength={300} />
          <Input label="Data e horário do culto em que nos visitou" name="visita" type="datetime-local" required defaultValue={`${churchDate(new Date().toISOString())}T${new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}`} />
          <Input label="Idade (opcional, para encaminhar ao grupo da sua faixa etária)" name="idade" type="number" min={0} max={120} />
          <ConsentCheckbox checked={consent} error={consentError} onChange={(value) => { setConsent(value); setConsentError(false); }}>Autorizo a {LEGAL_ENTITY.shortName} a usar estes dados para entrar em contato, acolher e encaminhar a visita à congregação e ao grupo da faixa etária. Se o cadastro for de criança ou adolescente, declaro ser o responsável legal.</ConsentCheckbox>
          {error && <p role="alert" className="text-sm text-error-700">{error}</p>}
          <Button type="submit" loading={saving}>Enviar cadastro</Button>
        </form>}
    </Card>
  </main>;
}
