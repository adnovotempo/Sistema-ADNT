import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, BellRing, Check, CheckCircle2, Copy, Download, EllipsisVertical, HandCoins, IdCard, Monitor, Share, ShoppingBag, Smartphone, SquarePlus, TriangleAlert } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { ClockDial } from '@/components/public/ClockDial';
import { Button } from '@/components/ui/Button';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { MEMBER_APP_PATH, absoluteAppUrl, assetUrl, isStandaloneDisplay } from '@/lib/appPaths';
import { chromeIntentUrl, detectInstallDevice, isInAppBrowser, isIosAlternativeBrowser, type InstallDevice } from '@/lib/installDevice';
import { clearInstallPrompt, enableMemberAppManifest, getInstallPrompt, subscribeInstallPrompt, type InstallPromptEvent } from '@/lib/memberApp';

/** A página fica dentro do endereço do Portal para o navegador oferecer a instalação. */
export const APP_DOWNLOAD_PATH = `${MEMBER_APP_PATH}/app`;

const DEVICES = [
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iPhone' },
  { id: 'desktop', label: 'Computador' },
] as const;

const FEATURES = [
  { icon: IdCard, text: 'Cartão de membro sempre à mão' },
  { icon: HandCoins, text: 'Contribuições por Pix e seu histórico' },
  { icon: ShoppingBag, text: 'Loja da igreja e revistas da EBD' },
  { icon: BellRing, text: 'Avisos da igreja no celular' },
] as const;

function Step({ number, icon, children }: { number: number; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-600 font-display text-sm font-extrabold text-white">{number}</span>
      <span className="min-w-0 flex-1 pt-1 text-[15px] leading-6 text-surface-700">{children}</span>
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">{icon}</span>
    </li>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm leading-6 text-warning-900">
      <TriangleAlert size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch { /* Sem permissão para copiar: o endereço continua visível para digitar. */ }
  };
  return (
    <div className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 p-1.5 pl-3.5">
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-surface-800">{url.replace(/^https?:\/\//, '')}</span>
      <Button size="sm" variant="outline" onClick={() => void copy()}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copiado' : 'Copiar'}</Button>
    </div>
  );
}

/** Para quem abriu no computador: leva a página para o celular. */
function OpenOnPhone({ url }: { url: string }) {
  const [code, setCode] = useState('');
  useEffect(() => {
    let active = true;
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(url, { width: 320, margin: 1, color: { dark: '#111111', light: '#ffffff' } }))
      .then((data) => { if (active) setCode(data); })
      .catch(() => { /* Sem o código, o endereço abaixo resolve. */ });
    return () => { active = false; };
  }, [url]);
  return (
    <div className="flex items-center gap-4 rounded-xl border border-surface-200 p-4">
      {code ? <img src={code} alt="QR Code da página do aplicativo" className="h-28 w-28 shrink-0 rounded-lg" /> : <div className="skeleton h-28 w-28 shrink-0" />}
      <div className="min-w-0 flex-1">
        <p className="font-display text-base font-extrabold text-surface-950">Abra no celular</p>
        <p className="mt-1 text-sm leading-6 text-surface-600">Aponte a câmera do celular para o código, ou digite o endereço abaixo no navegador dele.</p>
      </div>
    </div>
  );
}

export function AppDownloadPage() {
  const device = useMemo(detectInstallDevice, []);
  const inApp = useMemo(isInAppBrowser, []);
  const [tab, setTab] = useState<InstallDevice>(device);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(() => getInstallPrompt());
  const [installed, setInstalled] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const shareUrl = absoluteAppUrl('/app');
  const pageUrl = absoluteAppUrl(APP_DOWNLOAD_PATH);

  // Com o manifesto do Portal na página, o navegador libera a instalação daqui.
  useEffect(() => enableMemberAppManifest(), []);
  useEffect(() => subscribeInstallPrompt(setPrompt), []);
  useEffect(() => {
    const done = () => setInstalled(true);
    window.addEventListener('appinstalled', done);
    return () => window.removeEventListener('appinstalled', done);
  }, []);

  // Aberta pelo ícone já instalado, esta página não tem o que fazer: vai ao Portal.
  if (isStandaloneDisplay()) return <Navigate to={MEMBER_APP_PATH} replace />;

  const install = async () => {
    if (!prompt) { setShowManual(true); return; }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    clearInstallPrompt();
  };

  const success = (
    <div role="status" className="flex gap-3 rounded-xl bg-success-50 p-4 text-sm leading-6 text-success-900">
      <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
      <p><strong>Aplicativo instalado.</strong> Procure o ícone <strong>Portal ADNT</strong> na tela de início e entre com seu e-mail e senha.</p>
    </div>
  );

  const manualAndroid = (
    <ol className="space-y-4">
      <Step number={1} icon={<EllipsisVertical size={18} />}>Toque nos <strong>três pontinhos</strong> no canto de cima do Chrome.</Step>
      <Step number={2} icon={<Download size={18} />}>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</Step>
      <Step number={3} icon={<Check size={18} />}>Confirme em <strong>Instalar</strong>. O ícone Portal ADNT aparece na tela de início.</Step>
    </ol>
  );

  const android = (
    <div className="space-y-5">
      {device !== 'android' && <OpenOnPhone url={shareUrl} />}
      {device === 'android' && inApp && (
        <Notice>
          <p>Você abriu esta página por dentro de outro aplicativo, e daqui não dá para instalar. Abra no Chrome:</p>
          <a href={chromeIntentUrl(pageUrl)} className="cta cta-brand mt-3 h-11 w-full">Abrir no Chrome<ArrowRight size={16} /></a>
        </Notice>
      )}
      {device === 'android' && !inApp && (installed ? success : (
        <div>
          <Button size="lg" fullWidth className="sheen h-14 text-base" onClick={() => void install()}><Download size={20} />Instalar no Android</Button>
          <p className="mt-3 text-center text-xs leading-5 text-surface-500">Sem loja e sem baixar arquivo: o Android coloca o ícone na tela de início.</p>
        </div>
      ))}
      {device === 'android' && !inApp && !installed && showManual && (
        <div className="animate-fade-in-up rounded-xl border border-primary-100 bg-primary-50/50 p-4">
          <p className="mb-4 text-sm font-semibold leading-6 text-surface-800">O Chrome ainda não liberou a instalação por este botão. Pelo menu dele funciona agora:</p>
          {manualAndroid}
        </div>
      )}
      {device !== 'android' && (
        <div>
          <p className="mb-4 text-sm leading-6 text-surface-600">No celular Android, abra esta página no Chrome e toque em <strong>Instalar no Android</strong>. Se o botão não abrir a instalação:</p>
          {manualAndroid}
        </div>
      )}
      {device === 'android' && !inApp && !installed && !showManual && (
        <button type="button" onClick={() => setShowManual(true)} className="mx-auto block rounded-lg px-2 py-1 text-xs font-semibold text-surface-500 underline-offset-4 hover:text-primary-700 hover:underline">O botão não funcionou?</button>
      )}
    </div>
  );

  const ios = (
    <div className="space-y-5">
      {device !== 'ios' && <OpenOnPhone url={shareUrl} />}
      {device === 'ios' && inApp && (
        <Notice>
          <p>Você abriu esta página por dentro de outro aplicativo, e daqui não dá para instalar. Toque nos <strong>três pontinhos</strong> e escolha <strong>Abrir no Safari</strong>, ou copie o endereço e cole no Safari:</p>
          <div className="mt-3"><CopyLink url={shareUrl} /></div>
        </Notice>
      )}
      <p className="text-sm leading-6 text-surface-600">O iPhone não deixa um site se instalar sozinho. São três toques no Safari:</p>
      <ol className="space-y-4">
        <Step number={1} icon={<Share size={18} />}>Toque em <strong>Compartilhar</strong>, o quadrado com a seta para cima{device === 'ios' && isIosAlternativeBrowser() ? ' ao lado do endereço' : ' na barra do Safari'}. Se não aparecer, toque nos <strong>três pontinhos</strong> antes.</Step>
        <Step number={2} icon={<SquarePlus size={18} />}>Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.</Step>
        <Step number={3} icon={<Check size={18} />}>Toque em <strong>Adicionar</strong>. O ícone Portal ADNT aparece na tela de início.</Step>
      </ol>
      <p className="text-xs leading-5 text-surface-500">Não achou “Adicionar à Tela de Início”? Abra esta página no Safari e repita.</p>
    </div>
  );

  const desktop = (
    <div className="space-y-5">
      <OpenOnPhone url={shareUrl} />
      {installed ? success : prompt && <Button variant="outline" fullWidth onClick={() => void install()}><Monitor size={17} />Instalar neste computador</Button>}
    </div>
  );

  return (
    <div>
      <section className="relative isolate overflow-hidden bg-surface-950 text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-[38%] -top-[18%] -z-10 aspect-square w-[92%] sm:-right-[16%] sm:w-[62%] lg:-right-[8%] lg:top-[-30%] lg:w-[52%]">
          <div className="absolute inset-[6%] rounded-full bg-[radial-gradient(closest-side,rgb(236_87_39/0.26),rgb(236_87_39/0.06)_55%,transparent)]" />
          <div className="absolute inset-0 animate-spin-slow"><ClockDial /></div>
        </div>
        <div className="container-page grid gap-8 pb-12 pt-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-center lg:gap-14 lg:pb-20 lg:pt-16">
          <div className="animate-fade-in-up">
            <p className="eyebrow text-primary-400">Aplicativo</p>
            <h1 className="mt-4 font-serif text-[2.4rem] font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:mt-6">O Portal do Membro <span className="text-primary-400">no seu celular.</span></h1>
            <p className="mt-4 max-w-lg text-sm leading-7 text-surface-300 sm:text-base lg:mt-6">Instale uma vez e abra direto pelo ícone, como qualquer aplicativo. É gratuito e não precisa de loja de aplicativos.</p>
            <ul className="mt-8 hidden gap-3 sm:grid sm:grid-cols-2 lg:max-w-xl">
              {FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm text-surface-200"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-primary-300"><Icon size={17} /></span>{text}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl bg-white p-5 text-surface-900 shadow-elevated sm:p-7">
            <div className="flex items-center gap-3.5">
              <img src={assetUrl('/icons/icon-192.png')} alt="" className="h-14 w-14 rounded-2xl shadow-card" />
              <div className="min-w-0">
                <p className="font-display text-lg font-extrabold leading-tight text-surface-950">Portal ADNT</p>
                <p className="text-sm text-surface-500">Portal do Membro · AD Novo Tempo</p>
              </div>
            </div>
            <SegmentedTabs label="Escolha o aparelho" value={tab} items={DEVICES} onChange={setTab} className="mt-5 w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2" />
            <div key={tab} className="mt-5 animate-fade-in-up">{tab === 'android' ? android : tab === 'ios' ? ios : desktop}</div>
            <div className="mt-5 border-t border-surface-100 pt-4"><CopyLink url={shareUrl} /></div>
          </div>
        </div>
      </section>

      <section className="container-page grid gap-4 py-10 sm:grid-cols-2 lg:py-14">
        <ul className="grid gap-3 rounded-2xl border border-surface-200 p-5 sm:hidden">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm font-medium text-surface-800"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Icon size={17} /></span>{text}</li>
          ))}
        </ul>
        <div className="rounded-2xl border border-surface-200 p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Smartphone size={19} /></span>
          <h2 className="mt-4 font-display text-lg font-extrabold text-surface-950">Já instalou?</h2>
          <p className="mt-2 text-sm leading-6 text-surface-600">Abra pelo ícone <strong>Portal ADNT</strong> e entre com o e-mail convidado pela secretaria e a sua senha.</p>
          <Link to="/membro/login" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700 hover:text-primary-800">Entrar no Portal<ArrowRight size={15} /></Link>
        </div>
        <div className="rounded-2xl border border-surface-200 p-5 sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-100 text-surface-700"><Monitor size={19} /></span>
          <h2 className="mt-4 font-display text-lg font-extrabold text-surface-950">É da liderança ou da secretaria?</h2>
          <p className="mt-2 text-sm leading-6 text-surface-600">O aplicativo de Gestão é instalado por dentro do painel administrativo, em <strong>Configurações</strong>.</p>
          <Link to="/login" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700 hover:text-primary-800">Acesso administrativo<ArrowRight size={15} /></Link>
        </div>
      </section>
    </div>
  );
}
