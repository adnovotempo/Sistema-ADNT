import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { getCurrentMemberProfile } from '@/services/memberPortal';
import type { MemberContextValue, MemberProfile } from '@/types/member';

export const MemberContext = createContext<MemberContextValue | undefined>(undefined);

export function MemberProvider({ children }: { children: ReactNode }) {
  const { status, session } = useAuth();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [accessStatus, setAccessStatus] = useState<MemberContextValue['accessStatus']>('idle');
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentUserId = session?.user.id;
    if (status !== 'authenticated' || !currentUserId) {
      requestId.current += 1;
      setProfile(null);
      setResolvedUserId(null);
      setAccessStatus('idle');
      return;
    }

    const currentRequest = ++requestId.current;
    setProfile(null);
    setResolvedUserId(null);
    setAccessStatus('loading');

    try {
      const loadedProfile = await getCurrentMemberProfile();
      if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;
      setProfile(loadedProfile);
      setResolvedUserId(currentUserId);
      setAccessStatus(loadedProfile?.ativo ? 'authorized' : 'unauthorized');
    } catch {
      if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;
      setProfile(null);
      setResolvedUserId(currentUserId);
      setAccessStatus('error');
    }
  }, [session, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<MemberContextValue>(() => ({
    profile,
    accessStatus,
    resolvedUserId,
    refresh: load,
  }), [accessStatus, load, profile, resolvedUserId]);

  return <MemberContext.Provider value={value}>{children}</MemberContext.Provider>;
}
