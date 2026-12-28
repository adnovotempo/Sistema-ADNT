import { LOGO_PRINT_URL } from '@/lib/appPaths';
import { loadSignature, type SignatureSlot } from '@/services/assinaturas';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GeneratedDocumentData } from '@/types/documentGeneration';
import { PESSOA_ESTADO_CIVIL_LABELS, PESSOA_STATUS_LABELS } from '@/types/pessoa';
import { isoDateToBrazilian } from '@/utils/date';
import './generatedDocument.css';

const logo = LOGO_PRINT_URL;
function longDate(iso: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`)) : 'Data a informar';
}
function nameSize(name: string, normal = 64) { return name.length > 95 ? normal * .48 : name.length > 70 ? normal * .58 : name.length > 48 ? normal * .75 : normal; }
function Leaves({ flip = false }: { flip?: boolean }) {
  return <svg className={`doc-leaves ${flip ? 'doc-leaves-bottom' : ''}`} viewBox="0 0 220 130" fill="none" aria-hidden="true"><path d="M12 112C86 116 135 65 199 20M29 109C48 80 58 47 61 16M88 89C109 83 145 87 177 88" stroke="currentColor" strokeWidth="1.5" />{[[39,84,-15],[51,58,-10],[59,32,-8],[63,108,35],[89,91,-38],[112,74,35],[137,59,-38],[160,41,35],[182,28,-38],[127,87,80],[155,88,80]].map(([x,y,rot],i)=><ellipse key={i} cx={x} cy={y} rx="7" ry="17" fill="currentColor" opacity={i%2 ? .65 : .9} transform={`rotate(${rot} ${x} ${y})`} />)}</svg>;
}
function Balloons({ bottom = false }: { bottom?: boolean }) {
  return <svg className={`doc-balloons ${bottom ? 'doc-balloons-bottom' : ''}`} viewBox="0 0 150 210" aria-hidden="true"><g fill="currentColor" fillOpacity=".25" stroke="currentColor" strokeOpacity=".45"><ellipse cx="38" cy="52" rx="32" ry="43" /><ellipse cx="104" cy="39" rx="31" ry="40" /><ellipse cx="78" cy="88" rx="34" ry="44" /></g><g stroke="#b2966a" fill="none" strokeWidth="1"><path d="M38 95Q63 148 92 197M104 79Q100 137 92 197M78 131L92 197" /><path d="M92 197q-24-15-24-3t24 3q23-18 24-7t-24 7" /></g></svg>;
}
// Remove only transparent padding at render time so both signatures occupy
// comparable visual areas. Source images, strokes, colors and proportions remain intact.
// A imagem vem da área protegida (só para quem está logado). Enquanto carrega,
// o marcador data-signature-ready="false" segura a exportação do documento.
function SignatureImage({slot,alt}:{slot:SignatureSlot;alt:string}) {
  const [rendered,setRendered] = useState<string|null>(null);
  useEffect(() => {
    let active=true;
    const original=new Image();
    original.onload=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=original.naturalWidth; canvas.height=original.naturalHeight;
      const ctx=canvas.getContext('2d'); if(!ctx)return;
      ctx.drawImage(original,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let left=canvas.width,top=canvas.height,right=-1,bottom=-1;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>0){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
      if(right<left||bottom<top)return;
      const w=right-left+1,h=bottom-top+1,padding=Math.ceil(Math.max(w,h)*.025);
      const fitted=document.createElement('canvas'); fitted.width=w+padding*2;fitted.height=h+padding*2;
      const target=fitted.getContext('2d');if(!target)return;
      target.drawImage(original,left,top,w,h,padding,padding,w,h);
      if(active)setRendered(fitted.toDataURL('image/png'));
    };
    void loadSignature(slot).then((src)=>{ if(active) original.src=src; });
    return()=>{active=false;};
  },[slot]);
  return rendered ? <img src={rendered} alt={alt} data-signature-ready={true} /> : <span data-signature-ready={false} />;
}
function Signatures({ data }: { data: GeneratedDocumentData }) {
  return <div className="doc-signatures"><div className="doc-signature">{data.signatures && <SignatureImage slot="secretario-certificado" alt="Assinatura do Secretário-Geral" />}<span className="doc-sign-line" /><strong>Guilherme Santos Silva</strong><small>Secretário-Geral</small></div><img src={logo} className="doc-footer-logo" alt="AD Novo Tempo" /><div className="doc-signature">{data.signatures && <SignatureImage slot="pastor" alt="Assinatura do Pastor Presidente" />}<span className="doc-sign-line" /><strong>Claudomiro Santos Silva</strong><small>Pastor Presidente</small></div></div>;
}
function Field({ label, children, wide = false }: { label: string; children?: ReactNode; wide?: boolean }) {
  return <div className={`member-field ${wide ? 'member-field-wide' : ''}`}><span>{label}</span><p>{children || 'Não informado'}</p></div>;
}
export function GeneratedDocument({ data }: { data: GeneratedDocumentData }) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    let active = true;
    void document.fonts.ready.then(() => {
      if (!active || !root.current) return;
      for (const element of root.current.querySelectorAll<HTMLElement>('.certificate-name,.child-parents')) {
        const initial = element.classList.contains('certificate-name') ? nameSize(data.name,data.kind === 'apresentacao' ? 82 : 70) : Math.max(data.father.length,data.mother.length)>65?22:28;
        let size = initial;
        element.style.fontSize = `${size}px`;
        while ((element.scrollHeight>element.clientHeight+2 || element.scrollWidth>element.clientWidth+2) && size>18) { size-=1; element.style.fontSize=`${size}px`; }
      }
    });
    return () => { active=false; };
  },[data.name,data.father,data.mother,data.kind]);
  const p = data.person;
  const female = data.gender === 'feminino';
  if (data.kind === 'ficha') return <article ref={root} id="generated-document" className="adnt-document member-sheet" aria-label="Prévia da ficha de membro">
    <header className="member-doc-header"><img src={logo} alt="AD Novo Tempo" /><div><p>ASSEMBLEIA DE DEUS NOVO TEMPO</p><h1>Ficha de Membro</h1><span>{data.congregation}</span></div><div className="member-photo">{data.photo ? <img src={data.photo} alt={`Foto de ${data.name}`} /> : <span>Foto<br />do membro</span>}</div></header>
    <div className="member-name"><small>NOME COMPLETO</small><h2 style={{ fontSize: nameSize(data.name, 30) }}>{data.name || 'Selecione uma pessoa cadastrada'}</h2></div>
    <h3 className="member-section-title">01 · Identificação pessoal</h3>
    <div className="member-grid"><Field label="Nome preferencial">{p?.nome_preferencial}</Field><Field label="Data de nascimento">{isoDateToBrazilian(p?.data_nascimento)}</Field><Field label="Sexo">{p?.sexo === 'masculino' || p?.sexo === 'M' ? 'Masculino' : p?.sexo === 'feminino' || p?.sexo === 'F' ? 'Feminino' : p?.sexo}</Field><Field label="Estado civil">{p?.estado_civil ? PESSOA_ESTADO_CIVIL_LABELS[p.estado_civil] : null}</Field><Field label="CPF">{p?.cpf}</Field><Field label="RG">{p?.rg}</Field></div>
    <h3 className="member-section-title">02 · Contato e endereço</h3>
    <div className="member-grid"><Field label="Telefone">{p?.telefone}</Field><Field label="WhatsApp">{p?.whatsapp}</Field><Field label="E-mail" wide>{p?.email}</Field><Field label="Endereço" wide>{p && [p.endereco, p.numero, p.complemento].filter(Boolean).join(', ')}</Field><Field label="Bairro">{p?.bairro}</Field><Field label="Cidade / UF">{p && [p.cidade,p.estado].filter(Boolean).join(' / ')}</Field><Field label="CEP">{p?.cep}</Field></div>
    <h3 className="member-section-title">03 · Família</h3>
    <div className="member-grid"><Field label="Pai" wide>{p?.pai?.nome_completo}</Field><Field label="Mãe" wide>{p?.mae?.nome_completo}</Field><Field label="Cônjuge" wide>{p?.conjuge?.nome_completo}</Field><Field label="Família" wide>{p?.familia?.nome}</Field></div>
    <h3 className="member-section-title">04 · Vida cristã e participação</h3>
    <div className="member-grid"><Field label="Situação do membro">{p?.status ? PESSOA_STATUS_LABELS[p.status] : null}</Field><Field label="Data de cadastro">{isoDateToBrazilian(p?.data_cadastro)}</Field><Field label="Batismo nas águas">{p ? p.batizado_aguas ? 'Sim' : 'Não' : null}</Field><Field label="Data de batismo">{isoDateToBrazilian(p?.data_batismo)}</Field><Field label="Cargo eclesiástico" wide>{p?.cargos_eclesiasticos?.join(' · ')}</Field><Field label="Dons e habilidades" wide>{p?.dons_musicais?.join(' · ')}</Field><Field label="Instrumento" wide>{p?.instrumento_musical}</Field></div>
    <footer className="member-doc-footer"><p>{data.location} · {longDate(data.date)}</p>{data.reference && <p>Referência: {data.reference}</p>}<div className="member-confirmation">Assinatura do membro ou responsável</div><small>Uso interno · Informações pessoais de acesso restrito à igreja</small></footer>
  </article>;
  return <article ref={root} id="generated-document" className={`adnt-document certificate ${data.kind === 'apresentacao' ? `certificate-child ${female ? 'certificate-girl' : 'certificate-boy'}` : 'certificate-baptism'}`} aria-label="Prévia do certificado">
    <div className="certificate-frame" />
    {data.kind === 'apresentacao' ? <><Balloons /><Balloons bottom /></> : <><Leaves /><Leaves flip /></>}
    <header className="certificate-header"><p>ASSEMBLEIA DE DEUS NOVO TEMPO</p><span>{data.congregation}</span></header>
    <h1 className="certificate-title">{data.kind === 'batismo' ? 'Certificado de Batismo' : 'Certificado de Apresentação'}</h1>
    <p className="certificate-eyebrow">CERTIFICAMOS QUE</p>
    <div className="certificate-name" style={{ fontSize: nameSize(data.name, data.kind === 'apresentacao' ? 82 : 70) }}><span>{data.name || (data.kind === 'batismo' ? 'Nome do membro' : 'Nome da criança')}</span></div>
    {data.kind === 'batismo' ? <div className="certificate-copy"><p>Foi {female ? 'batizada' : 'batizado'} nas águas em <strong>{longDate(data.date)}</strong>,<br />em nome do <strong>Pai, do Filho e do Espírito Santo</strong>,<br />conforme o mandamento do Senhor Jesus Cristo.</p>{data.showIdentity && p && (p.rg || p.cpf) && <p className="certificate-identity">{[p.rg && `RG: ${p.rg}`,p.cpf && `CPF: ${p.cpf}`].filter(Boolean).join(' · ')}</p>}<blockquote>“Quem crer e for batizado será salvo.”<cite>Marcos 16:16</cite></blockquote></div> : <div className="certificate-copy"><p className="child-parents-label">{female ? 'Filha' : 'Filho'} de</p><div className="child-parents" style={{fontSize: Math.max(data.father.length,data.mother.length) > 65 ? 22 : 28}}>{[data.father.trim(), data.mother.trim()].filter(Boolean).join(' e ')}</div><p>Foi {female ? 'apresentada' : 'apresentado'} ao Senhor Jesus Cristo em <strong>{longDate(data.date)}</strong>,<br />conforme a Palavra de Deus em Lucas 2:22.</p>{data.birthDate && <p className="certificate-identity">Nascimento: {longDate(data.birthDate)}</p>}<blockquote>“Os filhos são herança do Senhor.”<cite>Salmos 127:3</cite></blockquote></div>}
    <div className="certificate-location"><p>{data.location}</p>{data.minister && <p>Ministrante: {data.minister}</p>}</div>
    <Signatures data={data} />
    {data.reference && <div className="certificate-reference">{data.reference}</div>}
  </article>;
}
