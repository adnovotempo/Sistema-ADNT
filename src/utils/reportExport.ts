import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

// Capture only a detached report at a stable desktop width, never the app shell.
export async function exportReport(target: string, filename: string, format: 'pdf' | 'png' | 'jpg', landscape: boolean, width: number) {
  const source = document.getElementById(target);
  if (!source) throw new Error('O relatório ainda não está disponível.');
  const host = document.createElement('div');
  host.style.cssText = `position:absolute;left:-30000px;top:0;width:${width}px;background:white;pointer-events:none;`;
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.style.cssText += `;width:100%;max-width:none;margin:0;padding:${target === 'tithers-report' ? 0 : 24}px;box-shadow:none;background:white;`;
  clone.querySelectorAll('[data-export-hide],button,script').forEach(el => el.remove());
  clone.querySelectorAll<HTMLElement>('*').forEach(el => {
    if (el.classList.contains('print:hidden')) el.remove();
    if (el.classList.contains('overflow-x-auto') || el.classList.contains('overflow-auto')) { el.style.overflow = 'visible'; el.style.maxHeight = 'none'; }
  });
  host.append(clone);
  document.body.append(host);
  try {
    await document.fonts.ready;
    await Promise.all(Array.from(clone.querySelectorAll('img')).map(async img => {
      try {
        await img.decode();
        const filter = getComputedStyle(img).filter;
        if (filter !== 'none') {
          const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
          const ctx = c.getContext('2d');
          if (ctx) { ctx.filter = filter; ctx.drawImage(img,0,0); img.src = c.toDataURL('image/png'); img.style.filter = 'none'; await img.decode(); }
        }
      } catch { throw new Error('Uma imagem do relatório não carregou. Aguarde e tente novamente.'); }
    }));
    const height = Math.ceil(clone.getBoundingClientRect().height);
    const scale = Math.min(2, 16000 / height, Math.sqrt(40000000 / (width * height)));
    if (scale < 0.6) throw new Error('Este relatório é muito extenso para uma imagem. Reduza o período ou filtre uma classe/congregação.');
    const origin = clone.getBoundingClientRect().top;
    const blocks = Array.from(clone.querySelectorAll('tr,li,h1,h2,h3,[data-report-row]')).map(el => {
      const b = el.getBoundingClientRect();
      return { top: Math.floor((b.top - origin) * scale), bottom: Math.ceil((b.bottom - origin) * scale) };
    });
    const canvas = await html2canvas(clone, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: width, scrollX: 0, scrollY: 0 });
    if (format !== 'pdf') {
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível gerar a imagem.')), format === 'jpg' ? 'image/jpeg' : 'image/png', 0.95));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `${filename}.${format}`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return;
    }
    const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: filename, author: 'AD Novo Tempo' });
    const margin = 10, usableWidth = pdf.internal.pageSize.getWidth() - margin * 2;
    const pixelsPerMm = canvas.width / usableWidth;
    const pageHeight = Math.floor((pdf.internal.pageSize.getHeight() - margin * 2) * pixelsPerMm);
    let y = 0, page = 0;
    while (y < canvas.height) {
      let end = Math.min(y + pageHeight, canvas.height);
      // Keep table rows and names whole at page boundaries, including grid columns.
      let moved = true;
      while (moved) {
        moved = false;
        for (const block of blocks) if (block.top > y + 2 && block.top < end - 2 && block.bottom > end + 2) { end = block.top; moved = true; }
      }
      if (end <= y) end = Math.min(y + pageHeight, canvas.height);
      const slice = document.createElement('canvas'); slice.width = canvas.width; slice.height = end - y;
      const ctx = slice.getContext('2d'); if (!ctx) throw new Error('Seu navegador não conseguiu gerar o PDF.');
      ctx.drawImage(canvas, 0, y, canvas.width, end - y, 0, 0, canvas.width, end - y);
      if (page++) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, usableWidth, slice.height / pixelsPerMm);
      y = end;
    }
    pdf.save(`${filename}.pdf`);
  } finally { host.remove(); }
}
