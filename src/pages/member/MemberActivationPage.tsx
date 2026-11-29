import { LOGO_URL } from '@/lib/appPaths';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { useState, type FormEvent } from 'react';
import { CheckCircle2, LockKeyhole } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';

export function MemberActivationPage() {
  const { status, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.');
    if (password !== confirmation) return setError('As senhas não coincidem.');
    setError('');
    setLoading(true);
    const result = await updatePassword(password);
    if (!result.success) {
      setError(result.error ?? 'Não foi possível definir a senha.');
      setLoading(false);
      return;
    }
    navigate('/membro', { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-50 px-5 py-12">
      <div className="w-full max-w-md animate-fade-in-up rounded-2xl border border-surface-200 bg-white p-7 shadow-elevated sm:p-8">
        <img src={LOGO_URL} alt="AD Novo Tempo" className="h-12 w-auto object-contain" />
        <div className="mt-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><CheckCircle2 size={24} /></div>
        <h1 className="mt-5 text-2xl font-extrabold text-surface-950">Ativar Portal do Membro</h1>
        <p className="mt-2 text-sm leading-6 text-surface-600">Defina uma senha pessoal para concluir seu primeiro acesso.</p>
        {status !== 'authenticated' ? <div className="mt-6 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-800">Este convite expirou ou é inválido. Solicite um novo convite à secretaria.</div> : <form className="mt-7 space-y-5" onSubmit={(event) => void handleSubmit(event)}><Input name="password" type="password" label="Nova senha" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" icon={<LockKeyhole size={17} />} /><Input name="confirmation" type="password" label="Confirmar senha" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" icon={<LockKeyhole size={17} />} error={error || undefined} /><Button type="submit" fullWidth loading={loading}>Ativar minha conta</Button></form>}
        <Link to="/membro/login" className="mt-6 block text-center text-sm font-semibold text-surface-600 hover:text-primary-700">Voltar ao login</Link>
        <LegalLinks className="mt-5 justify-center text-xs text-surface-500" />
      </div>
    </main>
  );
}
