import { jsPDF } from 'jspdf';

const load = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Não foi possível ler o cartão.'));
  image.src = url;
});

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** PDF com uma página por face, no tamanho padrão de cartão (85,6 × 54 mm). */
export async function downloadCardPdf(faces: string[], name: string) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [85.6, 53.98], compress: true });
  for (const [index, face] of faces.entries()) {
    if (index) pdf.addPage([85.6, 53.98], 'landscape');
    const image = await load(face);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d')!;
    // Cantos transparentes ficariam pretos no JPEG do PDF.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 85.6, 53.98);
  }
  save(pdf.output('blob'), `${name}.pdf`);
}

/** JPG com frente e verso, um abaixo do outro. */
export async function downloadCardJpg(faces: string[], name: string) {
  const images = await Promise.all(faces.map(load));
  const gap = 48;
  const width = Math.max(...images.map((image) => image.naturalWidth)) + gap * 2;
  const height = images.reduce((sum, image) => sum + image.naturalHeight, 0) + gap * (images.length + 1);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, width, height);
  let y = gap;
  for (const image of images) { context.drawImage(image, (width - image.naturalWidth) / 2, y); y += image.naturalHeight + gap; }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Não foi possível criar a imagem.');
  save(blob, `${name}.jpg`);
}
