import { useRef } from 'react';
import { CheckCircle2, FileMusic, Headphones, Upload, X } from 'lucide-react';

interface FileUploadFieldProps {
  id: string;
  label: string;
  accept: string;
  kind: 'pdf' | 'audio';
  file?: File | null;
  existingName?: string | null;
  disabled?: boolean;
  onChoose: (file: File | undefined) => void;
  onRemove?: () => void;
}
export function FileUploadField({id,label,accept,kind,file,existingName,disabled,onChoose,onRemove}:FileUploadFieldProps) {
  const input=useRef<HTMLInputElement>(null);
  const filename=file?.name || existingName;
  const Icon=kind==='pdf'?FileMusic:Headphones;
  return <div className="min-w-0">
    <label htmlFor={id} className="mb-2 block text-sm font-bold text-surface-800">{label}</label>
    <input ref={input} id={id} type="file" accept={accept} disabled={disabled} className="sr-only" onChange={event=>{onChoose(event.target.files?.[0]);event.target.value='';}} />
    <div className={`min-w-0 rounded-2xl border p-4 transition ${filename?'border-primary-200 bg-primary-50/40':'border-dashed border-surface-300 bg-white'}`}>
      <div className="flex min-w-0 items-start gap-3"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${filename?'bg-primary-100 text-primary-700':'bg-surface-100 text-surface-500'}`}><Icon size={20}/></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold leading-5 text-surface-900">{filename || (kind==='pdf'?'Anexe a partitura deste hino':'Anexe o áudio deste naipe')}</p><p className="mt-1 text-xs leading-5 text-surface-500">{file?`${(file.size/1024/1024).toLocaleString('pt-BR',{maximumFractionDigits:1,minimumFractionDigits:1})} MB · Novo arquivo selecionado`:filename?'Arquivo já anexado':kind==='pdf'?'PDF · até 30 MB':'MP3, M4A, OGG/OPUS e outros · até 30 MB'}</p></div>{filename && <CheckCircle2 size={16} className="mt-1 shrink-0 text-primary-700"/>}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={disabled} onClick={()=>input.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-3.5 py-2 text-xs font-bold text-primary-800 transition hover:border-primary-400 hover:bg-primary-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-50" aria-label={`${filename?'Substituir':'Selecionar'} ${label.toLowerCase()}`}><Upload size={15}/>{filename?'Substituir arquivo':'Selecionar arquivo'}</button>{filename && onRemove && <button type="button" disabled={disabled} onClick={onRemove} aria-label={`Remover ${label.toLowerCase()}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-surface-600 transition hover:bg-error-50 hover:text-error-700 disabled:opacity-50"><X size={14}/>Remover</button>}</div>
    </div>
  </div>;
}
