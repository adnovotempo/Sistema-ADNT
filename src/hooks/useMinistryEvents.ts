import { useCallback, useEffect, useRef, useState } from 'react';
import { listMinistryEvents, listUnavailability, type MinistryEvent, type MinistryModule, type MinistryTeamMember, type MinistryUnavailability } from '@/services/ministry';
import { isDatabaseStructurePending } from '@/utils/databaseErrors';

/** Escalas e indisponibilidades da congregação selecionada. */
export function useMinistryEvents(module: MinistryModule, congregation: string | null, team: MinistryTeamMember[]) {
  const [events, setEvents] = useState<MinistryEvent[]>([]);
  const [unavailable, setUnavailable] = useState<MinistryUnavailability[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'pending' | 'error'>('loading');
  const request = useRef(0);
  const people = team.map((member) => member.pessoa_id).join(',');

  const reload = useCallback(async () => {
    if (!congregation) return;
    const current = ++request.current;
    try {
      const [eventItems, unavailableItems] = await Promise.all([listMinistryEvents(module, congregation), listUnavailability(people ? people.split(',') : [])]);
      if (current !== request.current) return;
      setEvents(eventItems); setUnavailable(unavailableItems); setStatus('ready');
    } catch (cause) {
      if (current === request.current) setStatus(isDatabaseStructurePending(cause) ? 'pending' : 'error');
    }
  }, [congregation, module, people]);

  useEffect(() => { setStatus('loading'); setEvents([]); void reload(); }, [reload]);
  return { events, unavailable, status, reload };
}
