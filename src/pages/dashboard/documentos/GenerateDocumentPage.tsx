import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Baby, CheckCircle2, Download, FileBadge2, FileText, ImageDown, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GeneratedDocument } from '@/components/documentos/GeneratedDocument';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { atualizarPessoa, buscarPessoaPorId } from '@/services/pessoas';
import { criarUrlFotoPessoa } from '@/services/pessoaFotos';
import { createChurchDocument } from '@/services/documentos';
import { listDocumentPeople } from '@/services/documentGeneration';
import { GENERATED_DOCUMENT_LABELS, type GeneratedDocumentData, type GeneratedDocumentKind } from '@/types/documentGeneration';
import { PESSOA_STATUS_LABELS } from '@/types/pessoa';
import type { PessoaSelectOption } from '@/types/pessoa';
import { isoDateToBrazilian, parseBrazilianDate, todayIsoDate } from '@/utils/date';
import { buildGeneratedDocumentFile, downloadGeneratedDocument } from '@/utils/generatedDocumentExport';

const kinds = [
  {id:'ficha' as const, icon:FileText, title:'Ficha de Membro', detail:'Dados do cadastro em uma página A4.'},
  {id:'batismo' as const, icon:FileBadge2, title:'Certificado de Batismo', detail:'Modelo clássico em branco e dourado.'},
  {id:'apresentacao' as const, icon:Baby, title:'Apresentação Infantil', detail:'Versões masculina e feminina, sem cadastro.'},
];
const emptyData = (): GeneratedDocumentData => ({kind:'batismo', gender:'masculino', name:'',father:'',mother:'',date:'',birthDate:'',location:'',congregation:'',congregationId:'',minister:'',reference:'',signatures:true,showIdentity:false,person:null,photo:null});

export function GenerateDocumentPage() {
  const navigate=useNavigate();
  const {congregacoes,congregacaoAtualId}=useCongregation();
  const {usuario}=useCurrentUser();
  const {hasPermission}=usePermissions();
  const {showToast}=useToast();
  const [data,setData]=useState<GeneratedDocumentData>(emptyData);
  const [personId,setPersonId]=useState('');
  const [people,setPeople]=useState<PessoaSelectOption[]>([]);
  const [peopleLoading,setPeopleLoading]=useState(false);
  const [personLoading,setPersonLoading]=useState(false);
  const [loadError,setLoadError]=useState('');
  const [reload,setReload]=useState(0);
  const [eventDate,setEventDate]=useState('');
  const [birthDate,setBirthDate]=useState('');
  const [busy,setBusy]=useState<'pdf'|'png'|'save'|null>(null);
  const [saved,setSaved]=useState(false);
  const [scale,setScale]=useState(.5);
  const preview=useRef<HTMLDivElement>(null);
  const request=useRef(0);
  const canReadPeople=hasPermission('pessoas.visualizar');
  const congregationId=usuario?.scope === 'global' ? data.congregationId : usuario?.congregacao_id || '';
  const congregation=congregacoes.find(item=>item.id===congregationId);

  useEffect(()=>{
    const id=usuario?.scope==='global' ? congregacaoAtualId || '' : usuario?.congregacao_id || '';
    setData(current=>({...current,congregationId:id}));
  },[congregacaoAtualId,usuario?.congregacao_id,usuario?.scope]);

  useEffect(()=>{
    request.current+=1; setPersonId(''); setPeople([]); setLoadError(''); setPersonLoading(false); setSaved(false);
    setData(current=>({...current,congregation:congregation?.nome_curto || congregation?.nome || '',location:[congregation?.cidade,congregation?.estado].filter(Boolean).join(' / '),name:'',father:'',mother:'',person:null,photo:null}));
  },[congregationId,congregation?.nome_curto,congregation?.nome,congregation?.cidade,congregation?.estado]);

  useEffect(()=>{
    if (!congregationId || !canReadPeople || data.kind==='apresentacao') {setPeopleLoading(false);return;}
    let active=true;setPeopleLoading(true);setLoadError('');
    void listDocumentPeople(congregationId).then(items=>{if(active)setPeople(items);}).catch(()=>{if(active)setLoadError('Não foi possível carregar as pessoas desta congregação.');}).finally(()=>{if(active)setPeopleLoading(false);});
    return ()=>{active=false;};
  },[congregationId,canReadPeople,data.kind,reload]);

  useEffect(()=>{
    const currentRequest=++request.current;
    setData(current=>({...current,person:null,photo:null,name:'',father:'',mother:''})); setSaved(false);
    if(!personId || data.kind==='apresentacao') {setPersonLoading(false);return;}
    setPersonLoading(true); setLoadError('');
    void buscarPessoaPorId(personId).then(async person=>{
      if(currentRequest!==request.current)return;
      if(!person || person.congregacao_id!==congregationId)throw new Error();
      setData(current=>({...current,person,name:person.nome_completo,father:person.pai?.nome_completo || '',mother:person.mae?.nome_completo || '',gender:person.sexo==='feminino' || person.sexo==='F'?'feminino':'masculino'}));
      setEventDate(isoDateToBrazilian(data.kind==='ficha'?todayIsoDate():person.data_batismo));
      if(person.foto_url && data.kind==='ficha'){
        try {
          const url=await criarUrlFotoPessoa(person.foto_url);
          const response=await fetch(url); if(!response.ok)throw new Error();
          const blob=await response.blob();
          const photo=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error());reader.readAsDataURL(blob);});
          if(currentRequest===request.current)setData(current=>({...current,photo}));
        } catch {if(currentRequest===request.current)showToast('A foto não carregou. A ficha será gerada com o espaço de foto vazio.','info');}
      }
    }).catch(()=>{if(currentRequest===request.current){setLoadError('Não foi possível carregar o cadastro selecionado.');setData(current=>({...current,person:null,photo:null,name:''}));}}).finally(()=>{if(currentRequest===request.current)setPersonLoading(false);});
    return ()=>{request.current+=1;};
  },[personId,congregationId,data.kind,showToast]);

  useEffect(()=>{setData(current=>({...current,date:parseBrazilianDate(eventDate, {allowFuture:true}).iso || '',birthDate:parseBrazilianDate(birthDate).iso || ''}));setSaved(false);},[eventDate,birthDate]);
  useEffect(()=>{if(!preview.current)return;const observer=new ResizeObserver(entries=>setScale(Math.min(1,entries[0].contentRect.width/(data.kind==='ficha'?794:1123))));observer.observe(preview.current);return()=>observer.disconnect();},[data.kind]);

  const update=<K extends keyof GeneratedDocumentData>(key:K,value:GeneratedDocumentData[K])=>{setData(current=>({...current,[key]:value}));setSaved(false);};
  const changeKind=(kind:GeneratedDocumentKind)=>{if(kind===data.kind)return;setData(current=>({...current,kind,person:null,photo:null,name:'',father:'',mother:'',reference:''}));setPersonId('');setEventDate(kind==='ficha'?isoDateToBrazilian(todayIsoDate()):'');setBirthDate('');setSaved(false);};
  const dateError=parseBrazilianDate(eventDate, {allowFuture:true}).error;
  const birthError=parseBrazilianDate(birthDate).error;
  const issues=[
    !congregationId?'Selecione a congregação.':'',
    data.kind!=='apresentacao' && (!data.person || !canReadPeople)?'Selecione uma pessoa cadastrada.':'',
    !data.name.trim()?'Informe o nome completo.':'',
    !eventDate || dateError ? dateError || 'Informe a data do documento.':'',
    data.kind==='apresentacao' && !data.father.trim() && !data.mother.trim()?'Informe pelo menos um dos pais.':'',
    birthDate && birthError?birthError:'',
    data.kind==='apresentacao' && data.birthDate && data.date && data.birthDate>data.date?'A apresentação não pode ser anterior ao nascimento.':'',
    !data.location.trim()?'Informe a cidade / UF.':'',
  ].filter(Boolean);
  const exportDocument=async(action:'pdf'|'png'|'save')=>{
    if(issues.length || personLoading || busy){showToast(issues[0] || 'Aguarde o carregamento do cadastro.','error');return;}
    const element=preview.current?.querySelector<HTMLElement>('.adnt-document');if(!element)return;
    setBusy(action);
    try {
      const file=await buildGeneratedDocumentFile(element,data,action==='png'?'png':'pdf');
      if(action==='save'){
        await createChurchDocument({congregacao_id:congregationId,departamento_id:null,grupo_id:null,titulo:`${GENERATED_DOCUMENT_LABELS[data.kind]} — ${data.name}`,categoria:data.kind==='ficha'?'Ficha de Membro':'Certificado',descricao:`Modelo ADNT v1 · ${data.kind==='apresentacao'?`Criança: ${data.name}; pai: ${data.father || 'não informado'}; mãe: ${data.mother || 'não informada'}`:`Pessoa: ${data.person?.id}`} · Evento: ${data.date}`,numero_documento:data.reference || null,data_documento:data.date,validade_em:null,status:'ativo'},file);
        setSaved(true);showToast('PDF salvo no arquivo privado de Documentos.','success');
      }else downloadGeneratedDocument(file);
      await registerBaptism();
    }catch(cause){showToast(cause instanceof Error?cause.message:'Não foi possível gerar o documento.','error');}
    finally{setBusy(null);}
  };

  // Depois que o certificado de batismo é gerado, o cadastro da pessoa passa a
  // constar como batizada na data do certificado. Nada é gravado antes disso.
  const registerBaptism=async()=>{
    const person=data.person;
    if(data.kind!=='batismo' || !person || !data.date) return;
    if(person.batizado_aguas && person.data_batismo===data.date) return;
    if(!hasPermission('pessoas.editar')){showToast('Certificado gerado. Peça a quem pode editar Pessoas para registrar o batismo no cadastro.','info');return;}
    try{
      const updated=await atualizarPessoa(person.id,{batizado_aguas:true,data_batismo:data.date});
      setData(current=>current.person?.id===person.id?{...current,person:{...current.person,batizado_aguas:updated.batizado_aguas,data_batismo:updated.data_batismo}}:current);
      const previous=person.data_batismo && person.data_batismo!==data.date?` (antes: ${isoDateToBrazilian(person.data_batismo)})`:'';
      showToast(`Cadastro atualizado: ${person.nome_completo} batizado(a) em ${isoDateToBrazilian(data.date)}${previous}.`,'success');
    }catch{showToast('O certificado foi gerado, mas não foi possível registrar o batismo no cadastro. Atualize a pessoa manualmente.','error');}
  };

  return <div className="container-page min-w-0 px-4 py-8 sm:px-6 lg:px-8">
    <button type="button" onClick={()=>navigate('/dashboard/documentos')} className="mb-5 flex items-center gap-2 text-sm font-semibold text-surface-600"><ArrowLeft size={17}/>Voltar aos documentos</button>
    <p className="text-xs font-bold uppercase tracking-[.18em] text-primary-700">Secretaria · Emissão de documentos</p><h1 className="mt-2 text-3xl font-extrabold text-surface-950">Um modelo, pronto para cada pessoa.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-surface-600">Escolha o documento, confira as informações e baixe o arquivo para imprimir. Os ajustes desta tela não alteram o cadastro, exceto o certificado de batismo: ao gerá-lo, a pessoa passa a constar como batizada na data informada.</p>
    <div className="mt-7 grid gap-3 md:grid-cols-3" role="group" aria-label="Modelos de documentos">{kinds.map(kind=><button type="button" key={kind.id} disabled={Boolean(busy)} onClick={()=>changeKind(kind.id)} aria-pressed={data.kind===kind.id} className={`rounded-2xl border p-5 text-left transition ${data.kind===kind.id?'border-primary-600 bg-primary-50 ring-1 ring-primary-600':'border-surface-200 bg-white hover:border-primary-300'}`}><kind.icon size={23} className="mb-3 text-primary-700"/><strong className="block text-base text-surface-950">{kind.title}</strong><span className="mt-1 block text-xs leading-5 text-surface-600">{kind.detail}</span></button>)}</div>
    <div className="mt-6 grid min-w-0 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="min-w-0 p-5"><h2 className="text-lg font-bold">Informações do documento</h2><fieldset disabled={Boolean(busy)} className="mt-5 space-y-4">
        <Select id="doc-congregacao" label="Congregação *" value={congregationId} disabled={usuario?.scope!=='global'} onChange={event=>update('congregationId',event.target.value)}><option value="">Selecione</option>{congregacoes.map(item=><option key={item.id} value={item.id}>{item.nome_curto || item.nome}</option>)}</Select>
        {data.kind!=='apresentacao' ? <><Select id="doc-pessoa" label={peopleLoading?'Carregando pessoas…':'Pessoa cadastrada *'} value={personId} disabled={!canReadPeople || peopleLoading || !congregationId} onChange={event=>setPersonId(event.target.value)}><option value="">Selecione uma pessoa</option>{people.map(person=><option key={person.id} value={person.id}>{person.nome_completo}{person.status!=='ativo'?` (${PESSOA_STATUS_LABELS[person.status]})`:''}</option>)}</Select>{!canReadPeople && <p className="text-xs text-warning-900">É necessário acesso à área de Pessoas para preencher documentos do cadastro.</p>}{loadError && <div role="alert" className="text-sm text-error-700">{loadError}<button type="button" onClick={()=>{setPersonId('');setReload(value=>value+1);}} className="mt-2 block font-bold underline">Tentar novamente</button></div>}{personLoading && <p className="text-xs text-surface-500">Carregando dados e foto…</p>}</> : <p className="rounded-xl bg-primary-50 p-3 text-xs leading-5 text-primary-900">Informe os nomes abaixo. Não é necessário cadastrar a criança nem os pais no sistema.</p>}
        <Input id="doc-nome" label={data.kind==='apresentacao'?'Nome da criança *':'Nome no documento *'} value={data.name} maxLength={160} disabled={data.kind!=='apresentacao' && !data.person} onChange={event=>update('name',event.target.value)}/>
        {data.kind!=='ficha' && <Select id="doc-genero" label={data.kind==='apresentacao'?'Versão do certificado':'Tratamento no texto'} value={data.gender} onChange={event=>update('gender',event.target.value as GeneratedDocumentData['gender'])}><option value="masculino">Masculino{data.kind==='apresentacao'?' · azul':''}</option><option value="feminino">Feminino{data.kind==='apresentacao'?' · rosa':''}</option></Select>}
        {data.kind==='apresentacao' && <><Input id="doc-pai" label="Nome do pai" value={data.father} maxLength={160} onChange={event=>update('father',event.target.value)}/><Input id="doc-mae" label="Nome da mãe" value={data.mother} maxLength={160} onChange={event=>update('mother',event.target.value)}/><BrazilianDateInput id="doc-nascimento" label="Nascimento da criança (opcional)" value={birthDate} onChange={setBirthDate} error={birthError}/></>}
        <BrazilianDateInput id="doc-data" label={data.kind==='batismo'?'Data de batismo *':data.kind==='apresentacao'?'Data da apresentação *':'Data da ficha *'} value={eventDate} onChange={setEventDate} error={dateError} autoComplete="off" allowFuture/>
        {data.kind==='batismo' && data.person && !data.person.data_batismo && <p className="text-xs leading-5 text-warning-900">Não há data de batismo no cadastro. Informe a data confirmada para emitir o certificado.</p>}
        {data.kind==='batismo' && data.person && <p className="rounded-xl bg-primary-50 p-3 text-xs leading-5 text-primary-900">Ao baixar ou salvar o certificado, o cadastro de {data.person.nome_completo} será marcado como batizado(a) nas águas nesta data.</p>}
        <Input id="doc-local" label="Cidade / UF *" value={data.location} maxLength={100} onChange={event=>update('location',event.target.value)}/>
        {data.kind!=='ficha' && <Input id="doc-ministro" label="Ministrante (opcional)" value={data.minister} maxLength={100} onChange={event=>update('minister',event.target.value)}/>}
        <Input id="doc-referencia" label="Número / referência (opcional)" value={data.reference} maxLength={60} onChange={event=>update('reference',event.target.value)}/>
        {data.kind!=='ficha' && <label className="flex items-start gap-3 text-sm text-surface-700"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-700" checked={data.signatures} onChange={event=>update('signatures',event.target.checked)}/>Incluir assinaturas institucionais</label>}
        {data.kind==='batismo' && <label className="flex items-start gap-3 text-sm text-surface-700"><input type="checkbox" className="mt-1 h-4 w-4 accent-primary-700" checked={data.showIdentity} onChange={event=>update('showIdentity',event.target.checked)}/>Incluir RG / CPF disponíveis no cadastro</label>}
      </fieldset></Card>
      <div className="min-w-0"><Card className="min-w-0 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-100 px-5 py-4"><h2 className="font-bold">Prévia do documento</h2><span className="text-xs text-surface-500">A4 · {data.kind==='ficha'?'retrato':'paisagem'} · 1 página</span></div><div className="bg-surface-100 p-3 sm:p-5"><div ref={preview} className="relative w-full overflow-hidden bg-white shadow-md" style={{height:(data.kind==='ficha'?1123:794)*scale}}><div style={{transform:`scale(${scale})`,transformOrigin:'top left'}}><GeneratedDocument data={data}/></div></div></div></Card>
        <Card className="mt-4 p-5">{issues.length>0 && <p role="status" className="mb-4 text-sm text-surface-600">Para emitir: {issues[0]}</p>}<div className="flex flex-wrap gap-3"><Button disabled={Boolean(issues.length)||personLoading||Boolean(busy)} loading={busy==='pdf'} onClick={()=>void exportDocument('pdf')}><Download size={16}/>Baixar PDF</Button><Button variant="outline" disabled={Boolean(issues.length)||personLoading||Boolean(busy)} loading={busy==='png'} onClick={()=>void exportDocument('png')}><ImageDown size={16}/>Baixar PNG</Button><Button variant="outline" disabled={Boolean(issues.length)||personLoading||Boolean(busy)||saved} loading={busy==='save'} onClick={()=>void exportDocument('save')}>{saved?<CheckCircle2 size={16}/>:<Save size={16}/>} {saved?'Salvo no arquivo':'Salvar no arquivo'}</Button></div><p className="mt-3 text-xs leading-5 text-surface-500">PDF próprio para impressão, sem endereço do site ou cabeçalhos do navegador. Salvar no arquivo guarda uma cópia privada na área Documentos.</p></Card>
      </div>
    </div>
  </div>;
}
