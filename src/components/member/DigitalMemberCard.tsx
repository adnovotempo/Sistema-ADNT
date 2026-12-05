import { useEffect, useState } from 'react';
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
  return <div className="member-card-print-area space-y-5"><div className="flex flex-wrap justify-center gap-2 print:hidden"><Button variant="outline" loading={downloading === 'pdf'} disabled={Boolean(downloading)} onClick={() => void download('pdf')}><FileDown size={16} />Baixar PDF</Button><Button variant="outline" loading={downloading === 'jpg'} disabled={Boolean(downloading)} onClick={() => void download('jpg')}><ImageDown size={16} />Baixar JPG</Button></div>{faces.urls.map((url, index) => <div key={index}>
    <p className="mb-2 text-center text-[11px] font-extrabold uppercase tracking-[0.18em] text-surface-400 print:hidden">{index === 0 ? 'Frente' : 'Verso'}</p>
    <img src={url} alt={`${index === 0 ? 'Frente' : 'Verso'} do cartão de ${card.pessoa?.nome_completo ?? 'membro'}`} className="member-card-print mx-auto block aspect-[1011/638] w-full max-w-[560px] rounded-[18px] shadow-card" />
  </div>)}<details className="text-sm"><summary className="cursor-pointer font-semibold text-surface-600">Ler informações do cartão</summary><dl className="mt-3 grid gap-3 sm:grid-cols-2">{[
    ['Nome', card.pessoa?.nome_completo], ['Registro', `ADNT-${String(card.numero).padStart(6, '0')}`],
    ['Congregação', card.congregacao?.nome], ['Nascimento', card.pessoa?.data_nascimento?.split('-').reverse().join('/')],
    ['Cargos', [...(card.pessoa?.cargos_eclesiasticos ?? []), ...(card.pessoa?.cargos_administrativos ?? [])].join(', ') || 'Membro'],
    ['CPF', card.pessoa?.cpf], ['RG', card.pessoa?.rg], ['Contato', card.pessoa?.whatsapp || card.pessoa?.telefone], ['E-mail', card.pessoa?.email],
    ['Endereço', [card.pessoa?.endereco, card.pessoa?.numero, card.pessoa?.bairro, card.pessoa?.cidade, card.pessoa?.estado].filter(Boolean).join(', ')],
    ['Emissão', card.emitido_em?.split('-').reverse().join('/')], ['Validade', card.valido_ate?.split('-').reverse().join('/')],
  ].map(([label, value]) => <div key={label}><dt className="text-xs text-surface-500">{label}</dt><dd className="break-words font-semibold">{value || 'Não informado'}</dd></div>)}</dl></details></div>;
}
