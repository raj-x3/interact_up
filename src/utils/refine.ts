import type { Opportunity } from '../data/opportunities';
export const EMPTY_EXTRA = { location: '', organization: '', skill: '', sort: 'newest' };
// The input arrives newest first; listings without a deadline sort last.
export function refine(items: Opportunity[], f: typeof EMPTY_EXTRA) {
  const skill = f.skill.trim().toLowerCase();
  const out = items.filter((o) => (!f.location || o.locationLabel === f.location) && (!f.organization || o.organization === f.organization) &&
    (!skill || (o.skills ?? '').toLowerCase().includes(skill)));
  return f.sort === 'deadline' ? out.sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')) : out;
}
