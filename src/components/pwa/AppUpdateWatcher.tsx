import { useEffect } from 'react';
import { useToast } from '@/hooks/useToast';
import { hasNewerBuild } from '@/lib/appUpdate';

const CHECK_INTERVAL_MS = 15 * 60_000;

/**
 * Avisa quem está com o sistema aberto quando uma versão nova é publicada.
 * Nunca recarrega sozinho: a pessoa pode estar no meio de um formulário.
 */
export function AppUpdateWatcher() {
  const { showToast } = useToast();

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !('caches' in window)) return undefined;
    const sw = navigator.serviceWorker;
    let hadController = Boolean(sw.controller);
    let shown = false;
    let lastCheck = Date.now();

    const notifyIfOutdated = async () => {
      const wasControlled = hadController;
      hadController = true;
      // Primeira instalação do aplicativo: não há versão antiga para avisar.
      if (!wasControlled || shown) return;
      const keys = await caches.keys().catch(() => [] as string[]);
      // Sem cache de versão mais nova, esta página já é a atual.
      if (!hasNewerBuild(keys)) return;
      shown = true;
      showToast('Há uma versão nova do sistema.', 'info', {
        persistent: true,
        action: { label: 'Atualizar', onClick: () => window.location.reload() },
      });
    };
    const onControllerChange = () => { void notifyIfOutdated(); };

    // Com o sistema aberto por muito tempo, procura versão nova ao voltar para a tela.
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_INTERVAL_MS) return;
      lastCheck = Date.now();
      void sw.getRegistration().then((registration) => registration?.update()).catch(() => undefined);
    };

    sw.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      sw.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [showToast]);

  return null;
}
