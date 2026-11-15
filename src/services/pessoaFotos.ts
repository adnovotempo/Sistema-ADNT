import { supabase } from '@/lib/supabase';

const PESSOAS_FOTOS_BUCKET = 'pessoas-fotos';
export const MAX_FOTO_PESSOA_BYTES = 5 * 1024 * 1024;
export const MAX_FOTO_ORIGINAL_BYTES = 30 * 1024 * 1024;
export const MAX_FOTO_PESSOA_DIMENSION = 1000;
export const FOTO_PESSOA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function validarFotoPessoa(file: File): string | null {
  if (!FOTO_PESSOA_MIME_TYPES.includes(file.type as typeof FOTO_PESSOA_MIME_TYPES[number])) {
    return 'Selecione uma imagem JPG, PNG ou WebP.';
  }
  if (file.size > MAX_FOTO_ORIGINAL_BYTES) return 'A imagem original deve ter no máximo 30 MB.';
  return null;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      };
    } catch {
      // Alguns navegadores reconhecem o arquivo no elemento img, mas não no ImageBitmap.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      element.src = objectUrl;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('Não foi possível preparar a foto.')),
      'image/jpeg',
      0.86,
    );
  });
}

export async function processarFotoPessoa(file: File): Promise<File> {
  const validationError = validarFotoPessoa(file);
  if (validationError) throw new Error(validationError);

  const decoded = await decodeImage(file);
  try {
    if (!decoded.width || !decoded.height) throw new Error('A imagem selecionada não possui dimensões válidas.');

    const scale = Math.min(1, MAX_FOTO_PESSOA_DIMENSION / Math.max(decoded.width, decoded.height));
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Seu navegador não conseguiu preparar a imagem.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(decoded.source, 0, 0, width, height);

    const blob = await canvasToBlob(canvas);
    if (blob.size > MAX_FOTO_PESSOA_BYTES) throw new Error('A foto continuou muito grande após o processamento. Selecione outra imagem.');

    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80) || 'foto-pessoa';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } finally {
    decoded.dispose();
  }
}

export async function uploadFotoPessoa(file: File, congregacaoId: string): Promise<string> {
  const extension = EXTENSIONS[file.type];
  if (!extension) throw new Error('Formato de imagem não permitido.');

  const path = `${congregacaoId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(PESSOAS_FOTOS_BUCKET)
    .upload(path, file, { cacheControl: '3600', contentType: file.type, upsert: false });

  if (error) throw error;
  return path;
}

export async function uploadFotoPropriaPessoa(
  file: File,
  congregacaoId: string,
  pessoaId: string,
): Promise<string> {
  const extension = EXTENSIONS[file.type];
  if (!extension) throw new Error('Formato de imagem não permitido.');
  const path = `${congregacaoId}/membros/${pessoaId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(PESSOAS_FOTOS_BUCKET)
    .upload(path, file, { cacheControl: '3600', contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

export async function criarUrlFotoPessoa(path: string): Promise<string> {
  if (/^https?:\/\//i.test(path)) return path;

  const { data, error } = await supabase.storage
    .from(PESSOAS_FOTOS_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}

export async function excluirFotoPessoa(path: string): Promise<void> {
  if (/^https?:\/\//i.test(path)) return;
  const { error } = await supabase.storage.from(PESSOAS_FOTOS_BUCKET).remove([path]);
  if (error) throw error;
}
