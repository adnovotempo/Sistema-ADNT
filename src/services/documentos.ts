import { supabase } from '@/lib/supabase';
import type { ChurchDocument, DocumentFilters, DocumentMetadataInput } from '@/types/documento';

const DOCUMENT_BUCKET = 'documentos-igreja';
const MAX_DOCUMENT_SIZE = 20 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
]);

const DOCUMENT_SELECT = `
  id, congregacao_id, departamento_id, grupo_id, titulo, categoria, descricao,
  numero_documento, data_documento, validade_em, status, storage_path,
  nome_arquivo, mime_type, tamanho_bytes, criado_por, atualizado_por,
  created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  departamento:departamentos(id, nome),
  grupo:grupos(id, nome)
`;

function validateFile(file: File) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) throw new Error('Formato não permitido. Use PDF, Word, Excel, imagem ou TXT.');
  if (file.size <= 0 || file.size > MAX_DOCUMENT_SIZE) throw new Error('O arquivo deve ter no máximo 20 MB.');
}

function safeFileName(name: string) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').toLowerCase();
}

export async function listChurchDocuments(filters: DocumentFilters = {}): Promise<ChurchDocument[]> {
  let query = supabase.from('documentos').select(DOCUMENT_SELECT).order('created_at', { ascending: false }).limit(5000);
  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.categoria) query = query.eq('categoria', filters.categoria);
  if (filters.status) query = query.eq('status', filters.status);
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const nextThirty = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (filters.validade === 'validos') query = query.or(`validade_em.is.null,validade_em.gte.${todayIso}`);
  if (filters.validade === 'vence_30_dias') query = query.gte('validade_em', todayIso).lte('validade_em', nextThirty);
  if (filters.validade === 'vencidos') query = query.lt('validade_em', todayIso);
  if (filters.validade === 'sem_validade') query = query.is('validade_em', null);
  const search = filters.busca?.trim().replace(/[,()%_]/g, '');
  if (search) query = query.or(`titulo.ilike.%${search}%,categoria.ilike.%${search}%,numero_documento.ilike.%${search}%,nome_arquivo.ilike.%${search}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as ChurchDocument[];
}

export async function getChurchDocumentById(id: string): Promise<ChurchDocument | null> {
  const { data, error } = await supabase.from('documentos').select(DOCUMENT_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as ChurchDocument | null;
}

export async function listDocumentCategories(): Promise<string[]> {
  const { data, error } = await supabase.from('documentos').select('categoria').order('categoria').limit(5000);
  if (error) throw error;
  return Array.from(new Set((data ?? []).map((item) => item.categoria).filter(Boolean)));
}

export async function createChurchDocument(input: DocumentMetadataInput, file: File): Promise<ChurchDocument> {
  validateFile(file);
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw authError ?? new Error('Sessão não encontrada.');
  const id = crypto.randomUUID();
  const path = `${input.congregacao_id}/${id}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error: uploadError } = await supabase.storage.from(DOCUMENT_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;
  const { data, error } = await supabase
    .from('documentos')
    .insert({ ...input, id, storage_path: path, nome_arquivo: file.name, mime_type: file.type, tamanho_bytes: file.size, criado_por: authData.user.id, atualizado_por: authData.user.id })
    .select(DOCUMENT_SELECT)
    .single();
  if (error) {
    await supabase.storage.from(DOCUMENT_BUCKET).remove([path]);
    throw error;
  }
  return data as unknown as ChurchDocument;
}

export async function updateChurchDocument(current: ChurchDocument, input: DocumentMetadataInput, file?: File | null): Promise<ChurchDocument> {
  let replacementPath: string | null = null;
  if (file) {
    validateFile(file);
    replacementPath = `${input.congregacao_id}/${current.id}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage.from(DOCUMENT_BUCKET).upload(replacementPath, file, { contentType: file.type, upsert: false });
    if (uploadError) throw uploadError;
  }
  const fileFields = file && replacementPath ? { storage_path: replacementPath, nome_arquivo: file.name, mime_type: file.type, tamanho_bytes: file.size } : {};
  const { data, error } = await supabase.from('documentos').update({ ...input, ...fileFields }).eq('id', current.id).select(DOCUMENT_SELECT).single();
  if (error) {
    if (replacementPath) await supabase.storage.from(DOCUMENT_BUCKET).remove([replacementPath]);
    throw error;
  }
  if (replacementPath && current.storage_path !== replacementPath) await supabase.storage.from(DOCUMENT_BUCKET).remove([current.storage_path]);
  return data as unknown as ChurchDocument;
}

export async function archiveChurchDocument(id: string): Promise<void> {
  const { error } = await supabase.from('documentos').update({ status: 'arquivado' }).eq('id', id);
  if (error) throw error;
}

export async function getChurchDocumentDownloadUrl(document: ChurchDocument): Promise<string> {
  const { data, error } = await supabase.storage.from(DOCUMENT_BUCKET).createSignedUrl(document.storage_path, 60, { download: document.nome_arquivo });
  if (error) throw error;
  return data.signedUrl;
}
