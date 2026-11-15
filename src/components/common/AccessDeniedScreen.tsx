import { ShieldAlert, ShieldX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';

interface AccessDeniedScreenProps {
  mode: 'unauthorized' | 'error';
  onRetry?: () => void;
}

export function AccessDeniedScreen({ mode, onRetry }: AccessDeniedScreenProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const isError = mode === 'error';

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-50 px-4 py-12">
      <div className="w-full max-w-md text-center">
        <div
          className={`mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl ${
            isError ? 'bg-warning-50 text-warning-600' : 'bg-error-50 text-error-600'
          }`}
        >
          {isError ? <ShieldAlert size={30} /> : <ShieldX size={30} />}
        </div>
        <h1 className="text-2xl font-bold text-surface-950">
          {isError ? 'Não foi possível verificar seu acesso' : 'Acesso administrativo não autorizado'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-surface-600">
          {isError
            ? 'Ocorreu um problema ao verificar sua autorização. Tente novamente em instantes.'
            : 'Sua conta não possui acesso ao painel administrativo. Se você acredita que isso é um engano, procure a Secretaria Geral.'}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {isError && onRetry && (
            <Button onClick={onRetry}>Tentar novamente</Button>
          )}
          <Button variant="outline" onClick={() => navigate('/')}>Voltar ao site</Button>
          <Button variant="ghost" onClick={() => void logout()}>Sair da conta</Button>
        </div>
      </div>
    </main>
  );
}
