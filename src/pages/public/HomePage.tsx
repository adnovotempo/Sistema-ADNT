import { LOGO_URL } from '@/lib/appPaths';
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  MapPin,
  Play,
  Globe2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useCongregation } from "@/hooks/useCongregation";
import {
  getSiteContent,
  defaultSite,
  imageUrl,
  type SiteContent,
} from "@/services/siteContent";
import { YouTubePlayer } from "@/components/public/YouTubePlayer";
import { formatLocation } from "@/utils/format";
const primary =
  "inline-flex items-center justify-center gap-3 rounded-lg bg-primary-700 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-primary-800";
export function HomePage() {
  const { congregacoes, loading, error, refreshCongregacoes } =
    useCongregation();
  const [site, setSite] = useState<SiteContent>(defaultSite);
  useEffect(() => {
    let active = true;
    getSiteContent()
      .then((s) => {
        if (active) setSite(s);
      })
      .catch(() => {
        /* A apresentação institucional permanece disponível. */
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <div>
      <section className="relative overflow-hidden bg-[#f6f3ef]">
        <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div>
            <p className="mb-7 flex items-center gap-3 text-xs font-bold uppercase tracking-[.24em] text-primary-700">
              <span className="h-px w-10 bg-primary-600" />
              Assembleia de Deus Novo Tempo
            </p>
            <h1
              className="max-w-xl text-5xl leading-[1.08] tracking-tight text-surface-950 sm:text-6xl"
              style={{ fontFamily: "Georgia, serif", fontWeight: 400 }}
            >
              {site.titulo}
            </h1>
            <p className="mt-7 max-w-lg text-base leading-8 text-surface-600">
              {site.descricao}
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link to="/congregacoes" className={primary}>
                Venha nos visitar <ArrowRight size={17} />
              </Link>
              <Link
                to="/videos#ao-vivo"
                className="inline-flex items-center gap-3 px-3 py-3 text-sm font-bold text-surface-800"
              >
                <Play size={18} />
                Acompanhe nossos cultos
              </Link>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -bottom-4 -right-3 h-3/4 w-2/3 rounded-2xl border border-primary-600/30" />
            {imageUrl(site.imagem_capa) ? (
              <img
                src={site.imagem_capa}
                alt="Comunidade AD Novo Tempo"
                className="relative aspect-[4/5] max-h-[550px] w-full rounded-2xl object-cover"
              />
            ) : (
              <div className="relative flex aspect-[4/5] max-h-[550px] flex-col items-center justify-center rounded-2xl bg-surface-950 p-12 text-center">
                <img
                  src={LOGO_URL}
                  alt="AD Novo Tempo"
                  className="h-52 w-auto max-w-full object-contain brightness-0 invert"
                />
                <span className="my-8 h-px w-16 bg-primary-500" />
                <p
                  className="text-2xl text-white"
                  style={{ fontFamily: "Georgia, serif" }}
                >
                  Uma só fé.
                  <br />
                  Uma família em Cristo.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
      <nav
        aria-label="Encontre o que procura"
        className="border-y border-surface-200 bg-white"
      >
        <div className="container-page grid sm:grid-cols-3">
          {[
            {
              to: "/agenda",
              icon: CalendarDays,
              title: "Cultos e encontros",
              text: "Confira nossa programação",
            },
            {
              to: "/congregacoes",
              icon: MapPin,
              title: "Encontre uma congregação",
              text: "Será uma alegria receber você",
            },
            {
              to: "/videos",
              icon: Play,
              title: "Vídeos e transmissões",
              text: "A Palavra também em sua casa",
            },
          ].map(({ to, icon: Icon, title, text }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-center gap-4 border-b border-surface-100 py-7 sm:border-b-0 sm:px-5"
            >
              <Icon size={25} className="shrink-0 text-primary-700" />
              <div>
                <h2 className="text-sm font-bold">{title}</h2>
                <p className="mt-1 text-xs text-surface-500">{text}</p>
              </div>
              <ArrowRight
                size={16}
                className="ml-auto text-surface-400 transition group-hover:translate-x-1"
              />
            </Link>
          ))}
        </div>
      </nav>
      <section className="container-page grid gap-10 py-16 lg:grid-cols-[.8fr_1.2fr] lg:py-24">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-primary-700">
            Nossa igreja
          </p>
          <h2
            className="mt-5 text-4xl leading-tight"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Firmados na Palavra.
            <br />
            Presentes na vida.
          </h2>
          <Link
            to="/igreja"
            className="mt-7 inline-flex items-center gap-3 text-sm font-bold text-primary-700"
          >
            Conheça nossa história <ArrowRight size={17} />
          </Link>
        </div>
        <div className="border-l-2 border-primary-500 pl-7">
          <p className="text-lg leading-8 text-surface-600">
            Cremos em uma fé vivida todos os dias: na adoração, no ensino das
            Escrituras, na comunhão e no cuidado com o próximo.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <BookOpen className="text-primary-700" size={22} />
              <h3 className="my-3 font-bold">Crescer no conhecimento</h3>
              <p className="text-sm leading-7 text-surface-500">
                A Escola Bíblica Dominical é um espaço para aprender e caminhar
                juntos na fé.
              </p>
            </div>
            <div>
              <Globe2 className="text-primary-700" size={22} />
              <h3 className="my-3 font-bold">Servir e anunciar</h3>
              <p className="text-sm leading-7 text-surface-500">
                Nossa missão nos aproxima de pessoas aqui e também em Tete,
                Moçambique.
              </p>
            </div>
          </div>
        </div>
      </section>
      {(site.live_url || site.videos.length > 0) && (
        <section className="bg-surface-950 py-16 text-white">
          <div className="container-page grid items-center gap-10 lg:grid-cols-[.65fr_1.35fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary-300">
                Cultos e mensagens
              </p>
              <h2
                className="mt-5 text-4xl leading-tight"
                style={{ fontFamily: "Georgia, serif" }}
              >
                Separe um tempo
                <br />
                para ouvir a Palavra.
              </h2>
              <p className="mt-5 text-sm leading-7 text-surface-300">
                Assista à transmissão e acompanhe os vídeos da nossa igreja.
              </p>
              <Link
                to="/videos"
                className="mt-7 inline-flex items-center gap-3 text-sm font-bold text-white"
              >
                Ver todos os vídeos <ArrowRight size={17} />
              </Link>
            </div>
            <YouTubePlayer
              key={site.live_url || site.videos[0]?.url}
              url={site.live_url || site.videos[0].url}
              title={
                site.live_url
                  ? "Transmissão da AD Novo Tempo"
                  : site.videos[0].titulo
              }
            />
          </div>
        </section>
      )}
      {site.fotos.length > 0 && (
        <section className="container-page py-16">
          <p className="text-xs font-bold uppercase tracking-widest text-primary-700">
            Nossa comunidade
          </p>
          <h2 className="mb-8 mt-4 text-3xl font-bold">
            Momentos que compartilhamos
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {site.fotos
              .filter((f) => imageUrl(f.url))
              .map((f, i) => (
                <figure key={f.url + i}>
                  <img
                    src={f.url}
                    alt={f.titulo}
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                  <figcaption className="mt-3 text-sm text-surface-600">
                    {f.titulo}
                  </figcaption>
                </figure>
              ))}
          </div>
        </section>
      )}
      <section className="bg-[#f6f3ef] py-16">
        <div className="container-page">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary-700">
                Perto de você
              </p>
              <h2 className="mt-4 text-3xl font-bold">
                Encontre sua congregação
              </h2>
            </div>
            <Link
              to="/congregacoes"
              className="text-sm font-bold text-primary-700"
            >
              Ver endereços →
            </Link>
          </div>
          {loading ? (
            <p>Carregando congregações…</p>
          ) : error ? (
            <button
              type="button"
              onClick={() => void refreshCongregacoes()}
              className="text-sm underline"
            >
              Tentar carregar congregações novamente
            </button>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {congregacoes.map((c) => (
                <Link
                  to="/congregacoes"
                  key={c.id}
                  className="flex items-start gap-5 rounded-xl border border-surface-200 bg-white p-7"
                >
                  <MapPin className="mt-1 text-primary-700" />
                  <div>
                    <h3 className="text-xl font-bold">{c.nome}</h3>
                    <p className="mt-2 text-sm text-surface-500">
                      {formatLocation(c.cidade, c.estado)}
                    </p>
                    <span className="mt-4 inline-block text-xs font-bold text-primary-700">
                      Como chegar →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="container-page flex flex-col justify-between gap-7 py-16 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary-700">
            Missões · Tete, Moçambique
          </p>
          <h2 className="mt-4 text-3xl font-bold">
            O amor de Cristo nos move.
          </h2>
          <p className="mt-3 max-w-xl leading-7 text-surface-600">
            Conheça o trabalho missionário que faz parte da caminhada da AD Novo
            Tempo.
          </p>
        </div>
        <Link to="/missoes" className={primary}>
          Conheça o trabalho <ArrowRight size={17} />
        </Link>
      </section>
      {(site.missoes_fotos.length > 0 || site.missoes_videos.length > 0) && <section className="container-page grid gap-6 pb-16 md:grid-cols-2" aria-label="Registros de Missões">{site.missoes_fotos.filter(item => imageUrl(item.url)).slice(0, 1).map(item => <figure key={item.url}><img className="aspect-video w-full rounded-2xl object-cover" src={item.url} alt={item.titulo} loading="lazy" /><figcaption className="mt-3 font-semibold">{item.titulo}</figcaption></figure>)}{site.missoes_videos.slice(0, 1).map(item => <YouTubePlayer key={item.url} url={item.url} title={item.titulo} />)}</section>}
    </div>
  );
}
