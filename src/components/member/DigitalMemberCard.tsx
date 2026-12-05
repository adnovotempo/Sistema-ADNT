import { useEffect, useRef, useState } from 'react';
import { FileDown, ImageDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { downloadCardJpg, downloadCardPdf } from '@/utils/memberCardDownload';
import type { MemberCard } from '@/types/membership';
import { renderCardFaces } from '@/utils/memberCardRenderer';

export function DigitalMemberCard({ card, photoUrl }: { card: MemberCard; photoUrl: string | null }) {
  const [faces, setFaces] = useState<{ card: MemberCard; photo: string | null; urls: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [downloading, setDownloading] = useState<'pdf' | 'jpg' | null>(null);
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  useEffect(() => {
    let active = true;
    setFailed(false);
    void renderCardFaces(card, photoUrl).then(urls => { if (active) setFaces({ card, photo: photoUrl, urls }); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [card, photoUrl, attempt]);
  if (failed) return <div role="alert" className="p-5 text-center text-sm"><p>Não foi possível preparar a carteirinha.</p><button className="mt-3 font-bold text-primary-700 underline" onClick={() => setAttempt(a => a + 1)}>Tentar novamente</button></div>;
  if (!faces || faces.card !== card || faces.photo !== photoUrl) return <p role="status" className="py-12 text-center text-surface-500">Preparando cartão...</p>;
  const fileName = `cartao-membro-${(card.pessoa?.nome_completo ?? 'adnt').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const download = async (kind: 'pdf' | 'jpg') => {
    setDownloading(kind);
    try { await (kind === 'pdf' ? downloadCardPdf : downloadCardJpg)(faces.urls, fileName); }
    catch { showToast('Não foi possível baixar o cartão. Tente novamente.', 'error'); }
    finally { setDownloading(null); }
  };
  const showFace = (index: number) => {
    const track = trackRef.current;
    if (track) track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
  };
  return <div className="member-card-print-area space-y-4">
    <div
      ref={trackRef}
      onScroll={(event) => { const el = event.currentTarget; setActive(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}
      className="scrollbar-none -mx-1 flex snap-x snap-mandatory overflow-x-auto scroll-smooth print:block print:overflow-visible"
      aria-label="Cartão de membro: deslize para ver frente e verso"
    >
      {faces.urls.map((url, index) => <div key={index} className="w-full shrink-0 snap-center px-3 pb-6 pt-2 print:py-2">
        <img src={url} draggable={false} alt={`${index === 0 ? 'Frente' : 'Verso'} do cartão de ${card.pessoa?.nome_completo ?? 'membro'}`} className="member-card-print mx-auto block aspect-[1011/638] w-full max-w-[560px] select-none rounded-[22px] shadow-[0_18px_40px_-18px_rgba(23,26,32,0.55)]" />
      </div>)}
    </div>
    <div className="flex items-center justify-center gap-2 print:hidden">
      {faces.urls.map((_, index) => <button key={index} type="button" onClick={() => showFace(index)} aria-label={index === 0 ? 'Ver frente' : 'Ver verso'} aria-current={active === index} className={`h-2 rounded-full transition-all duration-300 ${active === index ? 'w-7 bg-primary-600' : 'w-2 bg-surface-300 hover:bg-surface-400'}`} />)}
      <span className="ml-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-surface-400">{active === 0 ? 'Frente · deslize para o verso' : 'Verso'}</span>
    </div>
    <div className="flex flex-wrap justify-center gap-2 print:hidden"><Button variant="outline" loading={downloading === 'pdf'} disabled={Boolean(downloading)} onClick={() => void download('pdf')}><FileDown size={16} />Baixar PDF</Button><Button variant="outline" loading={downloading === 'jpg'} disabled={Boolean(downloading)} onClick={() => void download('jpg')}><ImageDown size={16} />Baixar JPG</Button></div>
  </div>;
}
