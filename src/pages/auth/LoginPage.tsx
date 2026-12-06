import { LOGO_URL, isStandaloneDisplay } from '@/lib/appPaths';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
    <main className="grid min-h-screen bg-white lg:grid-cols-[0.9fr_1.1fr]">
      <section className="relative hidden overflow-hidden bg-surface-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 top-0 h-96 w-96 animate-float rounded-full bg-primary-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-accent-500/10 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3">
          <img src={LOGO_URL} alt="AD Novo Tempo" className="h-12 w-auto object-contain brightness-0 invert" />
          <div>
            <p className="font-display font-extrabold">AD Novo Tempo</p>
            <p className="text-xs text-surface-400">Assembleia de Deus</p>
          </div>
        </Link>
        <div className="relative max-w-md pb-12">
          <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600/20 text-primary-300">
            <ShieldCheck size={24} />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-400">Área administrativa</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight">
            Cuidar da igreja também é uma forma de servir.
          </h1>
          <p className="mt-5 text-sm leading-7 text-surface-400">
            Acesse o sistema para acompanhar a gestão da nossa comunidade com responsabilidade e propósito.
          </p>
        </div>
        <p className="relative text-xs text-surface-500">Acesso restrito a usuários autorizados.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-md animate-fade-in-up">
          {isStandaloneDisplay() ? <div className="mb-12" /> : <Link
            to="/"
            className="mb-12 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 transition hover:text-primary-700"
          >
            <ArrowLeft size={16} />
            Voltar ao site
          </Link>}
          <div className="mb-9 lg:hidden">
            <img src={LOGO_URL} alt="AD Novo Tempo" className="h-12 w-auto object-contain" />
            <p className="mt-4 font-display text-xl font-extrabold text-surface-950">Acesso administrativo</p>
          </div>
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
            <Button type="submit" fullWidth size="lg" loading={loading}>
              Entrar
            </Button>
          </form>
          <p className="mt-8 text-center text-xs leading-5 text-surface-500">
            O acesso é criado e autorizado pela administração da igreja.
          </p>
          <p className="mt-3 text-center text-[11px] leading-5 text-surface-400">Ao acessar, você se compromete a tratar os dados da igreja com sigilo, conforme a LGPD.</p>
          <LegalLinks className="mt-4 justify-center text-xs text-surface-500" />
        </div>
      </section>
    </main>
  );
}
