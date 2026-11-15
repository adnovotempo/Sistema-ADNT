import { useEffect, useMemo, useState } from 'react';
import { criarUrlFotoPessoa } from '@/services/pessoaFotos';

const signedUrlCache = new Map<string, { url: string; expires: number }>();

interface PessoaAvatarProps {
  nome: string;
  fotoUrl: string | null;
  className?: string;
}

export function PessoaAvatar({ nome, fotoUrl, className = 'h-11 w-11' }: PessoaAvatarProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() => fotoUrl && (signedUrlCache.get(fotoUrl)?.expires ?? 0) > Date.now() ? signedUrlCache.get(fotoUrl)!.url : null);
  const initials = useMemo(() => nome.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '—', [nome]);

  useEffect(() => {
    if (!fotoUrl) {
      setResolvedUrl(null);
      return;
    }

    const cached = signedUrlCache.get(fotoUrl);
    if (cached && cached.expires > Date.now()) {
      setResolvedUrl(cached.url);
      return;
    }

    setResolvedUrl(null);
    let active = true;
    void criarUrlFotoPessoa(fotoUrl)
      .then((url) => {
        signedUrlCache.set(fotoUrl, {url, expires: Date.now() + 50 * 60 * 1000});
        if (active) setResolvedUrl(url);
      })
      .catch(() => { if (active) setResolvedUrl(null); });

    return () => { active = false; };
  }, [fotoUrl]);

  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 text-xs font-extrabold text-primary-800 ring-2 ring-white ${className}`}>
      {resolvedUrl
        ? <img onError={() => { if (fotoUrl) signedUrlCache.delete(fotoUrl); setResolvedUrl(null); }} src={resolvedUrl} alt={`Foto de ${nome}`} className="h-full w-full object-cover" />
        : <span aria-hidden="true">{initials}</span>}
    </span>
  );
}
