import { assetUrl } from '@/lib/appPaths';
import { supabase } from '@/lib/supabase';

/** Assinaturas usadas no cartão de membro e nos certificados. Valem para todas as congregações. */
export type SignatureSlot = 'pastor' | 'secretario-cartao' | 'secretario-certificado';

const BUCKET = 'assinaturas';
const MAX_BYTES = 1024 * 1024;
// Imagens muito grandes travam o desenho no celular (o canvas fica em branco).
const MAX_SIDE = 4096;
// A reserva (arquivo antigo) vale por pouco tempo: uma falha passageira de
// rede não pode ficar valendo pela sessão inteira.
const FALLBACK_TTL_MS = 60_000;

// `legacy` é o arquivo antigo da pasta pública do site: serve de reserva até a
// assinatura ser guardada na área protegida, e será apagado depois disso.
const SLOTS: Record<SignatureSlot, { file: string; label: string; legacy: string }> = {
  pastor: { file: 'pastor-presidente.png', label: 'Pastor Presidente', legacy: '/assinatura-pastor-claudomiro.png' },
  'secretario-cartao': { file: 'secretario-geral-cartao.png', label: 'Secretário-Geral · cartão de membro', legacy: '/assinatura-secretario-guilherme.png' },
  'secretario-certificado': { file: 'secretario-geral-certificado.png', label: 'Secretário-Geral · certificados', legacy: '/assinatura-secretario-guilherme-certificados.png' },
};

export const SIGNATURE_SLOTS = (Object.keys(SLOTS) as SignatureSlot[]).map((slot) => ({ slot, label: SLOTS[slot].label }));

export interface LoadedSignature {
  /** Endereço pronto para <img> e para desenho em canvas. */
  src: string;
  /** Verdadeiro quando veio da área protegida; falso quando ainda é o arquivo público. */
  protegida: boolean;
}

const cache = new Map<SignatureSlot, { pending: Promise<LoadedSignature>; expires: number }>();

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(blob);
  });
}

async function fetchSignature(slot: SignatureSlot): Promise<LoadedSignature> {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).download(SLOTS[slot].file);
    if (error || !data) throw error ?? new Error('Assinatura indisponível');
    // Em texto (data URL), a imagem pode ser desenhada e exportada sem bloqueio do navegador.
    return { src: await blobToDataUrl(data), protegida: true };
  } catch {
    return { src: assetUrl(SLOTS[slot].legacy), protegida: false };
  }
}

/**
 * Assinatura para exibir ou desenhar. Vem da área protegida, que só responde a
 * quem está logado; enquanto ela não tiver sido guardada lá, usa o arquivo
 * antigo. A protegida fica na memória até sair ou recarregar; a reserva, só
 * por um minuto, para a leitura ser tentada de novo.
 */
export function loadSignatureInfo(slot: SignatureSlot): Promise<LoadedSignature> {
  const hit = cache.get(slot);
  if (hit && hit.expires > Date.now()) return hit.pending;
  const entry = { pending: fetchSignature(slot), expires: Number.POSITIVE_INFINITY };
  cache.set(slot, entry);
  void entry.pending.then((signature) => {
    if (!signature.protegida) entry.expires = Date.now() + FALLBACK_TTL_MS;
  });
  return entry.pending;
}

export function loadSignature(slot: SignatureSlot): Promise<string> {
  return loadSignatureInfo(slot).then((signature) => signature.src);
}

/** Esquece as assinaturas em memória (ao entrar, ao sair ou depois de uma troca). */
export function clearSignatureCache() {
  cache.clear();
}

/** Tamanho da imagem e se o fundo é transparente (sem isso ela cobre o cartão com uma caixa branca). */
async function inspect(blob: Blob): Promise<{ width: number; height: number; transparent: boolean }> {
  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const item = new Image();
      item.onload = () => resolve(item);
      item.onerror = () => reject(new Error('Não foi possível ler esta imagem.'));
      item.src = url;
    });
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (width === 0 || height === 0 || width > MAX_SIDE || height > MAX_SIDE) return { width, height, transparent: false };
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return { width, height, transparent: false };
    context.drawImage(image, 0, 0);
    const corners = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]];
    return { width, height, transparent: corners.some(([x, y]) => context.getImageData(x, y, 1, 1).data[3] < 250) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function alreadyExists(error: unknown): boolean {
  const info = error as { statusCode?: string | number; status?: number; message?: string } | null;
  return String(info?.statusCode ?? info?.status ?? '') === '409' || /already exists|duplicate/i.test(info?.message ?? '');
}

/** Guarda a imagem na área protegida. Com `overwrite` falso, nunca substitui uma assinatura que já está lá. */
async function store(slot: SignatureSlot, blob: Blob, overwrite: boolean): Promise<void> {
  if (blob.type !== 'image/png') throw new Error('A assinatura precisa ser uma imagem PNG.');
  if (blob.size > MAX_BYTES) throw new Error('A imagem deve ter no máximo 1 MB.');
  const info = await inspect(blob);
  if (info.width > MAX_SIDE || info.height > MAX_SIDE) throw new Error(`A imagem é grande demais: use no máximo ${MAX_SIDE} pixels de largura e de altura.`);
  if (!info.transparent) throw new Error('Use uma imagem PNG com fundo transparente.');
  const { error } = await supabase.storage.from(BUCKET).upload(SLOTS[slot].file, blob, { upsert: overwrite, contentType: 'image/png', cacheControl: '0' });
  clearSignatureCache();
  if (error && !(!overwrite && alreadyExists(error))) {
    throw new Error('Não foi possível guardar a assinatura. Confira se a atualização do banco de 28/12/2026 foi aplicada e se o seu usuário é administrador geral.');
  }
}

/** Troca a assinatura por uma imagem nova, guardada na área protegida. */
export function uploadSignature(slot: SignatureSlot, file: File): Promise<void> {
  return store(slot, file, true);
}

/**
 * Copia para a área protegida a assinatura que hoje está na pasta pública do
 * site. Se já houver uma assinatura guardada lá (por exemplo, trocada em outro
 * aparelho), ela é mantida: a cópia antiga nunca passa por cima.
 */
export async function protectCurrentSignature(slot: SignatureSlot): Promise<void> {
  const response = await fetch(assetUrl(SLOTS[slot].legacy), { cache: 'no-store' });
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('image/png')) throw new Error('O arquivo atual da assinatura não foi encontrado. Envie a imagem pelo botão "Trocar imagem".');
  const blob = await response.blob();
  await store(slot, blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' }), false);
}
