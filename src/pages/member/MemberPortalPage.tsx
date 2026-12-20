import { MemberCardSummary } from '@/components/member/MemberCardSummary';
import { LeadershipCard } from '@/pages/member/leadership/LeadershipPages';
import { MemberDepartmentGroup, MemberDiaconatoGroup } from '@/components/member/MemberGroups';
import { listMyGroups, type MyGroups } from '@/services/leadership';
import { MemberAvailability, MemberScaleAnswer, MemberScalesProvider } from '@/components/ministry/MemberScales';
import { PageTransition } from '@/components/common/PageTransition';
import { DigitalMemberCard } from '@/components/member/DigitalMemberCard';
import { PrintedCardRequest } from '@/components/member/PrintedCardRequest';
import { MemberPersonalData } from '@/components/member/MemberPersonalData';
import { criarUrlFotoPessoa } from '@/services/pessoaFotos';
import { CoralHymnMaterials } from '@/components/coral/CoralHymnMaterials';
import { useSearchParams } from 'react-router-dom';
import { MemberContributionHistory } from '@/components/member/MemberContributionHistory';
import { MemberPrayerRequest } from '@/components/member/MemberPrayerRequest';
import { MemberCalendar } from './MemberCalendar';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  BellRing,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  FileMusic,
  FileText,
  GraduationCap,
  HandHeart,
  Headphones,
  History,
  ImagePlus,
  MapPin,
  Music2,
  Pin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import { PwaInstallCard } from '@/components/pwa/PwaInstallCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useMember } from '@/hooks/useMember';
import { useToast } from '@/hooks/useToast';
import { listPublicAgendaEvents } from '@/services/agenda';
import { listMemberCommunicationNotices } from '@/services/comunicacao';
import { listCurrentMemberCoral } from '@/services/coral';
import { listCurrentMemberStudies } from '@/services/ensino';
import { listCurrentMemberPraise } from '@/services/louvor';
import { MemberStoreSection } from '@/components/member/MemberStoreSection';
import { createPixCharge, listMemberContributions, syncPixContribution, updateOwnMemberProfile } from '@/services/memberPortal';
import { excluirFotoPessoa, processarFotoPessoa, uploadFotoPropriaPessoa, validarFotoPessoa } from '@/services/pessoaFotos';
import { getOwnMemberCard } from '@/services/membership';
import { AGENDA_TYPE_LABELS, type PublicAgendaEvent } from '@/types/agenda';
import type { MemberCoralData } from '@/types/coral';
import type { MemberCommunicationNotice } from '@/types/comunicacao';
import { TEACHING_CLASS_TYPE_LABELS, WEEKDAY_LABELS, type MemberStudy } from '@/types/ensino';
import {
  CONTRIBUTION_KIND_LABELS,
  type ContributionKind,
  type MemberContributionRecord,
  type PixChargeResult,
  type PixContribution,
  type PixContributionStatus,
} from '@/types/member';
import type { MemberCard } from '@/types/membership';
import type { MemberPraiseData, PraiseSong } from '@/types/louvor';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const agendaTime = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
const agendaDay = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit' });
const agendaMonth = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'short' });

const parseCurrencyInput = (value: string): number => Number(value.replace(/\D/g, '')) / 100;
const formatCurrencyInput = (value: string): string => {
  const amount = parseCurrencyInput(value);
  return value.replace(/\D/g, '') ? currency.format(amount) : '';
};

function effectiveStatus(item: Pick<PixContribution, 'status' | 'expira_em'>): PixContributionStatus {
  if (item.status === 'aguardando_pagamento' && item.expira_em && new Date(item.expira_em).getTime() < Date.now()) return 'expirado';
  return item.status;
}

export function MemberPortalPage() {
  const { profile, refresh: refreshMember } = useMember();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('aba');
  const requestedChannel = params.get('canal');
  // A aba Canal saiu do portal: links antigos (escalas, estudos, avisos) agora abrem em Grupos.
  const legacyGroup = requestedTab === 'canal' ? (requestedChannel === 'coral' || requestedChannel === 'louvor' || requestedChannel === 'estudos' ? requestedChannel : '') : null;
  useEffect(() => { if (legacyGroup !== null) setParams(legacyGroup ? { aba: 'grupos', grupo: legacyGroup } : { aba: 'grupos' }, { replace: true }); }, [legacyGroup, setParams]);
  const tab = legacyGroup !== null ? 'grupos' : ['home', 'contribua', 'cartao', 'dados', 'grupos', 'loja'].includes(requestedTab || '') ? requestedTab : 'home';
  const [groups, setGroups] = useState<MyGroups | null>(null);
  const [groupsLoading, setGroupsLoading] = useState(true);
  const requestedGroup = params.get('grupo') ?? (legacyGroup || null);
  const [group, setGroup] = useState<string | null>(requestedGroup);
  useEffect(() => { if (requestedGroup) setGroup(requestedGroup); }, [requestedGroup]);
  const [showHistory, setShowHistory] = useState(false);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [tab]);
  const { showToast } = useToast();
  const [tipo, setTipo] = useState<ContributionKind>('dizimo');
  const [valor, setValor] = useState('');
  const [history, setHistory] = useState<MemberContributionRecord[]>([]);
  const [notices, setNotices] = useState<MemberCommunicationNotice[]>([]);
  const [studies, setStudies] = useState<MemberStudy[]>([]);
  const [agendaEvents, setAgendaEvents] = useState<PublicAgendaEvent[]>([]);
  const [praise, setPraise] = useState<MemberPraiseData | null>(null);
  const [coral, setCoral] = useState<MemberCoralData | null>(null);
  const [charge, setCharge] = useState<PixChargeResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [noticesLoading, setNoticesLoading] = useState(true);
  const [studiesLoading, setStudiesLoading] = useState(true);
  const [agendaLoading, setAgendaLoading] = useState(true);
  const [praiseLoading, setPraiseLoading] = useState(true);
  const [coralLoading, setCoralLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [memberCard, setMemberCard] = useState<MemberCard | null>(null);
  const [cardLoading, setCardLoading] = useState(true);
  const [cardError, setCardError] = useState(false);
  const [cardAttempt, setCardAttempt] = useState(0);
  const [cardPhoto, setCardPhoto] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setCardPhoto(null);
    const path = memberCard?.pessoa?.foto_url;
    if (path) void criarUrlFotoPessoa(path).then(url => { if (active) setCardPhoto(url); }).catch(() => undefined);
    return () => { active = false; };
  }, [memberCard?.pessoa?.foto_url]);
  const [profileEditing, setProfileEditing] = useState(false);
  const [preferredName, setPreferredName] = useState(profile?.pessoa.nome_preferencial ?? '');
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setPreferredName(profile?.pessoa.nome_preferencial ?? '');
  }, [profile?.pessoa.nome_preferencial]);

  const historyRequest=useRef(0);
  const historyIdentity=useRef(profile?.auth_user_id);
  historyIdentity.current=profile?.auth_user_id;
  const [historyError,setHistoryError]=useState(false);
  const invalidateHistory=useCallback(()=>{historyRequest.current++;},[]);
  const loadHistory = useCallback(async () => {
    const identity=profile?.auth_user_id,request=++historyRequest.current;
    setLoading(true);setHistoryError(false);
    if(!identity){setHistory([]);setLoading(false);return;}
    try {
      const result=await listMemberContributions();
      if(request===historyRequest.current&&historyIdentity.current===identity)setHistory(result);
    } catch {
      if(request===historyRequest.current&&historyIdentity.current===identity){setHistory([]);setHistoryError(true);showToast('Não foi possível carregar o histórico de contribuições.', 'error');}
    } finally {
      if(request===historyRequest.current&&historyIdentity.current===identity)setLoading(false);
    }
  }, [showToast,profile?.auth_user_id]);
  useEffect(() => {setHistory([]);void loadHistory();return invalidateHistory;}, [loadHistory,invalidateHistory]);

  useEffect(() => {
    let active = true;
    setNoticesLoading(true);
    void listMemberCommunicationNotices(20)
      .then((items) => { if (active) setNotices(items); })
      .catch(() => { if (active) setNotices([]); })
      .finally(() => { if (active) setNoticesLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id]);

  useEffect(() => {
    let active = true;
    const personId = profile?.pessoa.id;
    if (!personId) {
      setCoral(null);
      setCoralLoading(false);
      return () => { active = false; };
    }
    setCoralLoading(true);
    void listCurrentMemberCoral(personId)
      .then((data) => { if (active) setCoral(data); })
      .catch(() => { if (active) setCoral(null); })
      .finally(() => { if (active) setCoralLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id]);

  useEffect(() => {
    let active = true;
    const personId = profile?.pessoa.id;
    if (!personId) {
      setPraise(null);
      setPraiseLoading(false);
      return () => { active = false; };
    }
    setPraiseLoading(true);
    void listCurrentMemberPraise(personId)
      .then((data) => { if (active) setPraise(data); })
      .catch(() => { if (active) setPraise(null); })
      .finally(() => { if (active) setPraiseLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id]);

  useEffect(() => {
    let active = true;
    setGroupsLoading(true);
    void listMyGroups()
      .then((data) => { if (active) setGroups(data); })
      .catch(() => { if (active) setGroups({ diaconato: null, departamentos: [] }); })
      .finally(() => { if (active) setGroupsLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id]);

  useEffect(() => {
    let active = true;
    setStudiesLoading(true);
    void listCurrentMemberStudies()
      .then((items) => { if (active) setStudies(items); })
      .catch(() => { if (active) setStudies([]); })
      .finally(() => { if (active) setStudiesLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id]);

  useEffect(() => {
    let active = true;
    const start = new Date();
    const end = new Date(start.getTime() + 180 * 24 * 60 * 60 * 1000);
    setAgendaLoading(true);
    void listPublicAgendaEvents(start.toISOString(), end.toISOString(), 100)
      .then((items) => {
        if (!active) return;
        setAgendaEvents(items.filter((item) => item.congregacao_id === profile?.pessoa.congregacao_id).slice(0, 8));
      })
      .catch(() => { if (active) setAgendaEvents([]); })
      .finally(() => { if (active) setAgendaLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.congregacao_id]);

  useEffect(() => {
    let active = true;
    const personId = profile?.pessoa.id;
    if (!personId) { setCardLoading(false); return; }
    setCardLoading(true);
    setCardError(false);
    setMemberCard(null);
    void getOwnMemberCard(personId)
      .then((card) => { if (active) setMemberCard(card); })
      .catch(() => { if (active) setCardError(true); })
      .finally(() => { if (active) setCardLoading(false); });
    return () => { active = false; };
  }, [profile?.pessoa.id, profile?.pessoa.foto_url, profile?.pessoa.nome_preferencial, cardAttempt]);

  const paidTotal = useMemo(
    () => history.filter((item) => item.status === 'pago').reduce((sum, item) => sum + Math.round(Number(item.valor) * 100), 0) / 100,
    [history],
  );
  const displayName = profile?.pessoa.nome_preferencial || profile?.pessoa.nome_completo || 'Membro';
  // Avisos de departamento/grupo aparecem no próprio grupo; os da igreja ficam só nas notificações.
  const groupNotices = useMemo(() => {
    const byName = new Map<string, MemberCommunicationNotice[]>();
    for (const notice of notices) {
      const name = (notice.departamento_nome || notice.grupo_nome || '').trim();
      if (!name) continue;
      const key = name.toLocaleLowerCase('pt-BR');
      byName.set(key, [...(byName.get(key) ?? []), notice]);
    }
    return byName;
  }, [notices]);
  const groupItems = useMemo(() => {
    const items = [
      ...(praise ? [{ id: 'louvor', label: 'Louvor' }] : []), ...(coral ? [{ id: 'coral', label: 'Coral' }] : []),
      ...(groups?.diaconato ? [{ id: 'diaconato', label: 'Diaconato' }] : []),
      ...(groups?.departamentos ?? []).map((item) => ({ id: `dep-${item.id}`, label: item.nome })),
      ...(studies.length ? [{ id: 'estudos', label: 'Estudos' }] : []),
    ];
    // Grupos com avisos para você que não têm página própria aqui.
    const known = new Set(items.map((item) => item.label.toLocaleLowerCase('pt-BR')));
    for (const [key, list] of groupNotices) if (!known.has(key)) items.push({ id: `avisos-${key}`, label: (list[0].departamento_nome || list[0].grupo_nome || '').trim() });
    return items;
  }, [praise, coral, groups, studies.length, groupNotices]);
  const currentGroup = groupItems.some((item) => item.id === group) ? group : groupItems[0]?.id ?? null;
  const currentDepartment = groups?.departamentos.find((item) => `dep-${item.id}` === currentGroup);
  const currentLabel = groupItems.find((item) => item.id === currentGroup)?.label ?? '';
  const currentNotices = groupNotices.get(currentLabel.toLocaleLowerCase('pt-BR')) ?? [];
  const groupsPending = groupsLoading || praiseLoading || coralLoading || studiesLoading || noticesLoading;

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = parseCurrencyInput(valor);
    if (!Number.isFinite(amount) || amount < 1) {
      setError('Informe um valor de pelo menos R$ 1,00.');
      return;
    }
    setError('');
    setCreating(true);
    setCharge(null);
    try {
      const result = await createPixCharge(tipo, amount);
      setCharge(result);
      setValor('');
      await loadHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível gerar a cobrança Pix.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async () => {
    const code = charge?.contribution.pix_copia_cola;
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSync = async (item: Pick<PixContribution,'id'>) => {
    setSyncingId(item.id);
    try {
      const result = await syncPixContribution(item.id);
      setCharge(result.contribution.status === 'pago' ? null : result);
      await loadHistory();
      showToast(
        result.contribution.status === 'pago' ? 'Pagamento confirmado e lançado no Controle Financeiro.' : 'A cobrança ainda aguarda pagamento.',
        result.contribution.status === 'pago' ? 'success' : 'info',
      );
    } catch {
      showToast('Não foi possível atualizar essa cobrança.', 'error');
    } finally {
      setSyncingId(null);
    }
  };

  const handleProfilePhoto = async (file?: File) => {
    if (!file) return;
    const validationError = validarFotoPessoa(file);
    if (validationError) {
      setProfileError(validationError);
      return;
    }
    try {
      setProfileError('');
      setProfilePhotoFile(await processarFotoPessoa(file));
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Não foi possível preparar a foto.');
    }
  };

  const saveProfile = async () => {
    if (!profile) return;
    setProfileSaving(true);
    setProfileError('');
    let uploadedPath: string | null = null;
    try {
      const oldPhoto = profile.pessoa.foto_url;
      const nextPhoto = profilePhotoFile
        ? await uploadFotoPropriaPessoa(profilePhotoFile, profile.pessoa.congregacao_id, profile.pessoa.id)
        : oldPhoto;
      uploadedPath = profilePhotoFile ? nextPhoto : null;
      await updateOwnMemberProfile(preferredName.trim() || null, nextPhoto);
      if (profilePhotoFile && oldPhoto && oldPhoto !== nextPhoto) {
        try { await excluirFotoPessoa(oldPhoto); } catch { /* A foto antiga pode ter sido enviada pela secretaria. */ }
      }
      setProfilePhotoFile(null);
      setProfileEditing(false);
      await refreshMember();
      showToast('Foto e apelido atualizados no cadastro.', 'success');
    } catch {
      if (uploadedPath) {
        try { await excluirFotoPessoa(uploadedPath); } catch { /* O arquivo permanece privado. */ }
      }
      setProfileError('Não foi possível atualizar seu perfil. Tente novamente.');
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div hidden={tab !== 'home'}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Portal do Membro</p>
      <h1 className="mt-2 font-display text-3xl font-bold leading-[1.1] tracking-[-0.025em] text-surface-950">Bem-vindo ao Portal do Membro, {displayName}</h1>
      <MemberCardSummary card={memberCard} loading={cardLoading} error={cardError} onRetry={() => setCardAttempt((value) => value + 1)} onOpen={() => setParams({ aba: 'cartao' })} />
      <LeadershipCard />
      <MemberAgendaSection events={agendaEvents.slice(0, 3)} loading={agendaLoading} />
      <MemberCalendar congregationId={profile?.pessoa.congregacao_id} />
      <MemberPrayerRequest />
      <div className="mt-7"><PwaInstallCard compact allowInstall /></div>
      </div>

      {tab === 'dados' && <section className="max-w-3xl space-y-6">
        <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Portal do Membro</p><h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-surface-950">Meus dados</h1><p className="mt-2 text-sm text-surface-600">Mantenha sua foto e seus dados atualizados para a secretaria.</p></div>
      <Card className="overflow-hidden">
        <dl className="grid gap-3 border-b border-surface-100 p-5 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-surface-500">Nome completo</dt><dd className="mt-1 font-semibold">{profile?.pessoa.nome_completo}</dd></div>
          <div><dt className="text-xs text-surface-500">Contato</dt><dd className="mt-1 break-words font-semibold">{profile?.pessoa.email || profile?.pessoa.telefone || 'Não informado'}</dd></div>
        </dl>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserRound size={21} /></span><div><h2 className="font-extrabold text-surface-950">Meu perfil</h2><p className="mt-1 text-xs text-surface-500">Você pode editar somente sua foto e seu apelido. As mudanças atualizam o cadastro da secretaria.</p></div></div><Button variant="outline" onClick={() => { setProfileEditing((current) => !current); setProfileError(''); }} disabled={profileSaving}>{profileEditing ? 'Fechar edição' : 'Editar foto e apelido'}</Button></div>
        {profileEditing && <div className="border-t border-surface-100 bg-surface-50 p-5 sm:p-6"><div className="grid gap-5 md:grid-cols-[160px_1fr]"><div><label htmlFor="foto_perfil_membro" className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary-200 bg-white text-center text-primary-700 transition hover:border-primary-400 hover:bg-primary-50"><ImagePlus size={25} /><span className="mt-2 text-xs font-bold">{profilePhotoFile ? 'Foto preparada' : 'Selecionar nova foto'}</span></label><input id="foto_perfil_membro" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { void handleProfilePhoto(event.target.files?.[0]); event.currentTarget.value = ''; }} /></div><div className="grid content-start gap-4"><Input label="Nome completo" value={profile?.pessoa.nome_completo ?? ''} disabled /><Input label="Apelido / nome preferencial" value={preferredName} onChange={(event) => setPreferredName(event.target.value)} maxLength={80} placeholder="Como você prefere ser chamado(a)" />{profilePhotoFile && <p className="text-xs font-semibold text-success-700">Nova foto pronta para ser salva: {profilePhotoFile.name}</p>}{profileError && <p className="text-xs font-semibold text-error-700">{profileError}</p>}<div><Button onClick={() => void saveProfile()} loading={profileSaving}><ImagePlus size={16} />Salvar alterações</Button></div></div></div></div>}
      </Card>
        {profile && <MemberPersonalData person={profile.pessoa} refresh={refreshMember} />}
      </section>}

      {tab === 'cartao' && <section>
        <h1 className="text-2xl font-extrabold">Cartão de membro</h1>
        {cardLoading ? <p role="status" className="py-10">Carregando carteirinha...</p> : cardError ? <Card className="mt-5 p-5"><p role="alert">Não foi possível carregar sua carteirinha.</p><Button className="mt-3" variant="outline" onClick={() => setCardAttempt(a => a + 1)}>Tentar novamente</Button></Card> : memberCard ? (
        <div className="mt-6 max-w-2xl space-y-5">
          <div className={`rounded-xl p-4 text-sm font-bold ${memberCard.status === 'emitido' && memberCard.valido_ate >= new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()) ? 'bg-success-100 text-success-800' : 'bg-warning-100 text-warning-900'}`}>{memberCard.status === 'emitido' && memberCard.valido_ate >= new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()) ? 'Cartão dentro da validade' : memberCard.status === 'cancelado' ? 'Cartão cancelado · Procure a secretaria' : 'Cartão vencido · Procure a secretaria'}</div>
          <DigitalMemberCard card={memberCard} photoUrl={cardPhoto} />
          <p className="text-center text-xs text-surface-500">Carteirinha digital · Frente e verso com seus dados cadastrais e assinaturas institucionais.</p>
        </div>
        ) : <EmptyPortalSection icon={<WalletCards size={28} />} title="Cartão indisponível" description="Quando a secretaria emitir seu cartão, ele aparecerá aqui." />}
        {!cardLoading && <div className="mt-6 max-w-2xl"><PrintedCardRequest /></div>}
      </section>}

      {tab === 'loja' && profile && <MemberStoreSection personId={profile.pessoa.id} congregationId={profile.pessoa.congregacao_id} />}

      <div hidden={tab !== 'grupos'}>
        <h1 className="text-2xl font-extrabold">Grupos</h1><p className="mt-2 text-sm text-surface-500">Avisos, ensaios, escalas e estudos dos grupos de que você participa.</p>
        {groupsPending ? <p role="status" className="py-10 text-sm text-surface-500">Carregando seus grupos...</p>
          : !groupItems.length ? <div className="mt-6"><EmptyPortalSection icon={<Users size={28} />} title="Você ainda não participa de um grupo" description="Quando a secretaria ou a liderança incluir você no Louvor, Coral, Diaconato, em um departamento ou em uma turma de estudos, ele aparece aqui com os avisos do grupo." /></div>
          : <>
            <div aria-label="Seus grupos" className="scrollbar-none -mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1">{groupItems.map(item => <button type="button" key={item.id} aria-pressed={currentGroup === item.id} onClick={() => { setGroup(item.id); setParams({ aba: 'grupos', grupo: item.id }, { replace: true }); }} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold transition ${currentGroup === item.id ? 'bg-primary-700 text-white' : 'border border-surface-200 bg-white text-surface-600 hover:border-surface-300'}`}>{item.label}</button>)}</div>
            <PageTransition transitionKey={currentGroup ?? 'nenhum'}>
            {currentNotices.length > 0 && <MemberNoticesSection notices={currentNotices} />}
            {currentGroup === 'estudos' && <MemberStudiesSection studies={studies} loading={studiesLoading} />}
            {currentGroup === 'louvor' && praise && <MemberScalesProvider key="louvor" module="louvor"><MemberPraiseSection data={praise} loading={praiseLoading} /><MemberAvailability personId={praise.integrante.pessoa_id} /></MemberScalesProvider>}
            {currentGroup === 'coral' && coral && <MemberScalesProvider key="coral" module="coral"><MemberCoralSection data={coral} loading={coralLoading} /><MemberAvailability personId={coral.integrante.pessoa_id} /></MemberScalesProvider>}
            {currentGroup === 'diaconato' && groups?.diaconato && <MemberDiaconatoGroup data={groups.diaconato} />}
            {currentDepartment && <MemberDepartmentGroup department={currentDepartment} />}
            </PageTransition>
          </>}
      </div>

      <section id="contribua" hidden={tab !== 'contribua'}>
        <SectionTitle icon={<HandHeart size={21} />} eyebrow="Contribua" title="Dízimos, ofertas e contribuições" description="Gere o Pix com segurança e acompanhe seus pagamentos confirmados." />



        <div className="mt-7 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><HandHeart size={20} /></div><div><h2 className="text-lg font-bold text-surface-950">Nova contribuição</h2><p className="text-xs text-surface-500">O valor será enviado à conta Sicredi da igreja.</p></div></div>
            <form className="mt-6 space-y-5" onSubmit={(event) => void handleCreate(event)}>
              <Select name="tipo" label="Tipo de contribuição" value={tipo} onChange={(event) => setTipo(event.target.value as ContributionKind)}><option value="dizimo">Dízimo</option><option value="oferta">Oferta</option><option value="contribuicao">Contribuição</option></Select>
              <div className="space-y-1.5"><label htmlFor="valor_contribuicao" className="block text-sm font-semibold text-surface-800">Valor</label><input id="valor_contribuicao" name="valor_contribuicao" inputMode="numeric" value={valor} onChange={(event) => { setValor(formatCurrencyInput(event.target.value)); setError(''); }} placeholder="R$ 0,00" className={`h-12 w-full rounded-xl border bg-white px-4 text-lg font-bold text-surface-950 outline-none transition duration-200 hover:border-surface-400 focus:ring-4 ${error ? 'border-error-400 focus:border-error-500 focus:ring-error-100' : 'border-surface-300 focus:border-primary-500 focus:ring-primary-100'}`} />{error && <p className="text-xs font-medium text-error-700">{error}</p>}</div>
              <Button type="submit" fullWidth size="lg" loading={creating}><QrCode size={18} />Gerar QR Code Pix</Button>
            </form>
            <div className="mt-5 flex gap-2 rounded-xl bg-surface-50 p-4 text-xs leading-5 text-surface-600"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-success-600" /><p>O sistema só considera a contribuição paga depois da confirmação bancária. Nesse momento, a entrada é lançada automaticamente no Controle Financeiro.</p></div>
          </Card>

          <Card className={`p-5 sm:p-6 ${charge ? '' : 'hidden lg:block'}`}>
            {!charge ? <div className="flex min-h-[360px] flex-col items-center justify-center text-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-100 text-surface-400"><QrCode size={30} /></div><h2 className="mt-5 text-lg font-bold text-surface-950">Seu QR Code aparecerá aqui</h2><p className="mt-2 max-w-sm text-sm leading-6 text-surface-600">Escolha o tipo, informe o valor e gere uma cobrança Pix dinâmica.</p></div> : <div className="text-center"><p className="text-xs font-bold uppercase tracking-widest text-primary-600">{CONTRIBUTION_KIND_LABELS[charge.contribution.tipo]}</p><h2 className="mt-2 text-2xl font-extrabold text-surface-950">{currency.format(charge.contribution.valor_solicitado)}</h2><div className="mx-auto mt-5 max-w-[260px] rounded-2xl border border-surface-200 bg-white p-3">{charge.qrCodeDataUrl ? <img src={charge.qrCodeDataUrl} alt="QR Code Pix para contribuição" className="aspect-square w-full object-contain" /> : <div className="flex aspect-square items-center justify-center text-sm text-surface-500">QR indisponível</div>}</div><p className="mt-4 text-sm font-semibold text-warning-800">Aguardando pagamento</p><p className="mt-1 text-xs text-surface-500">Abra o aplicativo do seu banco e leia o QR Code.</p><Button className="mt-5" variant="outline" onClick={() => void handleCopy()} disabled={!charge.contribution.pix_copia_cola}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? 'Código copiado' : 'Copiar Pix Copia e Cola'}</Button><div className="mt-3"><Button variant="ghost" onClick={() => void handleSync(charge.contribution)} loading={syncingId === charge.contribution.id}><RefreshCw size={16} />Já paguei, atualizar</Button></div></div>}
          </Card>
        </div>

        <Button className="mt-7 w-full sm:w-auto" variant="outline" aria-expanded={showHistory} aria-controls="historico-membro" onClick={() => {if(!showHistory)void loadHistory();setShowHistory(value => !value);}}><History size={18} />{showHistory ? 'Fechar histórico' : 'Ver histórico de contribuições'}</Button>
        {showHistory && <div id="historico-membro">        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <Summary icon={WalletCards} label="Total confirmado" value={currency.format(paidTotal)} />
          <Summary icon={Check} label="Contribuições pagas" value={String(history.filter((item) => item.status === 'pago').length)} />
          <Summary icon={Clock3} label="Aguardando pagamento" value={String(history.filter((item) => effectiveStatus(item) === 'aguardando_pagamento').length)} />
        </div><MemberContributionHistory history={history} loading={loading} error={historyError} onRetry={() => void loadHistory()} syncingId={syncingId} onSync={async id => { await handleSync({id}); document.getElementById('contribua')?.scrollIntoView({ behavior: 'smooth' }); }} /></div>}
      </section>
    </div>
  );
}

function SectionTitle({ icon, eyebrow, title, description }: { icon: ReactNode; eyebrow: string; title: string; description: string }) {
  return <div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700">{icon}</span><div><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-600">{eyebrow}</p><h2 className="mt-1 text-2xl font-extrabold text-surface-950">{title}</h2><p className="mt-1 text-sm leading-6 text-surface-600">{description}</p></div></div>;
}

function MemberNoticesSection({ notices }: { notices: MemberCommunicationNotice[] }) {
  return <section className="pt-6"><SectionTitle icon={<BellRing size={21} />} eyebrow="Avisos" title="Avisos do grupo" description="Comunicados publicados pela liderança deste grupo." /><div className="mt-6 grid gap-4 md:grid-cols-2">{notices.map((notice) => { const tone = notice.tipo === 'urgente' ? 'border-error-200 bg-error-50' : notice.tipo === 'celebracao' ? 'border-success-200 bg-success-50' : notice.tipo === 'aviso' ? 'border-warning-200 bg-warning-50' : 'border-primary-100 bg-primary-50/60'; return <Card key={notice.id} className={`border p-5 ${tone}`}><div className="flex items-start justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wider text-surface-500">{notice.departamento_nome || notice.grupo_nome || notice.congregacao_nome}</p>{notice.fixado && <Pin size={16} className="fill-primary-500 text-primary-600" />}</div><h3 className="mt-2 font-extrabold text-surface-950">{notice.titulo}</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-surface-700">{notice.mensagem}</p>{notice.link_url && <a href={notice.link_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700">{notice.link_rotulo || 'Abrir link'}<ExternalLink size={14} /></a>}</Card>; })}</div></section>;
}

function MemberAgendaSection({ events, loading }: { events: PublicAgendaEvent[]; loading: boolean }) {
  return <section id="agenda" className="scroll-mt-24 pt-6"><SectionTitle icon={<CalendarDays size={21} />} eyebrow="Agenda" title="Destaques e próximos eventos" description="Cultos, encontros e eventos da sua congregação." />{loading ? <LoadingGrid /> : events.length === 0 ? <EmptyPortalSection icon={<CalendarDays size={28} />} title="Nenhuma programação publicada" description="As próximas atividades da sua congregação aparecerão aqui." /> : <div className="mt-6 grid gap-4 md:grid-cols-2">{events.map((event) => { const start = new Date(event.data_inicio); return <Card key={event.id} className="flex gap-4 p-5"><div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-950 text-white"><span className="text-2xl font-extrabold leading-none">{agendaDay.format(start)}</span><span className="mt-1 text-[10px] font-bold uppercase text-primary-400">{agendaMonth.format(start).replace('.', '')}</span></div><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-primary-600">{event.destaque ? '★ Em destaque · ' : ''}{AGENDA_TYPE_LABELS[event.tipo]}</p><h3 className="mt-1 font-extrabold text-surface-950">{event.titulo}</h3><p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-surface-500"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{event.dia_inteiro ? 'Dia inteiro' : agendaTime.format(start)}</span><span className="inline-flex items-center gap-1"><MapPin size={13} />{event.local || 'Local a confirmar'}</span></p></div></Card>; })}</div>}</section>;
}

function MemberPraiseSection({ data, loading }: { data: MemberPraiseData; loading: boolean }) {
  return <section id="louvor" className="scroll-mt-24 pt-6"><SectionTitle icon={<Music2 size={21} />} eyebrow="Louvor" title="Ensaios e repertório para você" description={`Você está na equipe como ${data.integrante.funcao}${data.integrante.instrumento ? ` · ${data.integrante.instrumento}` : ''}.`} />{loading ? <LoadingGrid /> : data.ensaios.length === 0 ? <EmptyPortalSection icon={<Music2 size={28} />} title="Nenhum ensaio próximo" description="Quando o líder publicar um ensaio para a equipe, as informações aparecerão aqui." /> : <div className="mt-6 space-y-5">{data.ensaios.map((rehearsal) => <Card key={rehearsal.id} className="overflow-hidden"><div className="border-b border-surface-100 bg-surface-50 p-5 sm:p-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h3 className="text-lg font-extrabold text-surface-950">{rehearsal.titulo}</h3><p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-surface-600"><span className="inline-flex items-center gap-1.5"><CalendarDays size={15} />{dateTime.format(new Date(rehearsal.inicio))}</span><span className="inline-flex items-center gap-1.5"><MapPin size={15} />{rehearsal.local || 'Local a confirmar'}</span></p></div>{rehearsal.minhaEscala.length > 0 && <span className="w-fit rounded-full bg-success-100 px-3 py-1.5 text-xs font-extrabold text-success-800">Escalado: {rehearsal.minhaEscala.map((item) => item.funcao).join(', ')}</span>}</div>{rehearsal.observacoes && <p className="mt-4 whitespace-pre-line rounded-xl bg-white p-4 text-sm leading-6 text-surface-700">{rehearsal.observacoes}</p>}</div><MemberScaleAnswer eventId={rehearsal.id} start={rehearsal.inicio} /><div className="p-5 sm:p-6"><h4 className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-600">Louvores deste ensaio</h4>{rehearsal.repertorio.length === 0 ? <p className="mt-3 text-sm text-surface-500">O repertório ainda não foi definido pelo líder.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{rehearsal.repertorio.map((item, index) => <div key={item.id} className="rounded-xl border border-surface-200 p-4"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-100 text-xs font-extrabold text-primary-700">{index + 1}</span><div className="min-w-0"><p className="font-extrabold text-surface-950">{item.musica?.titulo || 'Música indisponível'}</p><p className="mt-0.5 text-xs text-surface-500">{item.musica?.artista || 'Artista não informado'}{item.tom || item.musica?.tom ? ` · Tom ${item.tom || item.musica?.tom}` : ''}</p></div></div>{item.musica && <MemberSongLinks song={item.musica} />}</div>)}</div>}</div></Card>)}</div>}</section>;
}

function MemberSongLinks({ song }: { song: PraiseSong }) {
  const links = [
    { url: song.letra_url, label: 'Letra', icon: <FileText size={14} /> },
    { url: song.audio_url, label: 'Áudio', icon: <Headphones size={14} /> },
    { url: song.video_url, label: 'Clipe', icon: <ExternalLink size={14} /> },
  ];
  return <div className="mt-3 flex flex-wrap gap-2">{links.map((link) => link.url && <a key={link.label} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-2.5 py-1.5 text-xs font-bold text-primary-700">{link.icon}{link.label}</a>)}</div>;
}

function MemberCoralSection({ data, loading }: { data: MemberCoralData; loading: boolean }) {
  const role = [data.integrante.funcao, data.integrante.naipe, data.integrante.instrumento].filter(Boolean).join(' · ');
  return <section id="coral" className="scroll-mt-24 pt-6"><SectionTitle icon={<FileMusic size={21} />} eyebrow="Coral" title="Ensaios, cultos e repertório" description={`Sua participação: ${role || 'Integrante do Coral'}${data.maestro ? ` · Maestro ${data.maestro.nome_preferencial || data.maestro.nome_completo}` : ''}.`} />{loading ? <LoadingGrid /> : data.ensaios.length === 0 ? <EmptyPortalSection icon={<FileMusic size={28} />} title="Nenhuma programação próxima" description="Quando o maestro programar um ensaio ou culto, os hinos, partituras e áudios aparecerão aqui." /> : <div className="mt-6 space-y-5">{data.ensaios.map((rehearsal) => <Card key={rehearsal.id} className="overflow-hidden"><div className="border-b border-surface-100 bg-secondary-50 p-5 sm:p-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h3 className="text-lg font-extrabold text-surface-950">{rehearsal.titulo}</h3><p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-surface-600"><span className="inline-flex items-center gap-1.5"><CalendarDays size={15} />{dateTime.format(new Date(rehearsal.inicio))}</span><span className="inline-flex items-center gap-1.5"><MapPin size={15} />{rehearsal.local || 'Local a confirmar'}</span></p></div>{rehearsal.minhaEscala.length > 0 && <span className="w-fit rounded-full bg-success-100 px-3 py-1.5 text-xs font-extrabold text-success-800">Escalado: {rehearsal.minhaEscala.map((item) => `${item.funcao}${item.instrumento ? ` (${item.instrumento})` : ''}`).join(', ')}</span>}</div>{rehearsal.observacoes && <p className="mt-4 whitespace-pre-line rounded-xl bg-white p-4 text-sm leading-6 text-surface-700">{rehearsal.observacoes}</p>}</div><MemberScaleAnswer eventId={rehearsal.id} start={rehearsal.inicio} /><div className="p-5 sm:p-6"><h4 className="text-xs font-extrabold uppercase tracking-[0.14em] text-secondary-600">{rehearsal.tipo === 'culto' ? 'Hinos que cantaremos no culto' : 'Hinos que ensaiaremos'}</h4>{rehearsal.hinos.length === 0 ? <p className="mt-3 text-sm text-surface-500">O repertório ainda não foi definido pelo maestro.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{rehearsal.hinos.map((item, index) => <div key={item.id} className="rounded-xl border border-surface-200 p-4"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary-100 text-xs font-extrabold text-secondary-700">{index + 1}</span><div className="min-w-0"><p className="font-extrabold text-surface-950">{item.hino?.titulo || 'Hino indisponível'}</p><p className="mt-0.5 text-xs text-surface-500">{item.hino?.autor || 'Autor não informado'}{item.tom || item.hino?.tom ? ` · Tom ${item.tom || item.hino?.tom}` : ''}</p></div></div>{item.hino && <CoralHymnMaterials hymn={item.hino} naipe={data.integrante.naipe} />}</div>)}</div>}</div></Card>)}</div>}</section>;
}

function MemberStudiesSection({ studies, loading }: { studies: MemberStudy[]; loading: boolean }) {
  return <section id="estudos" className="scroll-mt-24 pt-6"><SectionTitle icon={<BookOpen size={21} />} eyebrow="Estudos" title="Minhas turmas e próximas aulas" description="Acompanhe os estudos, cursos e classes em que você está matriculado." />{loading ? <LoadingGrid /> : studies.length === 0 ? <EmptyPortalSection icon={<GraduationCap size={28} />} title="Nenhuma turma vinculada" description="Quando a secretaria ou o professor realizar sua matrícula, a turma e as próximas aulas aparecerão aqui." /> : <div className="mt-6 grid gap-4 md:grid-cols-2">{studies.map((study) => <Card key={study.turma_id} className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-primary-600">{TEACHING_CLASS_TYPE_LABELS[study.turma_tipo]}</p><h3 className="mt-1 text-lg font-extrabold text-surface-950">{study.turma_nome}</h3></div><UsersRound size={20} className="shrink-0 text-surface-300" /></div>{study.turma_descricao && <p className="mt-3 text-sm leading-6 text-surface-600">{study.turma_descricao}</p>}<div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-surface-500">{study.dia_semana !== null && <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />{WEEKDAY_LABELS[study.dia_semana]}</span>}{study.horario && <span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{study.horario.slice(0, 5)}</span>}{study.local && <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{study.local}</span>}</div>{study.professor_nome && <p className="mt-3 text-xs text-surface-500"><strong className="text-surface-700">Professor:</strong> {study.professor_nome}</p>}<div className="mt-5 rounded-xl bg-primary-50 p-4">{study.proxima_aula_data ? <><p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary-600">Próxima aula · {dateOnly.format(new Date(`${study.proxima_aula_data}T00:00:00Z`))}</p><p className="mt-1 text-sm font-bold text-surface-900">{study.proxima_aula_titulo}</p>{study.proxima_aula_conteudo && <p className="mt-1 line-clamp-2 text-xs leading-5 text-surface-600">{study.proxima_aula_conteudo}</p>}</> : <p className="text-xs font-semibold text-primary-800">A próxima aula ainda não foi cadastrada.</p>}</div></Card>)}</div>}</section>;
}

function LoadingGrid() {
  return <div className="mt-6 grid gap-4 md:grid-cols-2"><div className="h-44 animate-pulse rounded-2xl bg-surface-100" /><div className="h-44 animate-pulse rounded-2xl bg-surface-100" /></div>;
}

function EmptyPortalSection({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return <Card className="mt-6 flex flex-col items-center px-5 py-10 text-center"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-100 text-surface-400">{icon}</span><h3 className="mt-4 font-extrabold text-surface-950">{title}</h3><p className="mt-2 max-w-lg text-sm leading-6 text-surface-600">{description}</p></Card>;
}

function Summary({ icon: Icon, label, value }: { icon: typeof WalletCards; label: string; value: string }) {
  return <Card className="flex items-center gap-4 p-5"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Icon size={21} /></div><div><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-xl font-extrabold text-surface-950">{value}</p></div></Card>;
}

