import { useState, type FormEvent } from 'react';
import { FileMusic, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FileUploadField } from '@/components/ui/FileUploadField';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { archiveCoralHymn } from '@/services/coral';
import { CORAL_AUDIO_ACCEPT, saveCoralMaterials, uploadCoralFile, validateCoralFile, type CoralHymnDraft } from '@/services/coralMaterials';
import { CORAL_VOICE_PARTS, type CoralHymn, type CoralHymnAudio } from '@/types/coral';
import { CoralHymnMaterials } from './CoralHymnMaterials';

export function CoralHymnsSection({ hymns, congregation, canManage, onSaved }: { hymns: CoralHymn[]; congregation: string; canManage: boolean; onSaved: () => Promise<void> }) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<CoralHymnDraft | null>(null);
  const [audios, setAudios] = useState<CoralHymnAudio[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [audioFiles, setAudioFiles] = useState<Record<string, File>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const start = (hymn?: CoralHymn) => {
    setDraft({ id: hymn?.id || crypto.randomUUID(), congregacao_id: congregation, titulo: hymn?.titulo || '', autor: hymn?.autor || '', tom: hymn?.tom || '', letra: hymn?.letra || '', observacoes: hymn?.observacoes || '', partitura_path: hymn?.partitura_path || null, partitura_nome: hymn?.partitura_nome || null });
    setAudios(hymn?.audios || []); setPdf(null); setAudioFiles({}); setError('');
  };
  const choose = async (file: File | undefined, part?: string) => {
    if (!file) return;
    try {
      await validateCoralFile(file, part ? 'audio' : 'pdf');
      if (part) setAudioFiles(current => ({ ...current, [part]: file })); else setPdf(file);
      setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Arquivo inválido.'); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft || saving || !draft.titulo.trim()) return;
    setSaving(true); setError('');
    try {
      const next = { ...draft, titulo: draft.titulo.trim() };
      const nextAudios = [...audios];
      if (pdf) { next.partitura_path = await uploadCoralFile(congregation, draft.id, pdf, 'pdf'); next.partitura_nome = pdf.name; }
      for (const [part, file] of Object.entries(audioFiles)) {
        const path = await uploadCoralFile(congregation, draft.id, file, 'audio');
        const old = nextAudios.findIndex(audio => audio.naipe === part);
        if (old >= 0) nextAudios.splice(old, 1);
        nextAudios.push({ naipe: part, arquivo_path: path, arquivo_nome: file.name });
      }
      await saveCoralMaterials(next, nextAudios);
      setDraft(null); showToast('Hino e materiais salvos.', 'success'); await onSaved();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.'); }
    finally { setSaving(false); }
  };
  const archive = async (id: string) => {
    if (!window.confirm('Arquivar este hino do repertório?')) return;
    try { await archiveCoralHymn(id); await onSaved(); } catch { showToast('Não foi possível arquivar.', 'error'); }
  };
  return <section className="mt-6 min-w-0">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-surface-600">Partituras em PDF e áudios separados por naipe.</p>{canManage && <Button disabled={saving} onClick={() => start()}><Plus size={16} />Novo hino</Button>}</div>
    {draft && <Card className="mb-6 border-primary-200 p-5 sm:p-6"><form onSubmit={event => void save(event)}><fieldset disabled={saving}>
      <h2 className="text-xl font-extrabold">Hino e materiais</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Input id="hino-titulo" label="Título *" required value={draft.titulo} onChange={event => setDraft({ ...draft, titulo: event.target.value })} />
        <Input id="hino-autor" label="Autor / compositor" value={draft.autor} onChange={event => setDraft({ ...draft, autor: event.target.value })} />
        <Input id="hino-tom" label="Tom" value={draft.tom} onChange={event => setDraft({ ...draft, tom: event.target.value })} />
        <FileUploadField id="coral-pdf" label="Partitura em PDF" kind="pdf" accept=".pdf,application/pdf" file={pdf} existingName={draft.partitura_nome} disabled={saving} onChoose={file=>void choose(file)} onRemove={()=>{setPdf(null);setDraft(current=>current?{...current,partitura_path:null,partitura_nome:null}:null);}} />
      </div>
      <div className="mt-6 rounded-2xl bg-surface-50 p-4"><h3 className="font-bold">Áudios por naipe</h3><p className="mt-1 text-sm text-surface-600">Anexe somente os naipes disponíveis. O integrante recebe o áudio do naipe cadastrado para ele. Aceita áudios salvos do WhatsApp, até 30 MB por arquivo.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">{CORAL_VOICE_PARTS.map(part => <FileUploadField key={part} id={`audio-${part}`} label={part} kind="audio" accept={CORAL_AUDIO_ACCEPT} file={audioFiles[part]} existingName={audios.find(audio=>audio.naipe===part)?.arquivo_nome} disabled={saving} onChoose={file=>void choose(file,part)} onRemove={()=>{setAudioFiles(current=>{const next={...current};delete next[part];return next;});setAudios(current=>current.filter(audio=>audio.naipe!==part));}} />)}</div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><Textarea id="hino-letra" label="Letra (opcional)" value={draft.letra} onChange={event => setDraft({ ...draft, letra: event.target.value })} /><Textarea id="hino-observacoes" label="Orientações do hino" value={draft.observacoes} onChange={event => setDraft({ ...draft, observacoes: event.target.value })} /></div>
      {error && <p role="alert" className="mt-4 text-sm font-semibold text-error-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-3"><Button variant="outline" onClick={() => setDraft(null)}>Cancelar</Button><Button type="submit" loading={saving}>Salvar hino</Button></div>
    </fieldset></form></Card>}
    {!hymns.length && <Card className="p-8 text-center"><FileMusic className="mx-auto text-primary-600" /><p className="mt-3 font-bold">Nenhum hino cadastrado</p><p className="mt-1 text-sm text-surface-500">Adicione o primeiro hino e seus materiais.</p></Card>}
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">{hymns.map(hymn => <Card key={hymn.id} className="min-w-0 p-5"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><h3 className="break-words text-lg font-extrabold">{hymn.titulo}</h3><p className="text-xs text-surface-500">{[hymn.autor, hymn.tom && `Tom ${hymn.tom}`].filter(Boolean).join(' · ')}</p></div>{canManage && <><button type="button" aria-label={`Editar ${hymn.titulo}`} onClick={() => start(hymn)} className="rounded-lg p-2 text-primary-700"><Pencil size={18} /></button><button type="button" aria-label={`Arquivar ${hymn.titulo}`} onClick={() => void archive(hymn.id)} className="rounded-lg p-2 text-surface-500"><Trash2 size={18} /></button></>}</div><CoralHymnMaterials hymn={hymn} manager />{hymn.observacoes && <p className="mt-4 whitespace-pre-line text-sm text-surface-600">{hymn.observacoes}</p>}</Card>)}</div>
  </section>;
}
