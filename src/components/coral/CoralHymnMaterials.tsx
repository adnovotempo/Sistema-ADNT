import { useEffect, useState } from 'react';
import { Download, FileMusic, Headphones } from 'lucide-react';
import { getCoralFileUrl } from '@/services/coralMaterials';
import type { CoralHymn } from '@/types/coral';

function Material({ path, label, audio = false }: { path: string; label: string; audio?: boolean }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setUrl(''); setError(''); }, [path]);
  const open = async () => {
    setLoading(true); setError('');
    try { setUrl(await getCoralFileUrl(path)); }
    catch { setError('Não foi possível abrir. Tente novamente.'); }
    finally { setLoading(false); }
  };
  return <div className="min-w-0 rounded-xl border border-surface-200 bg-white p-3">
    <p className="mb-2 flex items-center gap-2 text-sm font-bold text-surface-800">{audio ? <Headphones size={16} /> : <FileMusic size={16} />}{label}</p>
    {!url ? <button type="button" disabled={loading} onClick={() => void open()} className="text-sm font-bold text-primary-700 underline underline-offset-4">{loading ? 'Carregando…' : audio ? 'Carregar áudio' : 'Abrir partitura PDF'}</button> : <>
      {audio && <audio aria-label={label} controls preload="metadata" src={url} className="w-full min-w-0" onError={() => setError('Se o navegador não reproduzir, baixe o áudio para ouvir no aparelho.')} />}
      <a href={url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700"><Download size={14} />{audio ? 'Abrir / baixar áudio' : 'Visualizar / baixar PDF'}</a>
      <button type="button" onClick={() => void open()} disabled={loading} className="ml-3 text-xs text-surface-500 underline">Renovar acesso</button>
    </>}
    {error && <p role="alert" className="mt-2 text-xs text-error-700">{error}</p>}
  </div>;
}

export function CoralHymnMaterials({ hymn, naipe, manager = false }: { hymn: CoralHymn; naipe?: string | null; manager?: boolean }) {
  const audios = (hymn.audios || []).filter(audio => manager || audio.naipe === naipe);
  return <div className="mt-4 min-w-0 space-y-3">
    {hymn.partitura_path ? <Material key={hymn.partitura_path} path={hymn.partitura_path} label="Partitura do hino" /> : hymn.partitura_url && /^https?:\/\//i.test(hymn.partitura_url) ? <a href={hymn.partitura_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-primary-700"><FileMusic size={16} />Partitura cadastrada anteriormente</a> : <p className="text-xs text-surface-500">Partitura ainda não anexada.</p>}
    {audios.map(audio => <Material key={audio.arquivo_path} path={audio.arquivo_path} label={`Áudio · ${audio.naipe}`} audio />)}
    {!manager && !audios.length && <p className="text-xs leading-5 text-surface-500">{naipe ? `O áudio de ${naipe} ainda não foi anexado para este hino.` : 'Peça ao maestro para definir seu naipe no cadastro do Coral.'}</p>}
  </div>;
}
