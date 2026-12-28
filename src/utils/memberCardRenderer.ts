import { assetUrl } from '@/lib/appPaths';
import { loadSignature } from '@/services/assinaturas';
import type { MemberCard } from '@/types/membership';
import { formatCongregationLabel } from '@/utils/format';

const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const LOGO_PATH = assetUrl('/Logo_AD_Novo_Tempo_transparente.png');

const WIDTH = 1011;
const HEIGHT = 638;
const RADIUS = 44;
const FONT = '"Plus Jakarta Sans Variable", "Inter Variable", "Segoe UI", Arial, sans-serif';
const TEXT_FONT = '"Inter Variable", "Segoe UI", Arial, sans-serif';
const INK = '#171a20';
const MUTED = '#6b7280';
const ORANGE = '#ec5727';
const ORANGE_DARK = '#b62e10';

const cardCode = (number: number) => `ADNT-${String(number).padStart(6, '0')}`;
const valueOrDash = (value: string | null | undefined) => value?.trim() || '—';
const formatDate = (value: string | null | undefined) => value ? date.format(new Date(`${value}T00:00:00Z`)) : '—';
const formatSex = (value: string | null | undefined) => value === 'masculino' ? 'Masculino' : value === 'feminino' ? 'Feminino' : valueOrDash(value);
const personOffices = (card: MemberCard) => {
  const offices = [...(card.pessoa?.cargos_eclesiasticos ?? []), ...(card.pessoa?.cargos_administrativos ?? [])];
  return offices.length > 0 ? offices.join(' · ') : 'Membro';
};
const personAddress = (card: MemberCard) => [
  card.pessoa?.endereco, card.pessoa?.numero, card.pessoa?.complemento,
  card.pessoa?.bairro, card.pessoa?.cidade, card.pessoa?.estado,
].filter(Boolean).join(', ') || '—';
const congregationName = (card: MemberCard) => card.congregacao
  ? formatCongregationLabel(card.congregacao.nome_curto, card.congregacao.nome)
  : 'AD Novo Tempo';

/** Frente e verso em PNG com cantos arredondados (fundo transparente). */
export async function renderCardFaces(card: MemberCard, photoUrl: string | null): Promise<string[]> {
  await Promise.all([document.fonts.load(`800 40px ${FONT}`), document.fonts.load(`600 20px ${TEXT_FONT}`)]).catch(() => undefined);
  return Promise.all([false, true].map(async (back) => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponível');
    context.save();
    roundRect(context, 0, 0, WIDTH, HEIGHT, RADIUS);
    context.clip();
    if (back) await drawBack(context, card);
    else await drawFront(context, card, photoUrl);
    context.restore();
    return canvas.toDataURL('image/png');
  }));
}

async function drawHeader(context: CanvasRenderingContext2D, height: number, title: string, subtitle: string) {
  context.fillStyle = INK;
  context.fillRect(0, 0, WIDTH, height);
  const glow = context.createRadialGradient(WIDTH - 80, -40, 0, WIDTH - 80, -40, 520);
  glow.addColorStop(0, 'rgba(236,87,39,0.55)');
  glow.addColorStop(1, 'rgba(236,87,39,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, height);
  await drawImage(context, LOGO_PATH, 52, (height - 92) / 2, 80, 92, false, true);
  context.fillStyle = '#ffffff';
  context.font = `800 27px ${FONT}`;
  fitText(context, title, 156, height / 2 - 4, 720);
  context.fillStyle = '#f69d75';
  context.font = `700 14px ${TEXT_FONT}`;
  letterSpaced(context, subtitle.toUpperCase(), 156, height / 2 + 28, 1.6, 720);
}

function drawFooterStripe(context: CanvasRenderingContext2D) {
  const stripe = context.createLinearGradient(0, 0, WIDTH, 0);
  stripe.addColorStop(0, ORANGE_DARK);
  stripe.addColorStop(0.55, ORANGE);
  stripe.addColorStop(1, '#ffa84a');
  context.fillStyle = stripe;
  context.fillRect(0, HEIGHT - 14, WIDTH, 14);
}

async function drawFront(context: CanvasRenderingContext2D, card: MemberCard, photoUrl: string | null) {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  await drawHeader(context, 150, 'Assembleia de Deus Novo Tempo', `Cartão de membro · ${congregationName(card)}`);

  // Foto com cantos arredondados.
  const photo = { x: 752, y: 190, w: 206, h: 262 };
  context.save();
  roundRect(context, photo.x, photo.y, photo.w, photo.h, 26);
  context.fillStyle = '#f1f3f5';
  context.fill();
  context.clip();
  if (photoUrl) await drawImage(context, photoUrl, photo.x, photo.y, photo.w, photo.h, true);
  else {
    context.fillStyle = '#aab2bb';
    context.font = `600 18px ${TEXT_FONT}`;
    centerText(context, 'Sem foto', photo.x, photo.y + photo.h / 2 + 6, photo.w);
  }
  context.restore();
  context.lineWidth = 4;
  context.strokeStyle = ORANGE;
  roundRect(context, photo.x - 2, photo.y - 2, photo.w + 4, photo.h + 4, 28);
  context.stroke();

  field(context, 'Nome completo', card.pessoa?.nome_completo ?? 'Membro da AD Novo Tempo', 56, 196, 650, 74, 34);
  field(context, 'Nascimento', formatDate(card.pessoa?.data_nascimento), 56, 300, 300, 46, 26);
  field(context, 'Sexo', formatSex(card.pessoa?.sexo), 390, 300, 300, 46, 26);
  field(context, 'Cargo(s)', personOffices(card), 56, 384, 650, 72, 24);

  // Código em destaque.
  context.fillStyle = INK;
  roundRect(context, 752, 478, 206, 64, 18);
  context.fill();
  context.fillStyle = '#f69d75';
  context.font = `700 12px ${TEXT_FONT}`;
  letterSpaced(context, 'REGISTRO', 772, 500, 1.4, 170);
  context.fillStyle = '#ffffff';
  context.font = `800 24px ${FONT}`;
  fitText(context, cardCode(card.numero), 772, 530, 170);

  context.fillStyle = MUTED;
  context.font = `600 15px ${TEXT_FONT}`;
  context.fillText(`Válido até ${formatDate(card.valido_ate)}`, 56, 534);
  context.fillStyle = ORANGE_DARK;
  context.font = `700 15px ${TEXT_FONT}`;
  context.fillText('Documento de identificação eclesiástica', 56, 584);
  drawFooterStripe(context);
}

async function drawBack(context: CanvasRenderingContext2D, card: MemberCard) {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  await drawHeader(context, 118, 'Dados do membro', `${cardCode(card.numero)} · ${congregationName(card)}`);

  field(context, 'Endereço', personAddress(card), 56, 146, 900, 50, 22);
  field(context, 'E-mail', valueOrDash(card.pessoa?.email), 56, 218, 560, 44, 22);
  field(context, 'Telefone', valueOrDash(card.pessoa?.whatsapp || card.pessoa?.telefone), 650, 218, 306, 44, 22);
  field(context, 'RG', valueOrDash(card.pessoa?.rg), 56, 284, 270, 44, 22);
  field(context, 'CPF', valueOrDash(card.pessoa?.cpf), 360, 284, 290, 44, 22);
  field(context, 'Batismo', card.pessoa?.batizado_aguas ? formatDate(card.pessoa.data_batismo) : 'Não informado', 686, 284, 270, 44, 22);
  field(context, 'Emissão', formatDate(card.emitido_em), 56, 350, 270, 44, 22);
  field(context, 'Validade', formatDate(card.valido_ate), 360, 350, 290, 44, 22);

  context.strokeStyle = '#e5e8eb';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(56, 424);
  context.lineTo(WIDTH - 56, 424);
  context.stroke();

  // As assinaturas vêm da área protegida (só para quem está logado).
  const [pastorSignature, secretarySignature] = await Promise.all([loadSignature('pastor'), loadSignature('secretario-cartao')]);
  await drawImage(context, pastorSignature, 96, 438, 320, 82);
  await drawImage(context, secretarySignature, 596, 438, 320, 82);
  signature(context, 'Pr. Claudomiro Santos Silva', 'Pastor Presidente', 96, 534, 320);
  signature(context, 'Guilherme Santos Silva', 'Secretário-Geral', 596, 534, 320);
  drawFooterStripe(context);
}

/** Rótulo pequeno e valor em destaque, sem caixa; reduz a fonte só se precisar. */
function field(context: CanvasRenderingContext2D, label: string, value: string, x: number, y: number, width: number, height: number, size: number) {
  context.fillStyle = MUTED;
  context.font = `700 12px ${TEXT_FONT}`;
  letterSpaced(context, label.toUpperCase(), x, y + 12, 1.3, width);
  context.fillStyle = INK;
  let fontSize = size;
  let lines: string[] = [];
  for (; fontSize >= 10; fontSize--) {
    context.font = `700 ${fontSize}px ${FONT}`;
    lines = wrap(context, value, width);
    if (lines.length * fontSize * 1.18 <= height) break;
  }
  lines.forEach((line, index) => context.fillText(line, x, y + 22 + fontSize + index * fontSize * 1.18));
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const last = lines.length - 1;
    const candidate = lines[last] ? `${lines[last]} ${word}` : word;
    if (context.measureText(candidate).width <= width) lines[last] = candidate;
    else if (context.measureText(word).width <= width) lines.push(word);
    else {
      if (lines[last]) lines.push('');
      for (const char of word) {
        const index = lines.length - 1;
        if (context.measureText(lines[index] + char).width > width) lines.push(char);
        else lines[index] += char;
      }
    }
  }
  return lines;
}

function signature(context: CanvasRenderingContext2D, name: string, role: string, x: number, y: number, width: number) {
  context.strokeStyle = '#aab2bb';
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + width, y);
  context.stroke();
  context.fillStyle = INK;
  context.font = `700 15px ${FONT}`;
  centerText(context, name, x, y + 22, width);
  context.fillStyle = MUTED;
  context.font = `700 11px ${TEXT_FONT}`;
  centerText(context, role.toUpperCase(), x, y + 40, width);
}

function letterSpaced(context: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, maxWidth: number) {
  const support = context as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in support) {
    const previous = support.letterSpacing;
    support.letterSpacing = `${spacing}px`;
    context.fillText(text, x, y, maxWidth);
    support.letterSpacing = previous ?? '0px';
  } else context.fillText(text, x, y, maxWidth);
}

function fitText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number) {
  context.fillText(text, x, y, maxWidth);
}

function centerText(context: CanvasRenderingContext2D, text: string, x: number, y: number, width: number) {
  const textWidth = context.measureText(text).width;
  context.fillText(text, x + Math.max(0, (width - textWidth) / 2), y, width);
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

async function drawImage(context: CanvasRenderingContext2D, src: string, x: number, y: number, width: number, height: number, cover = false, white = false) {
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
    context.save();
    if (white) context.filter = 'brightness(0) invert(1)';
    if (cover) {
      const sourceWidth = width / scale;
      const sourceHeight = height / scale;
      context.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2, sourceWidth, sourceHeight, x, y, width, height);
    } else {
      const renderedWidth = image.naturalWidth * scale;
      const renderedHeight = image.naturalHeight * scale;
      context.drawImage(image, x + (width - renderedWidth) / 2, y + (height - renderedHeight) / 2, renderedWidth, renderedHeight);
    }
    context.restore();
  } catch {
    // Imagens auxiliares não impedem a exportação dos dados do cartão.
  }
}
