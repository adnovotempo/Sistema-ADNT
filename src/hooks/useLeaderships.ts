import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { listMyLeaderships, type Leadership } from '@/services/leadership';

let cache: { user: string; items: Leadership[] } | null = null;

/** Lideranças do membro logado, guardadas enquanto a sessão for a mesma. */
export function useLeaderships() {
  const { session } = useAuth();
  const user = session?.user.id ?? '';
  const [items, setItems] = useState<Leadership[] | null>(() => cache?.user === user ? cache.items : null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void listMyLeaderships()
      .then((result) => { cache = { user, items: result }; if (active) { setItems(result); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [user]);

  return { items: items ?? [], loading: items === null && !error, error };
}
