import { SiteContentSettings } from '@/components/public/SiteContentSettings';
import { SignatureSettings } from '@/components/documentos/SignatureSettings';
import { BirthdaySettings } from '@/components/pessoas/BirthdaySettings';
import { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, KeyRound, Save, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { getCongregationSettings, saveCongregationSettings, updateOwnDisplayName } from '@/services/configuracoes';
import type { CongregationSettingsInput } from '@/types/configuracao';
import { formatCongregationLabel, formatRole, formatScope } from '@/utils/format';
import { PwaInstallCard } from '@/components/pwa/PwaInstallCard';

function emptySettings(congregacaoId: string): CongregationSettingsInput {
  return { congregacao_id: congregacaoId, cnpj: null, telefone: null, whatsapp: null, email: null, site_url: null, instagram_url: null, youtube_url: null, slogan: null, horario_atendimento: null, observacoes: null };
}

function nullable(value: string) { return value.trim() || null; }

export function SettingsPage() {
  const { session } = useAuth();
  const { usuario, permissoes, refresh } = useCurrentUser();
  const { congregacoes, congregacaoAtualId, setCongregacaoAtual } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canViewInstitution = hasPermission('configuracoes.visualizar');
  const canManageInstitution = hasPermission('configuracoes.gerenciar');
  const [settings, setSettings] = useState<CongregationSettingsInput | null>(congregacaoAtualId ? emptySettings(congregacaoAtualId) : null);
  const [displayName, setDisplayName] = useState(usuario?.nome_exibicao ?? '');
  const [loading, setLoading] = useState(false);
  const [savingInstitution, setSavingInstitution] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => { setDisplayName(usuario?.nome_exibicao ?? ''); }, [usuario?.nome_exibicao]);
  useEffect(() => {
    if (!congregacaoAtualId || !canViewInstitution) { setSettings(congregacaoAtualId ? emptySettings(congregacaoAtualId) : null); return; }
    let active = true;
    setLoading(true);
    void getCongregationSettings(congregacaoAtualId)
      .then((item) => { if (active) setSettings(item ?? emptySettings(congregacaoAtualId)); })
      .catch(() => { if (active) showToast('Não foi possível carregar as configurações da congregação.', 'error'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canViewInstitution, congregacaoAtualId, showToast]);

  const permissionsByModule = useMemo(() => permissoes.reduce<Record<string, typeof permissoes>>((groups, permission) => {
    (groups[permission.modulo] ??= []).push(permission);
    return groups;
  }, {}), [permissoes]);

  const setField = (field: keyof CongregationSettingsInput, value: string) => setSettings((current) => current ? { ...current, [field]: nullable(value) } : current);

  const handleSaveInstitution = async () => {
    if (!settings || !canManageInstitution) return;
    if (settings.email && !settings.email.includes('@')) { showToast('Informe um e-mail institucional válido.', 'error'); return; }
    setSavingInstitution(true);
    try { const saved = await saveCongregationSettings(settings); setSettings(saved); showToast('Configurações institucionais salvas.', 'success'); }
    catch { showToast('Não foi possível salvar as configurações institucionais.', 'error'); }
    finally { setSavingInstitution(false); }
  };

  const handleSaveProfile = async () => {
    if (!usuario || displayName.trim().length < 2) { showToast('Informe um nome de exibição válido.', 'error'); return; }
    setSavingProfile(true);
    try { await updateOwnDisplayName(usuario.id, displayName); await refresh(); showToast('Seu perfil foi atualizado.', 'success'); }
    catch { showToast('Não foi possível atualizar seu perfil.', 'error'); }
    finally { setSavingProfile(false); }
  };

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Administração do sistema" title="Configurações" description="Centralize os dados institucionais da congregação, sua conta e a consulta das permissões ativas." />

    <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(330px,0.8fr)]">
      <div className="space-y-6">
        <PwaInstallCard compact allowInstall app="admin" />
        <Card className="overflow-hidden"><div className="border-b border-surface-100 bg-gradient-to-r from-primary-50 to-white p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Building2 size={21} /></span><div><h2 className="font-display text-lg font-extrabold text-surface-950">Dados institucionais</h2><p className="text-sm text-surface-600">Informações administrativas e canais oficiais por congregação.</p></div></div></div><div className="p-5 sm:p-6">
          <Select label="Congregação" value={congregacaoAtualId ?? ''} onChange={(event) => setCongregacaoAtual(event.target.value)} disabled={!congregacoes.length}><option value="" disabled>Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
          {!canViewInstitution ? <div className="mt-5 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900"><p className="font-bold">Acesso institucional restrito</p><p className="mt-1 leading-6">Solicite a permissão <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs">configuracoes.visualizar</code> para consultar estes dados.</p></div> : loading || !settings ? <div className="mt-5 h-72 animate-pulse rounded-xl bg-surface-100" /> : <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input label="CNPJ" value={settings.cnpj ?? ''} onChange={(event) => setField('cnpj', event.target.value)} placeholder="00.000.000/0000-00" disabled={!canManageInstitution} />
            <Input label="E-mail institucional" type="email" value={settings.email ?? ''} onChange={(event) => setField('email', event.target.value)} placeholder="contato@igreja.org.br" disabled={!canManageInstitution} />
            <Input label="Telefone" value={settings.telefone ?? ''} onChange={(event) => setField('telefone', event.target.value)} placeholder="+55 (19) 0000-0000" disabled={!canManageInstitution} />
            <Input label="WhatsApp" value={settings.whatsapp ?? ''} onChange={(event) => setField('whatsapp', event.target.value)} placeholder="+55 (19) 99999-9999" disabled={!canManageInstitution} />
            <Input label="Site" type="url" value={settings.site_url ?? ''} onChange={(event) => setField('site_url', event.target.value)} placeholder="https://..." disabled={!canManageInstitution} />
            <Input label="Instagram" type="url" value={settings.instagram_url ?? ''} onChange={(event) => setField('instagram_url', event.target.value)} placeholder="https://instagram.com/..." disabled={!canManageInstitution} />
            <Input label="YouTube" type="url" value={settings.youtube_url ?? ''} onChange={(event) => setField('youtube_url', event.target.value)} placeholder="https://youtube.com/@..." disabled={!canManageInstitution} />
            <Input label="Horário de atendimento" value={settings.horario_atendimento ?? ''} onChange={(event) => setField('horario_atendimento', event.target.value)} placeholder="Segunda a sexta, 9h às 17h" disabled={!canManageInstitution} />
            <Input label="Slogan" containerClassName="sm:col-span-2" value={settings.slogan ?? ''} onChange={(event) => setField('slogan', event.target.value)} placeholder="Mensagem institucional" disabled={!canManageInstitution} />
            <div className="sm:col-span-2"><Textarea label="Observações internas" value={settings.observacoes ?? ''} onChange={(event) => setField('observacoes', event.target.value)} disabled={!canManageInstitution} /></div>
            {canManageInstitution && <div className="flex justify-end sm:col-span-2"><Button onClick={() => void handleSaveInstitution()} loading={savingInstitution}><Save size={17} />Salvar dados institucionais</Button></div>}
          </div>}
        </div></Card>

        <Card className="p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary-100 text-secondary-700"><ShieldCheck size={21} /></span><div><h2 className="font-display text-lg font-extrabold text-surface-950">Permissões ativas</h2><p className="text-sm text-surface-600">A segurança final continua protegida pelas regras RLS do banco.</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2">{Object.entries(permissionsByModule).map(([module, items]) => <div key={module} className="rounded-xl border border-surface-200 bg-surface-50 p-4"><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-surface-500">{module}</p><div className="mt-3 space-y-2">{items.map((permission) => <div key={permission.id} className="flex items-start gap-2 text-sm text-surface-700"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success-600" /><span>{permission.nome}</span></div>)}</div></div>)}</div></Card>
      </div>

      <div className="space-y-6">
        <Card className="p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserRound size={21} /></span><div><h2 className="font-display text-lg font-extrabold text-surface-950">Minha conta</h2><p className="text-sm text-surface-600">Dados da sessão administrativa atual.</p></div></div><div className="mt-6 space-y-4"><Input label="Nome de exibição" value={displayName} onChange={(event) => setDisplayName(event.target.value)} /><Input label="E-mail" value={session?.user.email ?? ''} disabled /><div className="grid grid-cols-2 gap-3"><Info label="Função" value={usuario ? formatRole(usuario.role) : '—'} /><Info label="Escopo" value={usuario ? formatScope(usuario.scope) : '—'} /></div><Button className="w-full" onClick={() => void handleSaveProfile()} loading={savingProfile}><Save size={17} />Atualizar meu perfil</Button></div></Card>
        <Card className="p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-100 text-surface-700"><KeyRound size={21} /></span><div><h2 className="font-display text-lg font-extrabold text-surface-950">Segurança</h2><p className="text-sm text-surface-600">Proteções aplicadas ao acesso.</p></div></div><div className="mt-5 space-y-3"><SecurityItem title="Sessão autenticada" description="Acesso vinculado ao UUID atual." /><SecurityItem title="Permissões por módulo" description="Menus e ações respeitam as concessões individuais." /><SecurityItem title="Escopo da congregação" description="O banco limita os registros permitidos ao usuário." /></div></Card>
        <Card className="flex items-center gap-3 border-primary-200 bg-primary-50 p-5"><Settings size={20} className="shrink-0 text-primary-700" /><p className="text-sm leading-6 text-primary-900">A logo oficial, a identidade visual e a pesquisa geral são configurações globais desta versão do sistema.</p></Card>
      </div>
    </div>
    {canViewInstitution && congregacaoAtualId && <BirthdaySettings congregacaoId={congregacaoAtualId} canEdit={canManageInstitution} />}
    {canManageInstitution && usuario?.scope === 'global' && <SignatureSettings />}
    {canManageInstitution && usuario?.scope === 'global' && <SiteContentSettings />}
  </div>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-surface-200 bg-surface-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1 text-sm font-bold text-surface-800">{value}</p></div>; }
function SecurityItem({ title, description }: { title: string; description: string }) { return <div className="flex gap-3 rounded-xl bg-surface-50 p-3"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success-600" /><div><p className="text-sm font-bold text-surface-900">{title}</p><p className="mt-0.5 text-xs leading-5 text-surface-500">{description}</p></div></div>; }
