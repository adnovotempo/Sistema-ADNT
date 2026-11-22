import { useEffect, useState } from 'react';

export function useDashboardResource<T>(key: string | null, load: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; error?: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    let active = true;
    setState(null);
    void load().then((data) => {
      if (active) setState({ key, data });
    }).catch(() => {
      if (active) setState({ key, error: true });
    });
    return () => { active = false; };
  }, [key, load, attempt]);
  // Never render a previous user's or congregation's results during a scope change.
  const current = key && state?.key === key ? state : null;
  return {
    data: current?.data,
    error: Boolean(current?.error),
    loading: Boolean(key && !current),
    retry: () => { setState(null); setAttempt((value) => value + 1); },
  };
}
