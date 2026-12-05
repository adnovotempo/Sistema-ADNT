import { useState } from 'react';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { sendClassMessage } from '@/services/leadership';

/** Recado do professor ou da secretaria para os alunos da classe (sino e push). */
export function ClassMessageCard({ classId }: { classId: string }) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    if (!title.trim() || !message.trim()) { showToast('Informe o título e o recado.', 'error'); return; }
    setSending(true);
    try {
      const total = await sendClassMessage(classId, title, message);
      setTitle(''); setMessage('');
      showToast(total ? `Recado enviado para ${total} aluno(s).` : 'Nenhum aluno da classe tem o Portal do Membro ativo.', total ? 'success' : 'info');
    } catch (cause) {
      showToast((cause as { code?: string }).code === 'PGRST202' ? 'Aplique a atualização do banco para enviar recados.' : 'Não foi possível enviar o recado.', 'error');
    } finally { setSending(false); }
  };
  return <Card className="mt-8 p-5 sm:p-6">
    <h2 className="text-lg font-bold text-surface-950">Recado para a classe</h2>
    <p className="mt-1 max-w-prose text-sm text-surface-600">Chega como notificação no Portal dos alunos matriculados.</p>
    <div className="mt-4 grid gap-4">
      <Input id={`recado-titulo-${classId}`} label="Título" maxLength={120} placeholder="Ex.: Lição de domingo" value={title} onChange={(event) => setTitle(event.target.value)} />
      <Textarea id={`recado-texto-${classId}`} label="Recado" rows={4} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
      <div><Button loading={sending} onClick={() => void send()}><Send size={16} />Enviar recado</Button></div>
    </div>
  </Card>;
}
