import { assetUrl } from '@/lib/appPaths';
import type { MemberCard } from '@/types/membership';
import { formatCongregationLabel } from '@/utils/format';

const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const LOGO_PATH = assetUrl('/Logo_AD_Novo_Tempo_transparente.png');
const PASTOR_SIGNATURE_PATH = assetUrl('/assinatura-pastor-claudomiro.png');
const SECRETARY_SIGNATURE_PATH = assetUrl('/assinatura-secretario-guilherme.png');
const cardCode = (number: number) => `ADNT-${String(number).padStart(6, '0')}`;
const valueOrDash = (value: string | null | undefined) => value?.trim() || '—';
const formatDate = (value: string | null | undefined) => value ? date.format(new Date(`${value}T00:00:00Z`)) : '—';
const formatSex = (value: string | null | undefined) => value === 'masculino' ? 'Masculino' : value === 'feminino' ? 'Feminino' : valueOrDash(value);
const personOffices = (card: MemberCard) => {
  const offices = [...(card.pessoa?.cargos_eclesiasticos ?? []), ...(card.pessoa?.cargos_administrativos ?? [])];
  return offices.length > 0 ? offices.join(' · ') : 'Membro';
};
const personAddress = (card: MemberCard) => [
  card.pessoa?.endereco,
  card.pessoa?.numero,
  card.pessoa?.complemento,
  card.pessoa?.bairro,
  card.pessoa?.cidade,
  card.pessoa?.estado,
].filter(Boolean).join(', ') || '—';
const congregationName = (card: MemberCard) => card.congregacao
  ? formatCongregationLabel(card.congregacao.nome_curto, card.congregacao.nome)
  : 'AD Novo Tempo';

export async function renderCardFaces(card: MemberCard, photoUrl: string | null): Promise<string[]> {
  return Promise.all([false, true].map(async (back) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1011;
      canvas.height = 638;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas indisponível');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (back) await drawCardBackCanvas(context, card, 0);
      else await drawCardFrontCanvas(context, card, photoUrl, 0);
      return canvas.toDataURL('image/png');
    }));
}

async function drawCardFrontCanvas(context: CanvasRenderingContext2D, card: MemberCard, photoUrl: string | null, offsetY: number) {
  drawCardShell(context, offsetY);
  await drawImage(context, LOGO_PATH, 55, offsetY + 42, 90, 100);
  context.fillStyle = '#15181d';
  context.font = '900 24px Arial';
  drawText(context, 'IGREJA EVANGÉLICA ASSEMBLEIA DE DEUS NOVO TEMPO', 170, offsetY + 76, 740);
  context.fillStyle = '#c43f16';
  context.font = '700 13px Arial';
  drawText(context, `CARTÃO DE MEMBRO · ${congregationName(card).toUpperCase()}`, 170, offsetY + 106, 720);
  context.strokeStyle = '#e5e7eb';
  context.beginPath();
  context.moveTo(52, offsetY + 150);
  context.lineTo(959, offsetY + 150);
  context.stroke();

  drawCanvasField(context, 'NOME COMPLETO', card.pessoa?.nome_completo ?? 'Membro da AD Novo Tempo', 55, offsetY + 180, 650, 90, true);
  drawCanvasField(context, 'DATA DE NASCIMENTO', formatDate(card.pessoa?.data_nascimento), 55, offsetY + 296, 305, 80);
  drawCanvasField(context, 'SEXO', formatSex(card.pessoa?.sexo), 385, offsetY + 296, 320, 80);
  drawCanvasField(context, 'CARGO(S)', personOffices(card), 55, offsetY + 404, 650, 121);
  if (photoUrl) await drawImage(context, photoUrl, 755, offsetY + 180, 196, 254, true);
  else {
    context.fillStyle = '#f1f3f5';
    roundRect(context, 755, offsetY + 180, 196, 254, 15);
    context.fill();
    context.fillStyle = '#9ca3af';
    context.font = '16px Arial';
    context.fillText('Sem foto', 820, offsetY + 312);
  }
  drawCanvasField(context, 'REGISTRO', cardCode(card.numero), 755, offsetY + 453, 196, 72);
  context.fillStyle = '#EC5727';
  context.font = '700 15px Arial';
  context.fillText('Documento de identificação eclesiástica', 55, offsetY + 564);
}

async function drawCardBackCanvas(context: CanvasRenderingContext2D, card: MemberCard, offsetY: number) {
  drawCardShell(context, offsetY);
  context.fillStyle = '#15181d';
  context.font = '900 25px Arial';
  context.fillText('DADOS DO MEMBRO', 55, offsetY + 67);
  context.fillStyle = '#c43f16';
  context.font = '700 13px Arial';
  drawText(context, `${cardCode(card.numero)} · ${congregationName(card).toUpperCase()}`, 55, offsetY + 94, 750);
  await drawImage(context, LOGO_PATH, 875, offsetY + 34, 75, 82);
  context.strokeStyle = '#e5e7eb';
  context.beginPath();
  context.moveTo(52, offsetY + 125);
  context.lineTo(959, offsetY + 125);
  context.stroke();

  drawCanvasField(context, 'ENDEREÇO', personAddress(card), 55, offsetY + 147, 896, 58);
  drawCanvasField(context, 'E-MAIL', valueOrDash(card.pessoa?.email), 55, offsetY + 218, 896, 58);
  drawCanvasField(context, 'TELEFONE', valueOrDash(card.pessoa?.whatsapp || card.pessoa?.telefone), 55, offsetY + 289, 300, 58);
  drawCanvasField(context, 'RG', valueOrDash(card.pessoa?.rg), 375, offsetY + 289, 260, 58);
  drawCanvasField(context, 'CPF', valueOrDash(card.pessoa?.cpf), 655, offsetY + 289, 296, 58);
  drawCanvasField(context, 'EMISSÃO', formatDate(card.emitido_em), 55, offsetY + 360, 280, 58);
  drawCanvasField(context, 'VALIDADE', formatDate(card.valido_ate), 355, offsetY + 360, 280, 58);
  drawCanvasField(context, 'BATISMO', card.pessoa?.batizado_aguas ? formatDate(card.pessoa.data_batismo) : 'Não informado', 655, offsetY + 360, 296, 58);

  await drawImage(context, PASTOR_SIGNATURE_PATH, 105, offsetY + 437, 310, 78);
  await drawImage(context, SECRETARY_SIGNATURE_PATH, 596, offsetY + 437, 310, 78);
  drawCanvasSignature(context, 'Pr. Claudomiro Santos Silva', 'Pastor Presidente', 105, offsetY + 523, 310);
  drawCanvasSignature(context, 'Guilherme Santos Silva', 'Secretário-Geral', 596, offsetY + 523, 310);
}

function drawCardShell(context: CanvasRenderingContext2D, offsetY: number) {
  context.fillStyle = '#EC5727';
  roundRect(context, 0, offsetY, 1011, 638, 28);
  context.fill();
  context.fillStyle = '#ffffff';
  roundRect(context, 18, offsetY + 18, 975, 602, 22);
  context.fill();
}

function drawCanvasField(context: CanvasRenderingContext2D, label: string, value: string, x: number, y: number, width: number, height: number, prominent = false) {
  context.fillStyle = '#c43f16';
  context.font = '700 12px Arial';
  context.fillText(label, x, y + 12);
  context.fillStyle = '#f8f9fa';
  roundRect(context, x, y + 20, width, height - 20, 8);
  context.fill();
  context.strokeStyle = '#d9dde3';
  context.stroke();
  context.fillStyle = '#15181d';
  context.save();
  context.textBaseline = 'middle';
  const availableWidth = width - 28;
  const availableHeight = height - 32;
  let fontSize = prominent ? 23 : 19;
  let lines: string[] = [];
  // Wrap complete values and shrink only when necessary; never stretch text.
  for (; fontSize >= 8; fontSize--) {
    context.font = `700 ${fontSize}px Arial`;
    lines = [''];
    for (const word of value.split(/\s+/)) {
      const last = lines.length - 1;
      const candidate = lines[last] ? lines[last] + ' ' + word : word;
      if (context.measureText(candidate).width <= availableWidth) lines[last] = candidate;
      else if (context.measureText(word).width <= availableWidth) lines.push(word);
      else {
        if (lines[last]) lines.push('');
        for (const char of word) {
          const index = lines.length - 1;
          if (context.measureText(lines[index] + char).width > availableWidth) lines.push(char);
          else lines[index] += char;
        }
      }
    }
    if (lines.length * fontSize * 1.2 <= availableHeight) break;
  }
  const lineHeight = fontSize * 1.2;
  const center = y + 20 + (height - 20) / 2;
  lines.forEach((line, index) => context.fillText(line, x + 14, center + (index - (lines.length - 1) / 2) * lineHeight));
  context.restore();
}

function drawCanvasSignature(context: CanvasRenderingContext2D, name: string, role: string, x: number, y: number, width: number) {
  context.strokeStyle = '#6b7280';
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + width, y);
  context.stroke();
  context.fillStyle = '#15181d';
  context.font = '700 13px Arial';
  centerText(context, name, x, y + 19, width);
  context.fillStyle = '#6b7280';
  context.font = '700 10px Arial';
  centerText(context, role.toUpperCase(), x, y + 36, width);
}

function centerText(context: CanvasRenderingContext2D, text: string, x: number, y: number, width: number) {
  const textWidth = context.measureText(text).width;
  context.fillText(text, x + Math.max(0, (width - textWidth) / 2), y, width);
}

function drawText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number) {
  context.fillText(text, x, y, maxWidth);
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

async function drawImage(context: CanvasRenderingContext2D, src: string, x: number, y: number, width: number, height: number, cover = false) {
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const item = new Image();
      item.crossOrigin = 'anonymous';
      item.onload = () => resolve(item);
      item.onerror = reject;
      item.src = src;
    });
    const scale = cover
      ? Math.max(width / image.naturalWidth, height / image.naturalHeight)
      : Math.min(width / image.naturalWidth, height / image.naturalHeight);
    if (cover) {
      const sourceWidth = width / scale;
      const sourceHeight = height / scale;
      context.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2, sourceWidth, sourceHeight, x, y, width, height);
      return;
    }
    const renderedWidth = image.naturalWidth * scale;
    const renderedHeight = image.naturalHeight * scale;
    context.drawImage(image, x + (width - renderedWidth) / 2, y + (height - renderedHeight) / 2, renderedWidth, renderedHeight);
  } catch {
    // Imagens auxiliares não impedem a exportação dos dados do cartão.
  }
}
