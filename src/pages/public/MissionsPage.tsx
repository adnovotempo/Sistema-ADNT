import { useEffect, useState } from 'react';
import { getSiteContent, type SiteContent, imageUrl } from '@/services/siteContent';
import { YouTubePlayer } from '@/components/public/YouTubePlayer';
import { ArrowRight, Camera, Globe2, HandHeart, Heart, MapPin, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';

const waysToParticipate = [
  { icon: Heart, title: 'Interceda', text: 'Ore pelos missionários, pelas famílias alcançadas e pelo avanço do evangelho em Tete.' },
  { icon: HandHeart, title: 'Apoie', text: 'Em breve, esta página apresentará formas oficiais de contribuir com os projetos missionários.' },
  { icon: Globe2, title: 'Acompanhe', text: 'Fotos, vídeos, testemunhos e atualizações do trabalho serão publicados aqui.' },
];

export function MissionsPage() {
  const [site, setSite] = useState<SiteContent | null>(null);
  useEffect(() => { let active = true; void getSiteContent().then(data => { if (active) setSite(data); }).catch(() => undefined); return () => { active = false; }; }, []);
  return <div>
    <section className="relative overflow-hidden bg-surface-950 py-20 text-white sm:py-28">
      <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-primary-600/20 blur-3xl" />
      <div className="container-page relative">
        <div className="inline-flex items-center gap-2 rounded-full border border-primary-400/30 bg-primary-500/10 px-3 py-1.5 text-xs font-bold text-primary-200"><Globe2 size={14} />Missões além das fronteiras</div>
        <h1 className="mt-6 max-w-4xl font-serif text-[clamp(2.9rem,6.4vw,5rem)] font-semibold leading-[0.98] tracking-[-0.012em]">O evangelho chegando ao distrito de <span className="text-primary-400">Tete, Moçambique</span></h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-surface-300 sm:text-lg">A AD Novo Tempo também participa do trabalho missionário em Tete. Este espaço reunirá as histórias, necessidades e frutos dessa missão conforme novos conteúdos forem publicados.</p>
        <p className="mt-7 flex items-center gap-2 text-sm font-bold text-white"><MapPin size={18} className="text-primary-400" />Distrito de Tete · Moçambique</p>
      </div>
    </section>

    <section className="container-page py-20">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary-600">Nossa missão</p><h2 className="mt-3 text-3xl font-extrabold text-surface-950 sm:text-4xl">Servir, anunciar e caminhar junto</h2><p className="mt-5 text-sm leading-7 text-surface-600">Cremos em uma igreja que atravessa distâncias para compartilhar a Palavra, fortalecer pessoas e cooperar com a igreja local. A página nasce como uma base para acompanhar o trabalho em Tete e crescerá com o projeto.</p><Link to="/contato" className="mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white shadow-soft transition hover:bg-primary-700">Falar com a igreja <ArrowRight size={16} /></Link></div>
        <Card className="overflow-hidden border-primary-100 bg-primary-50/70 p-6 sm:p-8"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-white"><Globe2 size={27} /></div><h3 className="mt-6 text-2xl font-extrabold text-surface-950">Tete será contado por quem vive a missão</h3><p className="mt-3 text-sm leading-7 text-surface-700">Na próxima etapa, este espaço poderá receber informações dos projetos, testemunhos, agenda missionária e formas seguras de participação.</p></Card>
      </div>
    </section>

    <section className="bg-surface-50 py-20"><div className="container-page"><p className="text-center text-xs font-extrabold uppercase tracking-[0.18em] text-primary-600">Como caminhar conosco</p><h2 className="mt-3 text-center text-3xl font-extrabold text-surface-950">Uma missão construída em comunhão</h2><div className="mt-10 grid gap-5 md:grid-cols-3">{waysToParticipate.map(({ icon: Icon, title, text }) => <Card key={title} className="p-6"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Icon size={21} /></div><h3 className="mt-5 text-lg font-extrabold text-surface-950">{title}</h3><p className="mt-2 text-sm leading-6 text-surface-600">{text}</p></Card>)}</div></div></section>

    {(site?.missoes_fotos.length || site?.missoes_videos.length) ? <section className="container-page py-20"><h2 className="text-3xl font-extrabold">Registros da missão em Moçambique</h2><div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{site.missoes_fotos.filter(item => imageUrl(item.url)).map((item, i) => <figure key={i} className="overflow-hidden rounded-2xl border border-surface-200"><img src={item.url} alt={item.titulo} loading="lazy" className="aspect-[4/3] w-full object-cover" /><figcaption className="p-4 font-semibold">{item.titulo}</figcaption></figure>)}</div><div className="mt-8 grid gap-6 md:grid-cols-2">{site.missoes_videos.map((item, i) => <YouTubePlayer key={i} url={item.url} title={item.titulo} />)}</div></section> : <section className="container-page py-20"><div className="rounded-3xl border border-dashed border-surface-300 bg-white p-8 text-center sm:p-12"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-100 text-surface-500"><Camera size={25} /></div><h2 className="mt-5 text-2xl font-extrabold text-surface-950">Galeria missionária em preparação</h2><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-surface-600">Este espaço está pronto para receber fotos, vídeos da igreja e registros dos projetos em Tete.</p><div className="mt-6 flex justify-center gap-3 text-xs font-bold text-surface-500"><span className="inline-flex items-center gap-1.5"><Camera size={14} />Fotos</span><span className="inline-flex items-center gap-1.5"><PlayCircle size={14} />Vídeos</span></div></div></section>}
  </div>;
}
