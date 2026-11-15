import { supabase } from '@/lib/supabase';

export async function uploadSitePhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Escolha uma foto JPG, PNG ou WebP.');
  if (file.size > 20 * 1024 * 1024) throw new Error('A foto deve ter no máximo 20 MB.');
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Não foi possível ler esta imagem. Escolha outra foto.'));
      img.src = objectUrl;
    });
    const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Seu navegador não conseguiu preparar a foto.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Não foi possível converter a foto.')), 'image/jpeg', 0.85));
    if (blob.size > 5 * 1024 * 1024) throw new Error('A foto ficou muito grande. Escolha uma imagem menor.');
    const path = `fotos/${crypto.randomUUID()}.jpg`;
    const bucket = supabase.storage.from('site-publico');
    const { error } = await bucket.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
    if (error) throw new Error('Não foi possível enviar a foto. Confira a conexão, sua permissão e se a atualização do Storage foi aplicada.');
    return bucket.getPublicUrl(path).data.publicUrl;
  } finally { URL.revokeObjectURL(objectUrl); }
}
