import { jsPDF } from 'jspdf';
import { criarUrlFotoPessoa } from '@/services/pessoaFotos';
import type { MemberCard } from '@/types/membership';
import { renderCardFaces } from '@/utils/memberCardRenderer';

export const cardCode = (number: number) => `ADNT-${String(number).padStart(6, '0')}`;

// Tamanho de cartão de crédito (ISO/IEC 7810 ID-1), em milímetros.
const WIDTH = 85.6, HEIGHT = 53.98;

async function faces(card: MemberCard): Promise<string[]> {
  const photo = card.pessoa?.foto_url ? await criarUrlFotoPessoa(card.pessoa.foto_url) : null;
  return renderCardFaces(card, photo);
}

/** Folhas A4 com até 10 cartões, frente e verso espelhados para impressão duplex. */
export async function downloadCardsA4(cards: MemberCard[], fileName = 'cartoes-A4-frente-verso.pdf'): Promise<void> {
  const all: string[][] = [];
  for (const card of cards) all.push(await faces(card));
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  for (let start = 0; start < all.length; start += 10) {
    for (let side = 0; side < 2; side += 1) {
      if (start || side) pdf.addPage('a4', 'portrait');
      all.slice(start, start + 10).forEach((pair, index) => {
        // Mirror the columns on the back for portrait long-edge duplex.
        const column = side ? 1 - index % 2 : index % 2;
        const x = 15.4 + column * 93.6;
        const y = 9.55 + Math.floor(index / 2) * 55.98;
        pdf.addImage(pair[side], 'PNG', x, y, WIDTH, HEIGHT);
        pdf.setDrawColor(200); pdf.setLineWidth(0.1); pdf.rect(x, y, WIDTH, HEIGHT);
      });
    }
  }
  pdf.save(fileName);
}

/** PDF de um cartão: duas páginas no tamanho real. */
export async function downloadCardPdf(card: MemberCard): Promise<void> {
  const pair = await faces(card);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [WIDTH, HEIGHT] });
  pdf.addImage(pair[0], 'PNG', 0, 0, WIDTH, HEIGHT);
  pdf.addPage([WIDTH, HEIGHT], 'landscape');
  pdf.addImage(pair[1], 'PNG', 0, 0, WIDTH, HEIGHT);
  pdf.save(`cartao-${cardCode(card.numero)}.pdf`);
}

export async function downloadCardFace(card: MemberCard, side: 'front' | 'back'): Promise<void> {
  const pair = await faces(card);
  const link = document.createElement('a');
  link.href = pair[side === 'front' ? 0 : 1];
  link.download = `cartao-${side === 'front' ? 'frente' : 'verso'}-${cardCode(card.numero)}.png`;
  link.click();
}
