import { supabase } from "@/lib/supabase";
export interface MediaItem {
  titulo: string;
  url: string;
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
};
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
export async function getSiteContent(): Promise<SiteContent> {
  const { data, error } = await supabase
    .from("site_conteudo")
    .select("*")
    .eq("id", true)
    .single();
  if (error) throw error;
  return { ...defaultSite, ...data } as SiteContent;
}
