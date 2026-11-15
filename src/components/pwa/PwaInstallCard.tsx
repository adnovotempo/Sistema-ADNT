import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, Download, Share, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/hooks/useAuth';
import { enablePushNotifications, preparePushNotifications, testPushNotifications, supportsPushNotifications, type PushSetup } from '@/services/pwa';

interface InstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>; }

export function PwaInstallCard({ compact = false }: { compact?: boolean }) {
  const { showToast } = useToast();
  const { session } = useAuth();
  const userId = session?.user.id;
  const [setup, setSetup] = useState<PushSetup | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [preparationError, setPreparationError] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [testing, setTesting] = useState(false);
  const preparationRequest = useRef(0);
  const prepare = useCallback(async () => {
    const request = ++preparationRequest.current;
    setPreparing(true); setPreparationError(''); setSetup(null);
    try { const result = await preparePushNotifications(); if (request === preparationRequest.current) setSetup(result); }
    catch (cause) { if (request === preparationRequest.current) setPreparationError(cause instanceof Error ? cause.message : 'Não foi possível preparar as notificações.'); }
    finally { if (request === preparationRequest.current) setPreparing(false); }
  }, []);
  useEffect(() => { setEnabled(false); void prepare(); return () => { preparationRequest.current += 1; }; }, [prepare, userId]);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [enabling, setEnabling] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  const isIos = useMemo(() => /iphone|ipad|ipod/i.test(navigator.userAgent), []);

  useEffect(() => {
    const handler = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPromptEvent); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') showToast('Aplicativo adicionado ao aparelho.', 'success');
    setPrompt(null);
  };
  const enable = async () => {
    setEnabling(true);
    try {
      if (!setup || setup.userId !== userId) throw new Error('Atualize a página e tente novamente.');
      await enablePushNotifications(setup); setEnabled(true); showToast('Notificações ativadas neste aparelho.', 'success');
    }
    catch (cause) { showToast(cause instanceof Error ? cause.message : 'Não foi possível ativar as notificações.', 'error'); }
    finally { setEnabling(false); await prepare(); }
  };

  const test = async () => {
    setTesting(true);
    try { await testPushNotifications(); showToast('Teste enviado aos aparelhos ativados da sua conta.', 'success'); }
    catch (cause) { showToast(cause instanceof Error ? cause.message : 'Não foi possível enviar o teste.', 'error'); }
    finally { setTesting(false); }
  };

  return <Card className={`${compact ? 'p-5' : 'p-5 sm:p-6'} border-primary-200 bg-gradient-to-br from-primary-50 to-white`}><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Smartphone size={21} /></span><div><h2 className="font-display text-lg font-extrabold text-surface-950">Aplicativo AD Novo Tempo</h2><p className="mt-1 text-sm leading-6 text-surface-600">Instale este sistema na tela inicial para abrir em modo aplicativo no Android ou iPhone.</p></div></div>{standalone ? <p className="mt-5 rounded-xl bg-success-50 p-3 text-sm font-bold text-success-800">Este aparelho já está usando o modo aplicativo.</p> : isIos && !prompt ? <div className="mt-5 flex gap-3 rounded-xl bg-white p-4 text-sm leading-6 text-surface-700"><Share size={18} className="mt-0.5 shrink-0 text-primary-600" /><p>No Safari, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.</p></div> : prompt ? <Button className="mt-5" onClick={() => void install()}><Download size={17} />Adicionar à tela inicial</Button> : <p className="mt-5 text-xs leading-5 text-surface-500">Abra este endereço em um navegador compatível para exibir a opção de instalação.</p>}<div className="mt-5 border-t border-primary-100 pt-5"><Button variant="outline" onClick={() => void enable()} loading={enabling || preparing} disabled={!setup || !supportsPushNotifications()}><BellRing size={17} />{enabled ? 'Notificações ativadas · ativar novamente' : 'Ativar notificações neste aparelho'}</Button>{preparationError && <div className="mt-3"><p role="alert" className="text-xs leading-5 text-error-700">{preparationError}</p>{supportsPushNotifications() && <Button variant="outline" size="sm" className="mt-2" onClick={() => void prepare()}>Tentar preparar novamente</Button>}</div>}{enabled && <Button variant="outline" className="mt-3" onClick={() => void test()} loading={testing}>Enviar notificação de teste</Button>}<p className="mt-2 text-xs leading-5 text-surface-500">A permissão só é solicitada após o toque. No iPhone, notificações web exigem o aplicativo instalado na Tela de Início.</p></div></Card>;
}
