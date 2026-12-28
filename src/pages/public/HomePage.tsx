import { useEffect, useMemo, useState } from 'react';
import { ChapterRail, ScrollProgressBar, type Chapter } from '@/components/public/Scrolly';
import { Congregations } from '@/components/public/home/Congregations';
import { Gallery } from '@/components/public/home/Gallery';
import { Hero } from '@/components/public/home/Hero';
import { Invite } from '@/components/public/home/Invite';
import { Manifesto } from '@/components/public/home/Manifesto';
import { Messages } from '@/components/public/home/Messages';
import { Missions } from '@/components/public/home/Missions';
import { Upcoming } from '@/components/public/home/Upcoming';
import { Values } from '@/components/public/home/Values';
import { useCongregation } from '@/hooks/useCongregation';
import { listPublicAgendaEvents } from '@/services/agenda';
import { defaultSite, fixedServices, getSiteContent, imageUrl, youtubeId, type SiteContent } from '@/services/siteContent';
import type { PublicAgendaEvent } from '@/types/agenda';

/**
 * Página inicial em capítulos, conduzida pela rolagem. Vídeos e fotos só
 * aparecem quando há conteúdo publicado; a agenda aparece quando há evento ou
 * culto fixo da semana cadastrado.
 */
export function HomePage() {
  const { congregacoes, loading, error, refreshCongregacoes } = useCongregation();
  const [site, setSite] = useState<SiteContent>(defaultSite);
  const [events, setEvents] = useState<PublicAgendaEvent[]>([]);

  useEffect(() => {
    let active = true;
    getSiteContent()
      .then((content) => { if (active) setSite(content); })
      .catch(() => { /* A apresentação institucional permanece disponível. */ });
    listPublicAgendaEvents(undefined, undefined, 3)
      .then((list) => { if (active) setEvents(list); })
      .catch(() => { /* Sem agenda, o capítulo simplesmente não aparece. */ });
    return () => { active = false; };
  }, []);

  const photos = useMemo(() => site.fotos.filter((photo) => imageUrl(photo.url)), [site.fotos]);
  const hasVideo = Boolean(youtubeId(site.live_url || site.videos[0]?.url || ''));
  const services = useMemo(() => fixedServices(site), [site]);
  const hasEvents = events.length > 0 || services.length > 0;
  const hasPhotos = photos.length > 0;

  const chapters = useMemo<Chapter[]>(() => [
    { id: 'inicio', label: 'Início' },
    { id: 'fe', label: 'Nossa fé' },
    { id: 'valores', label: 'Valores' },
    ...(hasEvents ? [{ id: 'agenda', label: 'Agenda' }] : []),
    ...(hasVideo ? [{ id: 'videos', label: 'Mensagens' }] : []),
    ...(hasPhotos ? [{ id: 'fotos', label: 'Momentos' }] : []),
    { id: 'congregacoes', label: 'Congregações' },
    { id: 'missoes', label: 'Missões' },
    { id: 'visite', label: 'Visite' },
  ], [hasEvents, hasVideo, hasPhotos]);

  return (
    <div>
      <ScrollProgressBar />
      <ChapterRail chapters={chapters} />
      <Hero site={site} />
      <Manifesto />
      <Values />
      {hasEvents && <Upcoming events={events} services={services} congregacoes={congregacoes} />}
      {hasVideo && <Messages site={site} />}
      {hasPhotos && <Gallery photos={photos} />}
      <Congregations congregacoes={congregacoes} loading={loading} error={error} onRetry={() => void refreshCongregacoes()} />
      <Missions site={site} />
      <Invite />
    </div>
  );
}
