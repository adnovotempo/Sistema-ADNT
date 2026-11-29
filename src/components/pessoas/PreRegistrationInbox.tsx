import { absoluteAppUrl } from '@/lib/appPaths';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/hooks/useToast';
import { listPrayerRequests, listVisitors } from '@/services/memberIntake';

type Inbox = 'visitantes' | 'oracao';
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function PreRegistrationInbox({ kind, congregation }: { kind: Inbox; congregation?: string }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<Awaited<ReturnType<typeof listVisitors | typeof listPrayerRequests>>>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    const load = kind === 'visitantes' ? listVisitors : listPrayerRequests;
    void load(congregation).then((rows) => {
      if (!active) return;
      setItems(rows);
      setStatus('ready');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [kind, congregation]);

  const link = congregation ? absoluteAppUrl(`/cadastro/visitantes/${congregation}`) : '';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link de visitantes copiado.', 'success');
    } catch {
      showToast('Copie o endereço exibido no campo do link.', 'error');
    }
  }

  return <section className="mt-6 space-y-4">
    <h2 className="text-xl font-extrabold">{kind === 'visitantes' ? 'Visitantes' : 'Pedidos de oração'}</h2>
    {kind === 'visitantes' && (link ? <Card className="space-y-3 p-4">
      <label className="block text-sm font-semibold">Link do formulário de visitantes
        <input className="mt-2 h-11 w-full rounded-xl border border-surface-300 bg-surface-50 px-3.5 font-mono text-xs font-normal text-surface-800 outline-none transition duration-200 hover:border-surface-400 focus:border-primary-500 focus:bg-white focus:ring-4 focus:ring-primary-100" value={link} readOnly onFocus={(event) => event.target.select()} />
      </label>
      <Button variant="outline" onClick={() => void copyLink()}>Copiar link</Button>
    </Card> : <p>Selecione uma congregação para obter o link de visitantes.</p>)}
    {status === 'loading' ? <p role="status">Carregando registros…</p>
      : status === 'error' ? <p role="alert">Não foi possível carregar os registros.</p>
      : items.length === 0 ? <p>Nenhum registro recebido.</p>
      : items.map((item) => <Card key={item.id} className="p-4">
        <p className="mb-2 text-xs text-surface-500">{date.format(new Date(item.created_at))}</p>
        {'pedido' in item ? <p className="whitespace-pre-wrap break-words">{item.pedido}</p>
          : <><p className="font-bold">{item.nome}</p><p>{item.telefone}</p><p className="whitespace-pre-wrap break-words">{item.endereco}</p></>}
      </Card>)}
  </section>;
}
