import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Opportunity } from '../data/opportunities';

/** The only source of listings. No bundled fallback: failures are shown. */
export function useApi<T>(path: string, initial: T) {
  const [value, setValue] = useState({ data: initial, loading: true, error: '' });
  const reload = useCallback(() => api<T>('GET', path)
    .then((data) => setValue({ data, loading: false, error: '' }))
    .catch((e: Error) => setValue({ data: initial, loading: false, error: e.message })), [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { ...value, reload };
}
const none: Opportunity[] = [];
export function useOpportunities() {
  const { data, ...rest } = useApi('/opportunities', none);
  return { items: data, ...rest };
}
