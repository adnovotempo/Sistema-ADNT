import { supabase } from '@/lib/supabase';
import type { CoralHymnAudio } from '@/types/coral';

const BUCKET = 'coral-materiais';
export const CORAL_FILE_LIMIT = 30 * 1024 * 1024;
export const CORAL_AUDIO_ACCEPT = '.mp3,.m4a,.aac,.ogg,.opus,.wav,.webm,audio/*';

// Detecta o contêiner, pois áudios exportados do WhatsApp podem vir sem MIME.
export async function validateCoralFile(file: File, kind: 'pdf' | 'audio'): Promise<{ extension: string; mime: string }> {
  if (!file.size || file.size > CORAL_FILE_LIMIT) throw new Error('Cada arquivo deve ter conteúdo e no máximo 30 MB.');
  const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const head = new TextDecoder('latin1').decode(bytes);
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (kind === 'pdf') {
    if (ext !== 'pdf' || !head.startsWith('%PDF-')) throw new Error('Selecione uma partitura em PDF válido.');
    return { extension: 'pdf', mime: 'application/pdf' };
  }
  if (['ogg', 'opus'].includes(ext || '') && head.startsWith('OggS')) return { extension: ext!, mime: 'audio/ogg' };
  if (ext === 'mp3' && (head.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224))) return { extension: 'mp3', mime: 'audio/mpeg' };
  if (ext === 'm4a' && head.slice(4, 8) === 'ftyp') return { extension: 'm4a', mime: 'audio/mp4' };
  if (ext === 'aac' && bytes[0] === 255 && (bytes[1] & 246) === 240) return { extension: 'aac', mime: 'audio/aac' };
  if (ext === 'wav' && head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE') return { extension: 'wav', mime: 'audio/wav' };
  if (ext === 'webm' && bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163) return { extension: 'webm', mime: 'audio/webm' };
  throw new Error('Use áudio MP3, M4A, AAC, OGG, OPUS ou WAV. Salve o áudio do WhatsApp no aparelho antes de anexar.');
}

export async function uploadCoralFile(congregation: string, hymn: string, file: File, kind: 'pdf' | 'audio') {
  const format = await validateCoralFile(file, kind);
  const path = `${congregation}/${hymn}/${crypto.randomUUID()}.${format.extension}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: format.mime, upsert: false });
  if (error) throw new Error('Não foi possível anexar o arquivo. Confira a conexão e se a atualização do Coral foi aplicada.');
  return path;
}

export async function getCoralFileUrl(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw new Error('Não foi possível abrir o material. Tente novamente.');
  return data.signedUrl;
}

export interface CoralHymnDraft {
  id: string; congregacao_id: string; titulo: string; autor: string; tom: string;
  letra: string; observacoes: string; partitura_path: string | null; partitura_nome: string | null;
}
export async function saveCoralMaterials(draft: CoralHymnDraft, audios: CoralHymnAudio[]) {
  const { error } = await supabase.rpc('salvar_hino_coral', { p_dados: draft, p_audios: audios });
  if (error) throw new Error('Não foi possível salvar o hino. Confira sua conexão e tente novamente.');
}
