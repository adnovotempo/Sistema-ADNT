import { AuthShell } from '@/components/auth/AuthShell';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { FormEvent, useEffect, useState } from 'react';
import { LockKeyhole, Mail } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { AccessDeniedScreen } from '@/components/common/AccessDeniedScreen';
import { useAuth } from '@/hooks/useAuth';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export function LoginPage() {
  const { status, session, login } = useAuth();
  const { accessStatus, resolvedUserId, refresh } = useCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const sessionMatches = status === 'authenticated' && !!session && resolvedUserId === session.user.id;

  useEffect(() => {
    if (status !== 'authenticated' || !session) return;
    if (accessStatus === 'authorized' && resolvedUserId === session.user.id) {
      navigate(from, { replace: true });
    }
  }, [accessStatus, from, navigate, resolvedUserId, session, status]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const result = await login({ email: email.trim(), password });
    if (!result.success) {
      setError(result.error ?? 'Não foi possível entrar.');
      setLoading(false);
    } else {
      navigate(from, { replace: true });
    }
  };

  if (status === 'authenticated') {
    if (!sessionMatches) {
      return <LoadingScreen message="Verificando autorização..." />;
    }
    if (accessStatus === 'unauthorized') {
      return <AccessDeniedScreen mode="unauthorized" />;
    }
    if (accessStatus === 'error') {
      return <AccessDeniedScreen mode="error" onRetry={() => void refresh()} />;
    }
  }

  return (
    <AuthShell
      area="Assembleia de Deus"
      mobileTitle="Acesso administrativo"
      eyebrow="Área administrativa"
      title="Cuidar da igreja também é"
      accent="uma forma de servir."
      description="Acesse o sistema para acompanhar a gestão da nossa comunidade com responsabilidade e propósito."
      footnote="Acesso restrito a usuários autorizados."
    >
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Bem-vindo de volta</p>
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-surface-950">Entrar no sistema</h2>
      <p className="mt-3 text-sm leading-6 text-surface-600">
        Use suas credenciais para acessar o painel administrativo.
      </p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <Input
          label="E-mail"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="seu@email.com"
          icon={<Mail size={17} />}
        />
        <Input
          label="Senha"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Digite sua senha"
          icon={<LockKeyhole size={17} />}
          error={error ?? undefined}
        />
        <Button type="submit" fullWidth size="lg" loading={loading} className="sheen">
          Entrar
        </Button>
      </form>
      <p className="mt-8 text-center text-xs leading-5 text-surface-500">
        O acesso é criado e autorizado pela administração da igreja.
      </p>
      <p className="mt-3 text-center text-[11px] leading-5 text-surface-400">Ao acessar, você se compromete a tratar os dados da igreja com sigilo, conforme a LGPD.</p>
      <LegalLinks className="mt-4 justify-center text-xs text-surface-500" />
    </AuthShell>
  );
}
