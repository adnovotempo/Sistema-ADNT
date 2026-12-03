import { LOGO_URL } from '@/lib/appPaths';
import type { MinistryEvent } from '@/services/ministry';

const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'America/Sao_Paulo' });
const hour = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export const eventDateLabel = (iso: string) => longDate.format(new Date(iso));
export const eventHourLabel = (iso: string) => hour.format(new Date(iso));
export const personLabel = (person: { nome_completo: string; nome_preferencial: string | null } | null) => person?.nome_preferencial?.trim() || person?.nome_completo || 'Pessoa indisponível';

function peopleByRole(event: MinistryEvent): [string, string[]][] {
  const roles = new Map<string, string[]>();
  for (const entry of event.pessoas.filter((item) => item.resposta !== 'recusado')) roles.set(entry.funcao, [...(roles.get(entry.funcao) ?? []), personLabel(entry.pessoa)]);
  return [...roles];
}

export function eventText(event: MinistryEvent, ministry: string): string {
  return [
    `*${event.titulo} · ${ministry}*`,
    `${eventDateLabel(event.inicio)}, às ${eventHourLabel(event.inicio)}${event.local ? `\n${event.local}` : ''}`,
    event.pessoas.length ? `*Equipe*\n${peopleByRole(event).map(([role, names]) => `${role}: ${names.join(', ')}`).join('\n')}` : '',
    event.musicas.length ? `*Repertório*\n${event.musicas.map((song, index) => `${index + 1}. ${song.titulo}${song.tom || song.tomOriginal ? ` (${song.tom || song.tomOriginal})` : ''}`).join('\n')}` : '',
    event.roteiro.length ? `*Roteiro*\n${event.roteiro.map((item) => `• ${item.titulo}${item.minutos ? ` · ${item.minutos} min` : ''}`).join('\n')}` : '',
    event.observacoes ?? '',
  ].filter(Boolean).join('\n\n');
}

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > width) { lines.push(line); line = word; } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Imagem 1080×1920 da escala, no formato de Stories. */
export async function eventImage(event: MinistryEvent, ministry: string): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1920;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Seu navegador não conseguiu criar a imagem.');
  const family = '"Plus Jakarta Sans Variable", "Inter Variable", sans-serif';
  await Promise.all([document.fonts.load(`800 80px ${family}`), document.fonts.load(`500 38px ${family}`)]).catch(() => undefined);
  context.fillStyle = '#171a20'; context.fillRect(0, 0, 1080, 1920);
  const glow = context.createRadialGradient(1000, 80, 0, 1000, 80, 900);
  glow.addColorStop(0, 'rgba(236,87,39,0.55)'); glow.addColorStop(1, 'rgba(236,87,39,0)');
  context.fillStyle = glow; context.fillRect(0, 0, 1080, 1920);
  try {
    const logo = new Image();
    logo.src = LOGO_URL;
    await logo.decode();
    const height = 120;
    context.filter = 'brightness(0) invert(1)';
    context.drawImage(logo, 80, 100, logo.naturalWidth / logo.naturalHeight * height, height);
    context.filter = 'none';
  } catch { /* A escala continua legível sem o logotipo. */ }

  const left = 80;
  const width = 920;
  const bottom = 1800;
  let y = 320;
  const draw = (text: string, size: number, color: string, weight: number, gap: number) => {
    context.font = `${weight} ${size}px ${family}`;
    context.fillStyle = color;
    for (const line of wrap(context, text, width)) { context.fillText(line, left, y); y += size * 1.2; }
    y += gap;
  };
  draw(ministry, 38, '#f69d75', 700, 12);
  y += 40;
  draw(event.titulo, 84, '#ffffff', 800, 8);
  draw(`${eventDateLabel(event.inicio)}, ${eventHourLabel(event.inicio)}`, 42, '#d2d7dc', 600, 0);
  if (event.local) draw(event.local, 36, '#aab2bb', 500, 0);

  const sections: [string, string[]][] = [
    ['Equipe', peopleByRole(event).map(([role, names]) => `${role}: ${names.join(', ')}`)],
    ['Repertório', event.musicas.map((song, index) => `${index + 1}. ${song.titulo}${song.tom || song.tomOriginal ? `  ·  ${song.tom || song.tomOriginal}` : ''}`)],
  ];
  // Escolhe o maior tamanho em que todo o conteúdo cabe.
  const filled = sections.filter(([, lines]) => lines.length);
  const heightFor = (size: number) => {
    context.font = `500 ${size}px ${family}`;
    return filled.reduce((sum, [, lines]) => sum + 60 + size * 1.5 + lines.reduce((total, line) => total + wrap(context, line, width).length * size * 1.2 + size * 0.35, 0), 0);
  };
  let size = 40;
  while (size > 18 && y + heightFor(size) > bottom) size -= 1;
  for (const [title, lines] of filled) {
    y += 60;
    draw(title, Math.round(size * 1.1), '#f17543', 800, size * 0.18);
    for (const line of lines) draw(line, size, '#ffffff', 500, size * 0.35);
  }
  context.font = `600 30px ${family}`;
  context.fillStyle = '#909194';
  context.fillText('AD Novo Tempo', left, 1860);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Não foi possível criar a imagem.');
  return new File([blob], `escala-${ministry.toLowerCase().replace(/\s+/g, '-')}-${event.inicio.slice(0, 10)}.png`, { type: 'image/png' });
}

export async function shareImage(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (cause) { if (cause instanceof DOMException && cause.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url; link.download = file.name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
