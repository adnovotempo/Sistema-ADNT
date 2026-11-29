import { LOGO_URL, isStandaloneDisplay } from '@/lib/appPaths';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import { useMember } from '@/hooks/useMember';

export function MemberLoginPage() {
  const { status, session, login, logout } = useAuth();
  const { accessStatus, resolvedUserId, refresh } = useMember();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const from = (location.state as { from?: string } | null)?.from || '/membro';
  const sessionMatches = status === 'authenticated' && !!session && resolvedUserId === session.user.id;

  useEffect(() => {
    if (status === 'authenticated' && session && accessStatus === 'authorized' && resolvedUserId === session.user.id) {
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
      return;
    }
    navigate(from, { replace: true });
  };

  const handleSwitchAccount = async () => {
    await logout();
    setError(null);
  };

  if (status === 'authenticated' && !sessionMatches) return <LoadingScreen message="Verificando seu acesso..." />;

  if (status === 'authenticated' && sessionMatches && (accessStatus === 'unauthorized' || accessStatus === 'error')) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-50 px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-surface-200 bg-white p-7 text-center shadow-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><UserRound size={26} /></div>
          <h1 className="mt-5 text-2xl font-extrabold text-surface-950">Conta não vinculada ao Portal do Membro</h1>
          <p className="mt-3 text-sm leading-6 text-surface-600">Peça à secretaria da igreja para vincular seu e-mail ao seu cadastro de pessoa.</p>
          <div className="mt-6 flex flex-col gap-3"><Button onClick={() => void handleSwitchAccount()}>Entrar com outra conta</Button>{accessStatus === 'error' && <Button variant="outline" onClick={() => void refresh()}>Tentar novamente</Button>}<Link to="/" className="text-sm font-semibold text-surface-600 hover:text-primary-700">Voltar ao site</Link></div>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[0.9fr_1.1fr]">
      <section className="relative hidden overflow-hidden bg-surface-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 top-0 h-96 w-96 animate-float rounded-full bg-primary-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-accent-500/10 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-3"><img src={LOGO_URL} alt="AD Novo Tempo" className="h-12 w-auto object-contain brightness-0 invert" /><div><p className="font-display font-extrabold">AD Novo Tempo</p><p className="text-xs text-surface-400">Portal do Membro</p></div></Link>
        <div className="relative max-w-md pb-12"><div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600/20 text-primary-300"><UserRound size={24} /></div><p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-400">Sua área pessoal</p><h1 className="mt-4 text-4xl font-extrabold leading-tight">Contribua e acompanhe seu histórico com segurança.</h1><p className="mt-5 text-sm leading-7 text-surface-400">Seus dados financeiros são confidenciais e visíveis somente para você e para a tesouraria autorizada.</p></div>
        <p className="relative text-xs text-surface-500">Pagamentos confirmados diretamente pelo Sicredi.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-md animate-fade-in-up">
          {isStandaloneDisplay() ? <div className="mb-12" /> : <Link to="/" className="mb-12 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 transition hover:text-primary-700"><ArrowLeft size={16} />Voltar ao site</Link>}
          <div className="mb-8 lg:hidden"><img src={LOGO_URL} alt="AD Novo Tempo" className="h-12 w-auto object-contain" /><p className="mt-4 font-display text-xl font-extrabold text-surface-950">Portal do Membro</p></div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Bem-vindo</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-surface-950">Acessar minha conta</h2>
          <p className="mt-3 text-sm leading-6 text-surface-600">Use o e-mail convidado pela secretaria e sua senha pessoal.</p>
          <form onSubmit={(event) => void handleSubmit(event)} className="mt-8 space-y-5"><Input label="E-mail" type="email" name="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" icon={<Mail size={17} />} /><Input label="Senha" type="password" name="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Digite sua senha" icon={<LockKeyhole size={17} />} error={error ?? undefined} /><Button type="submit" fullWidth size="lg" loading={loading}>Entrar</Button></form>
          <p className="mt-8 text-center text-xs leading-5 text-surface-500">Ainda não possui acesso? Solicite o convite à secretaria da igreja.</p>
          {!isStandaloneDisplay() && <p className="mt-4 text-center"><Link to="/login" className="text-xs font-semibold text-surface-500 hover:text-primary-700">Acesso administrativo</Link></p>}
          <LegalLinks className="mt-6 justify-center text-xs text-surface-500" />
        </div>
      </section>
    </main>
  );
}
