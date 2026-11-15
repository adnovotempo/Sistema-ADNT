import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Textarea';
import { sendPrayerRequest } from '@/services/memberIntake';

export function MemberPrayerRequest() {
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ success: boolean; text: string } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (message.trim().length < 5) {
      setResult({ success: false, text: 'Escreva um pedido com pelo menos cinco caracteres.' });
      return;
    }
    setResult(null);
    setSaving(true);
    try {
      await sendPrayerRequest(message);
      setMessage('');
      setResult({ success: true, text: 'Seu pedido de oração foi recebido.' });
    } catch {
      setResult({ success: false, text: 'Não foi possível enviar seu pedido. Tente novamente.' });
    } finally {
      setSaving(false);
    }
  }

  return <Card className="mt-6 p-5 sm:p-6">
    <h2 className="text-xl font-extrabold">Pedido de oração</h2>
    <p className="mt-2 text-sm text-surface-600">Seu pedido será encaminhado à secretaria responsável pela sua congregação.</p>
    <form className="mt-4 space-y-4" onSubmit={(event) => void submit(event)}>
      <Textarea label="Seu pedido" value={message} onChange={(event) => setMessage(event.target.value)} required minLength={5} maxLength={2000} />
      {result && <p role={result.success ? 'status' : 'alert'} className={result.success ? 'text-success-700' : 'text-error-700'}>{result.text}</p>}
      <Button type="submit" loading={saving}>Enviar pedido</Button>
    </form>
  </Card>;
}
