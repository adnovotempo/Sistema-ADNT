import { absoluteAppUrl, assetUrl } from '@/lib/appPaths';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { listVisitors, markVisitorContact } from '@/services/memberIntake';
import { phoneToE164Digits } from '@/utils/masks';

export function VisitorsPage() {
  const { congregacoes, congregacaoAtualId, setCongregacaoAtual } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [params] = useSearchParams();
  const [items, setItems] = useState<Awaited<ReturnType<typeof listVisitors>>>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(false), [busy, setBusy] = useState(''), [filter, setFilter] = useState('pending');
  const load = useCallback(async () => { setLoading(true); setError(false); try { setItems(await listVisitors(congregacaoAtualId ?? undefined)); } catch { setItems([]); setError(true); } finally { setLoading(false); } }, [congregacaoAtualId]);
  useEffect(() => { void load(); }, [load]);
  const link = congregacaoAtualId ? absoluteAppUrl(`/cadastro/visitantes/${congregacaoAtualId}`) : '';
  const selected = params.get('visitante');
  const visible = items.filter(v => (!selected || v.id === selected) && (filter === 'all' || (filter === 'contacted' ? !!v.contato_em : !v.contato_em)));
  return <div className="container-page space-y-6 py-8"><SectionHeading eyebrow="Secretaria" title="Visitantes" description="Acolha quem nos visitou, acompanhe os contatos e convide para os próximos cultos." />
    <Card className="space-y-4 p-5"><div className="grid gap-4 sm:grid-cols-2"><Select label="Congregação" value={congregacaoAtualId ?? ''} onChange={e => setCongregacaoAtual(e.target.value)}><option value="">Selecione</option>{congregacoes.map(c => <option key={c.id} value={c.id}>{c.nome_curto || c.nome}</option>)}</Select><Select label="Acompanhamento" value={filter} onChange={e => setFilter(e.target.value)}><option value="pending">Contato pendente</option><option value="contacted">Contato realizado</option><option value="all">Todos</option></Select></div>
      {link && <div><label className="block text-sm font-bold" htmlFor="link-visitante">Link do formulário</label><input id="link-visitante" className="mt-2 h-11 w-full rounded-xl border border-surface-300 bg-surface-50 px-3.5 font-mono text-xs text-surface-800 outline-none transition duration-200 hover:border-surface-400 focus:border-primary-500 focus:bg-white focus:ring-4 focus:ring-primary-100" readOnly value={link} onFocus={e => e.target.select()} /><Button className="mt-3" variant="outline" onClick={() => { void navigator.clipboard.writeText(link).then(() => showToast('Link copiado.', 'success')).catch(() => showToast('Selecione e copie o link acima.', 'info')); }}>Copiar link de visitantes</Button></div>}
      <p className="text-xs text-surface-500">Após 12 horas da visita, o sistema lembra a secretaria geral e a secretaria da congregação. Com a idade informada, também encaminha aos secretários dos departamentos e grupos vinculados à faixa etária cadastrada.</p>
    </Card>
    {selected && <Button variant="outline" onClick={() => { window.location.assign(assetUrl('/dashboard/visitantes')); }}>Ver todos os visitantes</Button>}
    {loading ? <p role="status">Carregando visitantes...</p> : error ? <Card className="p-5"><p role="alert">Não foi possível carregar visitantes. Confira as atualizações do banco e as permissões de acesso.</p><Button className="mt-3" onClick={() => void load()}>Tentar novamente</Button></Card> : !visible.length ? <Card className="p-8 text-center text-surface-500">Nenhum visitante neste filtro.</Card> : <div className="grid gap-4 lg:grid-cols-2">{visible.map(v => {
      const due = v.visita_em ? new Date(v.visita_em).getTime() + 12 * 3600000 : null;
      const message = `Olá, ${v.nome}! A paz do Senhor! Foi uma alegria receber sua visita na AD Novo Tempo. Esperamos você no próximo culto! Como você está? Deus abençoe você e sua família.`;
      return <Card key={v.id} className="space-y-3 p-5"><h2 className="font-extrabold">{v.nome}</h2><p className="text-sm">{v.telefone} {v.idade != null ? `· ${v.idade} anos` : ''}</p><p className="whitespace-pre-wrap text-sm text-surface-600">{v.endereco}</p><p className="text-xs text-surface-500">Visita: {v.visita_em ? new Date(v.visita_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Data não informada no cadastro antigo'}</p><p className={`text-xs font-semibold ${v.contato_em ? 'text-green-800' : 'text-amber-800'}`}>{v.contato_em ? `Contato realizado em ${new Date(v.contato_em).toLocaleString('pt-BR')}` : due ? `Lembrete: ${new Date(due).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : 'Contato pendente'}</p><div className="flex flex-wrap gap-2"><a className="inline-flex items-center rounded-lg border border-green-300 px-3 py-2 text-sm font-bold text-green-800" href={`https://wa.me/${phoneToE164Digits(v.telefone)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Enviar acolhimento no WhatsApp</a>{!v.contato_em && hasPermission('visitantes.gerenciar') && <Button variant="outline" loading={busy === v.id} disabled={!!busy} onClick={() => { setBusy(v.id); void markVisitorContact(v.id).then(() => load()).catch(() => showToast('Não foi possível registrar o contato.', 'error')).finally(() => setBusy('')); }}>Marcar contato realizado</Button>}</div></Card>;
    })}</div>}
  </div>;
}
