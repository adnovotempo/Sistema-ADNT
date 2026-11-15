import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Loader2, Mail, ShieldCheck, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/hooks/useToast';
import {
  getMemberPortalAccess,
  inviteMemberPortalAccess,
  resendMemberPortalAccess,
  setMemberPortalAccessActive,
} from '@/services/memberPortal';
import type { MemberPortalAccess } from '@/types/member';

interface MemberPortalAccessCardProps {
  pessoaId: string;
  email: string | null;
}

export function MemberPortalAccessCard({ pessoaId, email }: MemberPortalAccessCardProps) {
  const { showToast } = useToast();
  const [access, setAccess] = useState<MemberPortalAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const loadAccess = useCallback(async () => {
    setLoading(true);
    try {
      setAccess(await getMemberPortalAccess(pessoaId));
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, [pessoaId]);

  useEffect(() => {
    void loadAccess();
  }, [loadAccess]);

  const handleInvite = async () => {
    if (!email) return;
    setWorking(true);
    try {
      const { invited } = await inviteMemberPortalAccess(pessoaId, email);
      await loadAccess();
      showToast(invited
        ? 'Convite solicitado ao Supabase e acesso vinculado.'
        : 'Conta existente vinculada ao portal. Nenhum novo convite foi solicitado.', 'success');
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'Não foi possível enviar o convite.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleToggle = async () => {
    if (!access) return;
    setWorking(true);
    try {
      await setMemberPortalAccessActive(pessoaId, !access.ativo);
      setAccess({ ...access, ativo: !access.ativo });
      showToast(access.ativo ? 'Acesso do membro desativado.' : 'Acesso do membro reativado.', 'success');
    } catch {
      showToast('Não foi possível alterar o acesso do membro.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleResend = async () => {
    if (!email || !access?.ativo) return;
    setWorking(true);
    try {
      await resendMemberPortalAccess(pessoaId, email);
      showToast('Reenvio do link para definir a senha solicitado ao Supabase.', 'success');
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'Não foi possível solicitar o reenvio.', 'error');
    } finally {
      setWorking(false);
    }
  };

  return (
    <Card className="mt-6 p-5 sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
            <KeyRound size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-surface-950">Acesso ao Portal do Membro</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-surface-600">
              Permite que esta pessoa gere cobranças Pix e consulte somente o próprio histórico de contribuições.
            </p>
          </div>
        </div>
        {loading ? (
          <Loader2 size={20} className="animate-spin text-surface-400" />
        ) : unavailable ? (
          <div className="flex flex-wrap items-center gap-2">
            <span role="status" className="text-sm text-warning-800">Não foi possível consultar o acesso ao portal.</span>
            <Button variant="outline" onClick={() => void loadAccess()}>Tentar novamente</Button>
          </div>
        ) : access ? (
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${access.ativo ? 'bg-success-100 text-success-800' : 'bg-surface-100 text-surface-700'}`}>
            {access.ativo ? <ShieldCheck size={14} /> : <ShieldOff size={14} />}
            {access.ativo ? 'Acesso ativo' : 'Acesso desativado'}
          </span>
        ) : null}
      </div>

      {!loading && !unavailable && (
        <div className="mt-5 rounded-xl border border-surface-200 bg-surface-50 p-4">
          <div className="flex items-center gap-2 text-sm text-surface-700"><Mail size={16} className="text-surface-500" /><span>{email || 'Cadastre um e-mail para enviar o convite.'}</span></div>
          <div className="mt-4 flex flex-wrap gap-2">
            {access?.ativo && <Button onClick={() => void handleResend()} loading={working} disabled={!email}>Reenviar link de acesso</Button>}
            {!access ? (
              <Button onClick={() => void handleInvite()} loading={working} disabled={!email}>Enviar convite de acesso</Button>
            ) : (
              <Button variant="outline" onClick={() => void handleToggle()} loading={working}>{access.ativo ? 'Desativar acesso' : 'Reativar acesso'}</Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
