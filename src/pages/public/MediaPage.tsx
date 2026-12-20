import { useEffect, useState } from "react";
import {
  getSiteContent,
  defaultSite,
  type SiteContent,
} from "@/services/siteContent";
import { YouTubePlayer } from "@/components/public/YouTubePlayer";
import { PublicPageHero } from '@/components/public/PublicPageHero';
export function MediaPage() {
  const [site, setSite] = useState<SiteContent>(defaultSite);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    getSiteContent()
      .then((s) => {
        if (active) setSite(s);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <>
      <PublicPageHero
        eyebrow="AD Novo Tempo · Vídeos"
        title="A Palavra, onde você estiver."
        description="Acompanhe nossas transmissões e reveja mensagens e momentos da igreja."
      />
      <div className="container-page space-y-14 py-14">
        {loading ? (
          <p>Carregando vídeos…</p>
        ) : error ? (
          <p role="alert">
            Os vídeos estão indisponíveis no momento. Tente novamente mais
            tarde.
          </p>
        ) : (
          <>
            {site.live_url ? (
              <section id="ao-vivo">
                <h2 className="mb-5 text-2xl font-bold">Culto e transmissão</h2>
                <YouTubePlayer
                  key={site.live_url}
                  url={site.live_url}
                  title="Transmissão da AD Novo Tempo"
                />
                <p className="mt-3 text-sm text-surface-500">
                  O player informa se a transmissão está ao vivo, agendada ou
                  encerrada.
                </p>
              </section>
            ) : (
              <section className="rounded-2xl border border-surface-200 p-8">
                <h2 className="text-xl font-bold">Acompanhe nossos cultos</h2>
                <p className="mt-2 text-surface-600">
                  A próxima transmissão será disponibilizada aqui.
                </p>
              </section>
            )}
            <section>
              <h2 className="mb-6 text-2xl font-bold">Mensagens e momentos</h2>
              {site.videos.length ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {site.videos.map((v, i) => (
                    <YouTubePlayer
                      key={v.url + i}
                      url={v.url}
                      title={v.titulo}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-surface-500">
                  Em breve, novos vídeos da nossa comunidade.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
}
