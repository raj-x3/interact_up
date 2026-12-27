export type Decision = 'match' | 'pass';
export interface MatchState { history: { id: string; decision: Decision }[]; saved: string[]; records?: import('../data/opportunities').Opportunity[]; profile?: import('./recommend').Profile }
export const EMPTY: MatchState = { history: [], saved: [] };
export const decide = (s: MatchState, id: string, decision: Decision): MatchState =>
  s.history.some((h) => h.id === id) ? s : { ...s, history: [...s.history, { id, decision }] };
export const undo = (s: MatchState): MatchState => ({ ...s, history: s.history.slice(0, -1) });
export const toggleSave = (s: MatchState, id: string): MatchState => ({
  ...s, saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [...s.saved, id],
});
// A small or slow drag never decides.
export const swipeResult = (dx: number, ms: number): Decision | null =>
  Math.abs(dx) > 110 || (Math.abs(dx) > 45 && Math.abs(dx) / Math.max(ms, 1) > 0.6) ? (dx > 0 ? 'match' : 'pass') : null;
export function parseState(raw: string | null): MatchState {
  try {
    const v = JSON.parse(raw ?? '');
    return Array.isArray(v.history) && Array.isArray(v.saved) ? v : EMPTY;
  } catch { return EMPTY; }
}

export type Action =
  | { type: 'save'; id: string; on: boolean }
  | { type: 'decide'; id: string; decision: Decision }
  | { type: 'undo' }
  | { type: 'profile'; profile: import('./recommend').Profile }
  | { type: 'clear' };
export function applyAction(s: MatchState, a: Action): MatchState {
  switch (a.type) {
    case 'save': return s.saved.includes(a.id) === a.on ? s : toggleSave(s, a.id);
    case 'decide': return decide(s, a.id, a.decision);
    case 'undo': return undo(s);
    case 'profile': return { ...s, profile: a.profile };
    case 'clear': return EMPTY;
  }
}
