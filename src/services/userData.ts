import { useSyncExternalStore } from 'react';
import { applyAction, parseState, type Action, type MatchState } from '../utils/matches';
import { SAVED_STORAGE_KEY } from '../utils/logic';
import { api, ApiError, type User } from './api';

export interface UserDataAdapter { load(): Promise<MatchState>; apply(a: Action): Promise<MatchState> }
const KEY = 'interactup.matches.v1';
type Storage = { read(k: string): string | null; write(k: string, v: string): void };
const browser: Storage = { read: (k) => localStorage.getItem(k), write: (k, v) => localStorage.setItem(k, v) };

export function guestAdapter(storage: Storage = browser): UserDataAdapter {
  const load = async () => {
    const raw = storage.read(KEY);
    const state = parseState(raw);
    if (!raw) {
      const old = JSON.parse(storage.read(SAVED_STORAGE_KEY) ?? '[]');
      if (Array.isArray(old)) return { ...state, saved: old.filter((x): x is string => typeof x === 'string') };
    }
    return state;
  };
  return {
    load,
    apply: async (a) => { const next = applyAction(await load(), a); storage.write(KEY, JSON.stringify(next)); return next; },
  };
}
const calls: { [A in Action as A['type']]: (a: any) => [string, string, unknown?] } = {
  save: (a) => [a.on ? 'PUT' : 'DELETE', `/me/saved/${encodeURIComponent(a.id)}`],
  decide: (a) => ['POST', '/me/decisions', { id: a.id, decision: a.decision }],
  undo: () => ['DELETE', '/me/decisions/last'],
  profile: (a) => ['PUT', '/me/profile', a.profile],
  clear: () => ['DELETE', '/me/data'],
};
export const accountAdapter: UserDataAdapter = {
  load: () => api('GET', '/me/state'),
  apply: (a) => api(...calls[a.type](a)),
};

interface Snapshot { data: MatchState; user: User | null; loading: boolean; error: string }
let snap: Snapshot = { data: parseState(null), user: null, loading: true, error: '' };
let adapter = guestAdapter();
const listeners = new Set<() => void>();
const set = (p: Partial<Snapshot>) => { snap = { ...snap, ...p }; listeners.forEach((l) => l()); };
// One operation at a time, so quick clicks reach the server in order.
let queue: Promise<unknown> = Promise.resolve();
const enqueue = (job: () => Promise<void>) => (queue = queue.then(job).catch(async (e) => {
  if (e instanceof ApiError && e.status === 401 && snap.user) {
    adapter = guestAdapter();
    set({ user: null, data: await adapter.load(), loading: false, error: 'Your session expired. Please log in again.' });
  } else set({ loading: false, error: e instanceof Error ? e.message : 'Request failed.' });
}));

export const dispatch = (a: Action) => enqueue(async () => set({ data: await adapter.apply(a), error: '' }));
export const refresh = () => enqueue(async () => {
  set({ loading: true, error: '' });
  // No server or no session both mean guest mode.
  const user = await api<User>('GET', '/auth/me').catch(() => null);
  adapter = user ? accountAdapter : guestAdapter();
  set({ user, data: await adapter.load(), loading: false });
});
// Removes the browser copy, so it cannot be imported into a second account.
export const importGuestData = () => enqueue(async () => {
  const data = await api<MatchState>('POST', '/me/import', await guestAdapter().load());
  localStorage.removeItem(KEY);
  localStorage.removeItem(SAVED_STORAGE_KEY);
  set({ data, error: '' });
});

let started = false;
const subscribe = (l: () => void) => {
  listeners.add(l);
  if (!started) { started = true; void refresh(); }
  return () => { listeners.delete(l); };
};
export const useUserData = () => {
  const s = useSyncExternalStore(subscribe, () => snap, () => snap);
  return [s.data, dispatch, s] as const;
};
