import { useCallback, useEffect, useRef, useState, type ChangeEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Crop, Images, RotateCw, Trash2, UserRound, X, ZoomIn } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { processarFotoPessoa } from '@/services/pessoaFotos';

const FRAME = 272;
const OUTPUT = 600;
const MAX_ZOOM = 3;

interface PhotoFieldProps {
  /** Foto final recortada, como data URL JPEG. */
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}

/** Foto pela câmera ou galeria, com ajuste de posição, zoom e rotação. */
export function PhotoField({ value, onChange, disabled }: PhotoFieldProps) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const captureRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  // O formulário foi limpo depois do envio: descarta também o original.
  useEffect(() => { if (!value && !adjusting) setSource(null); }, [adjusting, value]);

  const prepare = async (file: File) => {
    setError(''); setPreparing(true);
    try {
      const prepared = await processarFotoPessoa(file);
      setSource(URL.createObjectURL(prepared));
      setAdjusting(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível abrir a foto. Escolha outra imagem.');
    } finally { setPreparing(false); }
  };
  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void prepare(file);
  };
  const busy = disabled || preparing;

  return <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
    <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-100 text-surface-400 ring-1 ring-black/[0.06]">
      {value ? <img src={value} alt="Sua foto" className="h-full w-full animate-fade-in object-cover" /> : <UserRound size={44} strokeWidth={1.5} />}
    </div>
    <div className="min-w-0 text-center sm:text-left">
      <p className="text-sm leading-6 text-surface-600">Opcional. De preferência, rosto de frente e boa iluminação.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
        <Button variant="outline" disabled={busy} onClick={() => { setError(''); if ('mediaDevices' in navigator) setCamera(true); else captureRef.current?.click(); }}><Camera size={17} />Tirar foto</Button>
        <Button variant="outline" disabled={disabled} loading={preparing} onClick={() => galleryRef.current?.click()}><Images size={17} />Escolher da galeria</Button>
        {value && source && <Button variant="ghost" disabled={busy} onClick={() => setAdjusting(true)}><Crop size={17} />Ajustar</Button>}
        {value && <Button variant="ghost" disabled={busy} onClick={() => onChange(null)}><Trash2 size={17} />Remover</Button>}
      </div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-error-700">{error}</p>}
    </div>
    <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Escolher foto da galeria" onChange={handleFile} />
    <input ref={captureRef} type="file" accept="image/*" capture="user" className="sr-only" tabIndex={-1} aria-label="Tirar foto com a câmera" onChange={handleFile} />
    {camera && <CameraDialog onClose={() => setCamera(false)} onCapture={(file) => { setCamera(false); void prepare(file); }} />}
    {adjusting && source && <AdjustDialog source={source} onClose={() => setAdjusting(false)} onConfirm={(photo) => { onChange(photo); setAdjusting(false); }} />}
  </div>;
}

function PhotoDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')];
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || document.activeElement === dialogRef.current && event.shiftKey) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => { window.removeEventListener('keydown', handleKey); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);

  return createPortal(<div className="fixed inset-0 z-[110] flex animate-fade-in items-end justify-center bg-surface-950/60 backdrop-blur-sm sm:items-center sm:p-6">
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="max-h-[100dvh] w-full max-w-md animate-scale-in overflow-y-auto rounded-t-2xl bg-white p-5 shadow-elevated outline-none focus-visible:shadow-elevated focus-visible:ring-0 focus-visible:ring-offset-0 sm:rounded-2xl sm:p-6" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
      <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-surface-950">{title}</h2><button type="button" aria-label="Fechar" onClick={onClose} className="rounded-lg p-2 text-surface-500 transition hover:bg-surface-100 hover:text-surface-900"><X size={19} /></button></div>
      {children}
    </div>
  </div>, document.body);
}

function CameraDialog({ onClose, onCapture }: { onClose: () => void; onCapture: (file: File) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((media) => {
        if (!active) { media.getTracks().forEach((track) => track.stop()); return; }
        stream = media;
        if (videoRef.current) videoRef.current.srcObject = media;
      })
      .catch(() => { if (active) setError('Não foi possível abrir a câmera. Libere o acesso no navegador ou escolha uma foto da galeria.'); });
    return () => { active = false; stream?.getTracks().forEach((track) => track.stop()); };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) { setError('Seu navegador não conseguiu registrar a foto.'); return; }
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => { if (blob) onCapture(new File([blob], 'camera.jpg', { type: 'image/jpeg' })); else setError('Não foi possível registrar a foto. Tente novamente.'); }, 'image/jpeg', 0.92);
  };

  return <PhotoDialog title="Tirar foto" onClose={onClose}>
    {error ? <p role="alert" className="rounded-xl bg-error-50 p-4 text-sm leading-6 text-error-800">{error}</p>
      : <div className="mx-auto overflow-hidden rounded-full bg-surface-950" style={{ width: FRAME, height: FRAME }}><video ref={videoRef} autoPlay playsInline muted onLoadedData={() => setReady(true)} className="h-full w-full -scale-x-100 object-cover" /></div>}
    <div className="mt-6 flex justify-end gap-3"><Button variant="outline" onClick={onClose}>Cancelar</Button>{!error && <Button disabled={!ready} onClick={capture}><Camera size={17} />Capturar</Button>}</div>
  </PhotoDialog>;
}

interface View { zoom: number; rotation: number; x: number; y: number }

function AdjustDialog({ source, onClose, onConfirm }: { source: string; onClose: () => void; onConfirm: (photo: string) => void }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [view, setView] = useState<View>({ zoom: 1, rotation: 0, x: 0, y: 0 });
  const [error, setError] = useState('');
  const baseScale = size ? FRAME / Math.min(size.width, size.height) : 1;

  // A imagem sempre cobre toda a moldura.
  const clamp = useCallback((next: View): View => {
    if (!size) return next;
    const zoom = Math.min(MAX_ZOOM, Math.max(1, next.zoom));
    const turned = next.rotation % 180 !== 0;
    const limitX = ((turned ? size.height : size.width) * baseScale * zoom - FRAME) / 2;
    const limitY = ((turned ? size.width : size.height) * baseScale * zoom - FRAME) / 2;
    return { ...next, zoom, x: Math.min(limitX, Math.max(-limitX, next.x)), y: Math.min(limitY, Math.max(-limitY, next.y)) };
  }, [baseScale, size]);
  const zoomTo = (zoom: number) => setView((current) => {
    const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
    return clamp({ ...current, zoom: next, x: current.x * next / current.zoom, y: current.y * next / current.zoom });
  });

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, point);
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const ratio = before ? Math.hypot(point.x - other.x, point.y - other.y) / before : 1;
      setView((current) => clamp({ ...current, zoom: current.zoom * ratio }));
    } else setView((current) => clamp({ ...current, x: current.x + point.x - previous.x, y: current.y + point.y - previous.y }));
  };
  const release = (event: PointerEvent<HTMLDivElement>) => { pointers.current.delete(event.pointerId); };

  const confirm = () => {
    const image = imageRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT; canvas.height = OUTPUT;
    const context = canvas.getContext('2d');
    if (!image || !size || !context) { setError('Seu navegador não conseguiu ajustar a foto.'); return; }
    const ratio = OUTPUT / FRAME;
    context.imageSmoothingQuality = 'high';
    context.translate(OUTPUT / 2 + view.x * ratio, OUTPUT / 2 + view.y * ratio);
    context.rotate(view.rotation * Math.PI / 180);
    context.scale(baseScale * view.zoom * ratio, baseScale * view.zoom * ratio);
    context.drawImage(image, -size.width / 2, -size.height / 2);
    onConfirm(canvas.toDataURL('image/jpeg', 0.85));
  };

  return <PhotoDialog title="Ajustar foto" onClose={onClose}>
    <div
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); }}
      onPointerMove={handleMove} onPointerUp={release} onPointerCancel={release}
      onWheel={(event) => zoomTo(view.zoom - event.deltaY * 0.0015)}
      className="relative mx-auto cursor-grab touch-none select-none overflow-hidden rounded-full bg-surface-100 ring-4 ring-primary-100 active:cursor-grabbing" style={{ width: FRAME, height: FRAME }}
    >
      <img ref={imageRef} src={source} alt="Foto em ajuste" draggable={false} onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
        className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
        style={{ transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) rotate(${view.rotation}deg) scale(${baseScale * view.zoom})` }} />
    </div>
    <p className="mt-4 text-center text-sm text-surface-600">Arraste para posicionar o rosto.</p>
    <div className="mt-5 flex items-center gap-3">
      <ZoomIn size={18} className="shrink-0 text-surface-500" />
      <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} aria-label="Zoom da foto" onChange={(event) => zoomTo(Number(event.target.value))} className="min-w-0 flex-1" />
      <Button variant="outline" size="sm" onClick={() => setView((current) => clamp({ ...current, rotation: (current.rotation + 90) % 360, x: -current.y, y: current.x }))}><RotateCw size={15} />Girar</Button>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-error-700">{error}</p>}
    <div className="mt-6 flex justify-end gap-3"><Button variant="outline" onClick={onClose}>Cancelar</Button><Button disabled={!size} onClick={confirm}>Usar esta foto</Button></div>
  </PhotoDialog>;
}
