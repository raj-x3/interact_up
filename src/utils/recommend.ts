import type { Opportunity } from '../data/opportunities';
export interface Profile { audience: string; mode: string; interests: string[] }
export const EMPTY_PROFILE: Profile = { audience: '', mode: '', interests: [] };
export function reasons(o: Opportunity, p: Profile = EMPTY_PROFILE): string[] {
  const out: string[] = [];
  if (p.interests.includes(o.category)) out.push(`you're interested in ${o.category}`);
  if (p.audience && o.audience.some((a) => a === p.audience)) out.push(`it is listed for ${p.audience}`);
  if (p.mode && o.mode === p.mode) out.push(`it matches your ${p.mode} preference`);
  return out;
}
// Stable sort: more matching reasons first, otherwise original order.
export const rank = (list: Opportunity[], p?: Profile) => [...list].sort((a, b) => reasons(b, p).length - reasons(a, p).length);
