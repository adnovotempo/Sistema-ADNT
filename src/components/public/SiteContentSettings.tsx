import { useEffect, useState } from "react";
import { SitePhotoInput } from "@/components/public/SitePhotoInput";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useCongregation } from "@/hooks/useCongregation";
import { WEEKDAY_LABELS } from "@/types/ensino";
import { formatCongregationLabel } from "@/utils/format";
import { supabase } from "@/lib/supabase";
import {
  getSiteContentForEditing,
  isValidFixedService,
  youtubeId,
  imageUrl,
  MAX_FIXED_SERVICES,
  type FixedService,
  type SiteContent,
} from "@/services/siteContent";
import { useToast } from "@/hooks/useToast";
export function SiteContentSettings() {
  const [site, setSite] = useState<SiteContent | null>(null);
  // Falso enquanto o banco não tiver a coluna dos cultos fixos.
  const [hasFixedServices, setHasFixedServices] = useState(true);
  const { congregacoes } = useCongregation();
  const [error, setError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  useEffect(() => {
    let active = true;
    getSiteContentForEditing()
      .then((result) => {
        if (!active) return;
        setSite(result.site);
        setHasFixedServices(result.hasFixedServices);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const save = async () => {
    if (!site || uploading || saving) return;
    if (
      !site.titulo.trim() ||
      (site.live_url && !youtubeId(site.live_url)) ||
      [...site.videos, ...site.missoes_videos].some((v) => !youtubeId(v.url) || !v.titulo.trim()) ||
      (site.imagem_capa && !imageUrl(site.imagem_capa)) ||
      [...site.fotos, ...site.missoes_fotos].some((f) => !imageUrl(f.url) || !f.titulo.trim())
    ) {
      showToast(
        "Preencha os títulos, use links de vídeo do YouTube e endereços HTTPS para as imagens.",
        "error",
      );
      return;
    }
    if (hasFixedServices && site.cultos_fixos.some((item) => !isValidFixedService(item))) {
      showToast("Nos cultos fixos, informe o dia, o horário e o nome de cada culto.", "error");
      return;
    }
    setSaving(true);
    try {
      // Sem a coluna no banco, publica o restante e deixa os cultos fixos de fora.
      const { cultos_fixos: fixos, ...semCultos } = site;
      const payload = hasFixedServices ? { ...semCultos, cultos_fixos: fixos.map((item) => ({ ...item, titulo: item.titulo.trim() })) } : semCultos;
      const { error: e } = await supabase.from("site_conteudo").update(payload).eq("id", true).select("id").single();
      if (e) throw e;
      showToast("Conteúdo publicado no site.", "success");
    } catch {
      showToast("Não foi possível publicar. Confira sua permissão e a atualização do conteúdo público.", "error");
    } finally { setSaving(false); }

  };
  return (
    <Card className="mt-7 p-5 sm:p-7">
      <h2 className="text-xl font-bold">Site público · cultos, fotos e vídeos</h2>
      <p className="my-4 text-sm text-surface-600">
        Envie fotos oficiais pelo computador ou celular. As imagens serão públicas. Os
        vídeos permanecem no YouTube. O link da transmissão deve ser atualizado
        a cada culto; a incorporação precisa estar permitida no YouTube.
      </p>
      {error ? (
        <p role="alert">
          Aplique a atualização de conteúdo público para habilitar o editor.
        </p>
      ) : !site ? (
        <p>Carregando…</p>
      ) : (
        <fieldset disabled={uploading || saving} className="min-w-0">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Título da página inicial"
              value={site.titulo}
              onChange={(e) => setSite({ ...site, titulo: e.target.value })}
            />
            <SitePhotoInput label="Foto principal" value={site.imagem_capa} onBusy={setUploading} onChange={url => setSite(current => current ? { ...current, imagem_capa: url } : current)} />
            <Textarea
              label="Apresentação"
              value={site.descricao}
              onChange={(e) => setSite({ ...site, descricao: e.target.value })}
            />
            <Input
              label="Link do culto / transmissão no YouTube"
              value={site.live_url}
              onChange={(e) => setSite({ ...site, live_url: e.target.value })}
            />
          </div>
          <section className="mt-6">
            <h3 className="font-bold">Cultos fixos da semana</h3>
            <p className="mt-1 text-sm text-surface-600">Aparecem sempre na Agenda e na página inicial do site, mesmo quando não há evento cadastrado.</p>
            {!hasFixedServices ? (
              <p role="status" className="mt-3 rounded-xl border border-warning-200 bg-warning-50 p-3 text-sm text-warning-900">Para cadastrar os cultos fixos, aplique antes a atualização do banco de 28/12/2026. O restante do conteúdo pode ser publicado normalmente.</p>
            ) : (
              <>
                {site.cultos_fixos.map((item, i) => {
                  const change = (patch: Partial<FixedService>) => setSite({ ...site, cultos_fixos: site.cultos_fixos.map((current, j) => (j === i ? { ...current, ...patch } : current)) });
                  return (
                    <div key={i} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[11rem_8rem_1fr_13rem_auto] lg:items-end">
                      <Select label="Dia" value={String(item.dia)} onChange={(e) => change({ dia: Number(e.target.value) })}>
                        {Object.entries(WEEKDAY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </Select>
                      <Input label="Horário" type="time" value={item.hora} onChange={(e) => change({ hora: e.target.value })} />
                      <Input label="Nome do culto" placeholder="Ex.: Culto da Família" maxLength={80} value={item.titulo} onChange={(e) => change({ titulo: e.target.value })} />
                      <Select label="Congregação" value={item.congregacao_id ?? ""} onChange={(e) => change({ congregacao_id: e.target.value || null })}>
                        <option value="">Todas</option>
                        {congregacoes.map((congregacao) => <option key={congregacao.id} value={congregacao.id}>{formatCongregationLabel(congregacao.nome_curto, congregacao.nome)}</option>)}
                      </Select>
                      <Button variant="ghost" onClick={() => setSite({ ...site, cultos_fixos: site.cultos_fixos.filter((_, j) => j !== i) })}>Remover</Button>
                    </div>
                  );
                })}
                <Button className="mt-3" variant="outline" disabled={site.cultos_fixos.length >= MAX_FIXED_SERVICES} onClick={() => setSite({ ...site, cultos_fixos: [...site.cultos_fixos, { dia: 0, hora: "19:00", titulo: "", congregacao_id: null }] })}>Adicionar culto</Button>
              </>
            )}
          </section>
          {(["videos", "fotos", "missoes_videos", "missoes_fotos"] as const).map((key) => (
            <section key={key} className="mt-6">
              <h3 className="font-bold">
                {{ videos: "Vídeos da página inicial", fotos: "Fotos da página inicial", missoes_videos: "Missões · vídeos de Moçambique", missoes_fotos: "Missões · fotos de Moçambique" }[key]}
              </h3>
              {site[key].map((v, i) => (
                <div
                  key={i}
                  className="mt-3 grid gap-3 sm:grid-cols-[1fr_2fr_auto]"
                >
                  <Input
                    label="Título / descrição"
                    value={v.titulo}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        [key]: site[key].map((x, j) =>
                          j === i ? { ...x, titulo: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  {key.includes("fotos") ? <SitePhotoInput label={`Foto ${i + 1} · ${key === 'missoes_fotos' ? 'Missões' : 'Página inicial'}`} value={v.url} onBusy={setUploading} onChange={url => setSite(current => current ? { ...current, [key]: current[key].map((item, index) => index === i ? { ...item, url } : item) } : current)} /> : (
                  <Input
                    label="Link"
                    value={v.url}
                    onChange={(e) =>
                      setSite({
                        ...site,
                        [key]: site[key].map((x, j) =>
                          j === i ? { ...x, url: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  )}
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setSite({
                        ...site,
                        [key]: site[key].filter((_, j) => i !== j),
                      })
                    }
                  >
                    Remover
                  </Button>
                </div>
              ))}
              <Button
                className="mt-3"
                variant="outline"
                disabled={site[key].length >= 12}
                onClick={() =>
                  setSite({
                    ...site,
                    [key]: [...site[key], { titulo: "", url: "" }],
                  })
                }
              >
                Adicionar {key.includes("videos") ? "vídeo" : "foto"}
              </Button>
            </section>
          ))}
          <Button className="mt-6" loading={saving} onClick={() => void save()}>
            Publicar conteúdo
          </Button>
        </fieldset>
      )}
    </Card>
  );
}
