import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthContextValue, AuthSession, AuthStatus, LoginCredentials, LoginResult } from '@/types/auth';
import { supabase } from '@/lib/supabase';
import { clearSignatureCache } from '@/services/assinaturas';

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapSession(session: { user: { id: string; email?: string; user_metadata?: Record<string, unknown> }; access_token?: string } | null): AuthSession | null {
  if (!session) return null;
  const metadata = session.user.user_metadata ?? {};
  const name = typeof metadata.full_name === 'string'
    ? metadata.full_name
    : typeof metadata.name === 'string'
      ? metadata.name
      : null;
  const avatarUrl = typeof metadata.avatar_url === 'string' ? metadata.avatar_url : null;
  return {
    user: { id: session.user.id, email: session.user.email ?? null, name, avatarUrl },
    accessToken: session.access_token ?? null,
  };
}

// Ao voltar para a aba do navegador, o Supabase reemite a mesma sessão. Manter o
// objeto atual evita refazer a verificação de acesso e bloquear a tela. Logout,
// expiração e troca de conta continuam alterando a sessão imediatamente.
function keepSameUser(current: AuthSession | null, next: AuthSession | null): AuthSession | null {
  if (!current || !next) return next;
  const same = current.user.id === next.user.id && current.user.email === next.user.email
    && current.user.name === next.user.name && current.user.avatarUrl === next.user.avatarUrl;
  return same ? current : next;
}

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (normalized.includes('email not confirmed')) return 'Este e-mail ainda não foi confirmado.';
  if (normalized.includes('too many requests')) return 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
  if (normalized.includes('network')) return 'Não foi possível conectar ao servidor. Verifique sua internet.';
  return 'Não foi possível entrar. Confira seus dados e tente novamente.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession((current) => keepSameUser(current, mapSession(data.session)));
      setStatus(data.session ? 'authenticated' : 'unauthenticated');
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // Entrou ou saiu alguém: as assinaturas em memória são buscadas de novo.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') clearSignatureCache();
      if (!mounted) return;
      setSession((current) => keepSameUser(current, mapSession(nextSession)));
      setStatus(nextSession ? 'authenticated' : 'unauthenticated');
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<LoginResult> => {
    const { data, error } = await supabase.auth.signInWithPassword(credentials);
    if (error) return { success: false, error: translateAuthError(error.message) };
    setSession(mapSession(data.session));
    setStatus('authenticated');
    return { success: true };
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    // As assinaturas em memória não ficam para a próxima pessoa que usar o aparelho.
    clearSignatureCache();
    setSession(null);
    setStatus('unauthenticated');
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<LoginResult> => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { success: false, error: 'Não foi possível definir a senha. Solicite um novo convite.' };
    return { success: true };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    session,
    loading: status === 'loading',
    login,
    logout,
    updatePassword,
  }), [login, logout, session, status, updatePassword]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
