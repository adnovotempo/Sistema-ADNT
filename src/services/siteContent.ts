import { supabase } from "@/lib/supabase";
export interface MediaItem {
  titulo: string;
  url: string;
}
/** Culto que acontece toda semana, no mesmo dia e horário. */
export interface FixedService {
  /** 0 = domingo ... 6 = sábado. */
  dia: number;
  /** Horário local no formato HH:MM. */
  hora: string;
  titulo: string;
  /** Vazio quando vale para a igreja toda. */
  congregacao_id: string | null;
}
export interface SiteContent {
  id: boolean;
  titulo: string;
  descricao: string;
  imagem_capa: string;
  live_url: string;
  videos: MediaItem[];
  fotos: MediaItem[];
  missoes_fotos: MediaItem[];
  missoes_videos: MediaItem[];
  cultos_fixos: FixedService[];
}
export const defaultSite: SiteContent = {
  id: true,
  titulo: "Fé que acolhe. Palavra que transforma.",
  descricao:
    "Somos a Assembleia de Deus Novo Tempo. Uma comunidade reunida para adorar a Deus, conhecer sua Palavra e servir ao próximo.",
  imagem_capa: "",
  live_url: "",
  videos: [],
  fotos: [],
  missoes_fotos: [],
  missoes_videos: [],
  cultos_fixos: [],
};

export const MAX_FIXED_SERVICES = 20;
const SERVICE_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidFixedService(item: FixedService): boolean {
  return Number.isInteger(item.dia) && item.dia >= 0 && item.dia <= 6
    && typeof item.hora === 'string' && SERVICE_TIME.test(item.hora)
    && typeof item.titulo === 'string' && item.titulo.trim().length > 0;
}

/**
 * Cultos fixos prontos para exibir: descarta o que estiver incompleto e ordena
 * por dia da semana e horário. Nunca lança erro, mesmo com dado malformado.
 */
export function fixedServices(site: Pick<SiteContent, 'cultos_fixos'>): FixedService[] {
  const list: unknown[] = Array.isArray(site.cultos_fixos) ? site.cultos_fixos : [];
  return list
    .filter((item): item is FixedService => typeof item === 'object' && item !== null && isValidFixedService(item as FixedService))
    .map((item) => ({
      dia: item.dia,
      hora: item.hora,
      titulo: item.titulo.trim(),
      congregacao_id: typeof item.congregacao_id === 'string' && item.congregacao_id ? item.congregacao_id : null,
    }))
    .sort((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
}
export function youtubeId(raw: string): string | null {
  try {
    const u = new URL(raw);
    let id: string | null = null;
    if (u.protocol !== "https:") return null;
    if (u.hostname === "youtu.be") id = u.pathname.slice(1);
    else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(u.hostname)
    )
      id =
        u.searchParams.get("v") ??
        u.pathname.match(/^\/(?:embed|live|shorts)\/([^/]+)/)?.[1] ??
        null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export function imageUrl(raw: string) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? raw : "";
  } catch {
    return "";
  }
}
/** Mantém só itens que sejam objeto e acerta o tipo de cada campo, sem descartar o que está incompleto. */
function normalizeFixedServices(value: unknown): FixedService[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item))
    .map((item) => ({
      dia: typeof item.dia === 'number' && Number.isInteger(item.dia) ? item.dia : 0,
      hora: typeof item.hora === 'string' ? item.hora : '',
      titulo: typeof item.titulo === 'string' ? item.titulo : '',
      congregacao_id: typeof item.congregacao_id === 'string' && item.congregacao_id ? item.congregacao_id : null,
    }));
}

/**
 * Conteúdo do site para a tela de edição. `hasFixedServices` diz se o banco já
 * tem a coluna dos cultos fixos (atualização de 28/12/2026); sem ela, a tela
 * publica o restante normalmente e deixa os cultos de fora.
 */
export async function getSiteContentForEditing(): Promise<{ site: SiteContent; hasFixedServices: boolean }> {
  const { data, error } = await supabase
    .from("site_conteudo")
    .select("*")
    .eq("id", true)
    .single();
  if (error) throw error;
  const hasFixedServices = Object.prototype.hasOwnProperty.call(data, 'cultos_fixos');
  const site = { ...defaultSite, ...data } as SiteContent;
  site.cultos_fixos = normalizeFixedServices(site.cultos_fixos);
  return { site, hasFixedServices };
}
export async function getSiteContent(): Promise<SiteContent> {
  return (await getSiteContentForEditing()).site;
}
