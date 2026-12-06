import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CheckCircle2, Download, Share, Smartphone, SquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/hooks/useAuth';
import { isStandaloneDisplay } from '@/lib/appPaths';
import { clearInstallPrompt, getInstallPrompt, subscribeInstallPrompt, type InstallPromptEvent } from '@/lib/memberApp';
import { enablePushNotifications, preparePushNotifications, testPushNotifications, supportsPushNotifications, type PushSetup } from '@/services/pwa';

interface PwaInstallCardProps {
  compact?: boolean;
  /** Mostra a instalação na tela de início do aplicativo indicado. */
  allowInstall?: boolean;
  app?: 'member' | 'admin';
}

const APP_TEXT = {
  member: { title: 'Aplicativo do Portal do Membro', description: 'Coloque o Portal do Membro na tela de início para abrir como aplicativo, já na sua área.' },
  admin: { title: 'Aplicativo da área administrativa', description: 'Coloque a área administrativa na tela de início como um aplicativo separado do Portal do Membro. Só aparece para quem tem acesso administrativo.' },
} as const;

export function PwaInstallCard({ compact = false, allowInstall = false, app = 'member' }: PwaInstallCardProps) {
  const text = APP_TEXT[app];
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
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(() => getInstallPrompt());
  const [enabling, setEnabling] = useState(false);
  const standalone = isStandaloneDisplay();
  const isIos = useMemo(() => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), []);

  useEffect(() => subscribeInstallPrompt(setPrompt), []);

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') showToast(app === 'admin' ? 'Área administrativa adicionada à tela de início.' : 'Portal do Membro adicionado à tela de início.', 'success');
    clearInstallPrompt();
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

  const installArea = !allowInstall ? null
    : standalone ? <p className="mt-5 flex items-center gap-2 rounded-xl bg-success-50 p-3 text-sm font-bold text-success-800"><CheckCircle2 size={17} />Você está usando o {app === 'admin' ? 'aplicativo da área administrativa' : 'aplicativo do Portal do Membro'}.</p>
      : prompt ? <Button className="mt-5" onClick={() => void install()}><Download size={17} />Adicionar à tela de início</Button>
        : isIos ? <ol className="mt-5 space-y-2 rounded-xl border border-primary-100 bg-white p-4 text-sm leading-6 text-surface-700">
          <li className="flex gap-3"><Share size={18} className="mt-0.5 shrink-0 text-primary-600" /><span>No Safari, toque em <strong>Compartilhar</strong>.</span></li>
          <li className="flex gap-3"><SquarePlus size={18} className="mt-0.5 shrink-0 text-primary-600" /><span>Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</span></li>
        </ol>
          : <p className="mt-5 text-xs leading-5 text-surface-500">No Android, abra o menu do navegador (⋮) e toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</p>;

  return <Card className={`${compact ? 'p-5' : 'p-5 sm:p-6'} overflow-hidden border-primary-200 bg-gradient-to-br from-primary-50 via-white to-white`}>
    <div className="flex items-start gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-600 text-white shadow-soft"><Smartphone size={21} /></span>
      <div>
        <h2 className="font-display text-lg font-extrabold text-surface-950">{allowInstall ? text.title : 'Notificações neste aparelho'}</h2>
        <p className="mt-1 text-sm leading-6 text-surface-600">{allowInstall ? text.description : 'Receba avisos do sistema neste navegador.'}</p>
      </div>
    </div>
    {installArea}
    <div className="mt-5 border-t border-primary-100 pt-5">
      <Button variant="outline" onClick={() => void enable()} loading={enabling || preparing} disabled={!setup || !supportsPushNotifications()}><BellRing size={17} />{enabled ? 'Notificações ativadas · ativar novamente' : 'Ativar notificações neste aparelho'}</Button>
      {preparationError && <div className="mt-3"><p role="alert" className="text-xs leading-5 text-error-700">{preparationError}</p>{supportsPushNotifications() && <Button variant="outline" size="sm" className="mt-2" onClick={() => void prepare()}>Tentar preparar novamente</Button>}</div>}
      {enabled && <Button variant="outline" className="mt-3" onClick={() => void test()} loading={testing}>Enviar notificação de teste</Button>}
      <p className="mt-2 text-xs leading-5 text-surface-500">A permissão só é solicitada após o toque. No iPhone, notificações web exigem o {app === 'admin' ? 'aplicativo' : 'Portal do Membro'} instalado na Tela de Início.</p>
    </div>
  </Card>;
}
