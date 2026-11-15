import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type { GeneratedDocumentData } from '@/types/documentGeneration';
import { GENERATED_DOCUMENT_LABELS } from '@/types/documentGeneration';

export function generatedDocumentFilename(data: GeneratedDocumentData) {
  const safe = `${GENERATED_DOCUMENT_LABELS[data.kind]}-${data.name}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/-+/g, '-').slice(0, 180);
  return safe.toLowerCase();
}
export async function buildGeneratedDocumentFile(source: HTMLElement, data: GeneratedDocumentData, format: 'pdf' | 'png'): Promise<File> {
  // Wait for the rendered signatures before cloning, including a very fast click.
  const deadline = performance.now() + 5000;
  while (source.querySelector('[data-signature-ready="false"]')) {
    if (performance.now() > deadline) throw new Error('As assinaturas ainda não carregaram. Aguarde e tente novamente.');
    await new Promise(resolve => window.setTimeout(resolve, 50));
  }
  const portrait = data.kind === 'ficha';
  const width = portrait ? 794 : 1123;
  const height = portrait ? 1123 : 794;
  const host = document.createElement('div');
  host.style.cssText = `position:absolute;left:-30000px;top:0;width:${width}px;pointer-events:none;background:white;`;
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  host.append(clone); document.body.append(host);
  try {
    await Promise.all([document.fonts.load('400 70px DocumentScript'), document.fonts.load('400 22px DocumentSerif'), document.fonts.load('600 30px DocumentSerif')]);
    await document.fonts.ready;
    await Promise.all([...clone.querySelectorAll('img')].map(async img => { try { await img.decode(); } catch { throw new Error('Uma imagem do documento não carregou. Aguarde e tente novamente.'); } }));
    // html2canvas does not reproduce object-fit reliably. Rasterize each contain
    // image into its layout box before capture, preserving the original aspect ratio.
    // This affects only the detached export clone; official source assets stay intact.
    for (const img of clone.querySelectorAll<HTMLImageElement>('img')) {
      if (getComputedStyle(img).objectFit !== 'contain') continue;
      const box = img.getBoundingClientRect();
      if (!box.width || !box.height || !img.naturalWidth || !img.naturalHeight) continue;
      const fitted = document.createElement('canvas');
      fitted.width = Math.max(1, Math.round(box.width * 3));
      fitted.height = Math.max(1, Math.round(box.height * 3));
      const ctx = fitted.getContext('2d');
      if (!ctx) throw new Error('Não foi possível preparar as imagens do certificado.');
      const ratio = Math.min(fitted.width / img.naturalWidth, fitted.height / img.naturalHeight);
      const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
      ctx.drawImage(img, (fitted.width - w) / 2, (fitted.height - h) / 2, w, h);
      img.src = fitted.toDataURL('image/png');
      img.style.objectFit = 'fill';
      await img.decode();
    }
    for (const element of clone.querySelectorAll<HTMLElement>('.certificate-name,.child-parents')) if (element.scrollHeight>element.clientHeight+2 || element.scrollWidth>element.clientWidth+2) throw new Error('O nome é muito extenso para o modelo. Revise antes de exportar.');
    const footer = clone.querySelector(portrait ? '.member-doc-footer' : '.certificate-location');
    const lastContent = clone.querySelector(portrait ? '.member-grid:last-of-type' : '.certificate-copy');
    if (footer && lastContent && lastContent.getBoundingClientRect().bottom > footer.getBoundingClientRect().top - 8) throw new Error('O conteúdo está muito extenso para este modelo. Revise os nomes ou as informações antes de exportar.');
    const canvas = await html2canvas(clone, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 1280, scrollX: 0, scrollY: 0, width, height });
    if (format === 'png') {
      const blob = await new Promise<Blob>((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Não foi possível gerar a imagem.')), 'image/png'));
      return new File([blob], `${generatedDocumentFilename(data)}.png`, {type:'image/png'});
    }
    const pdf = new jsPDF({ orientation: portrait ? 'portrait' : 'landscape', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: `${GENERATED_DOCUMENT_LABELS[data.kind]} - ${data.name}`, author: 'AD Novo Tempo' });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
    return new File([pdf.output('blob')], `${generatedDocumentFilename(data)}.pdf`, {type:'application/pdf'});
  } finally { host.remove(); }
}
export function downloadGeneratedDocument(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a'); anchor.href=url; anchor.download=file.name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
