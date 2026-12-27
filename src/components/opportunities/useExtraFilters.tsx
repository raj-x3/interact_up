import { useMemo, useState } from 'react';
import type { Opportunity } from '../../data/opportunities';
import { rank, type Profile } from '../../utils/recommend';
import { refine, EMPTY_EXTRA } from '../../utils/refine';

export function useExtraFilters(items: Opportunity[], profile?: Profile) {
  const [f, setF] = useState(EMPTY_EXTRA);
  const list = useMemo(() => refine(f.sort === 'match' ? rank(items, profile) : items, f), [items, profile, f]);
  const values = (key: 'locationLabel' | 'organization'): [string, string][] =>
    [['', 'Any'], ...[...new Set(items.map((o) => o[key]).filter(Boolean) as string[])].sort().map((v): [string, string] => [v, v])];
  const field = 'min-h-11 w-full min-w-0 rounded-lg border border-[#0b162c55] bg-white px-2';
  const select = (key: 'location' | 'organization' | 'sort', label: string, options: [string, string][]) => (
    <label className="flex w-full min-w-0 flex-col sm:w-auto sm:max-w-56">{label}
      <select aria-label={label} className={field} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  const ui = (
    <div className="flex flex-wrap gap-3 mb-4 text-sm">
      {select('location', 'Location', values('locationLabel'))}
      {select('organization', 'Organization', values('organization'))}
      <label className="flex w-full min-w-0 flex-col sm:w-auto">Skill<input aria-label="Skill" className={field} value={f.skill} onChange={(e) => setF({ ...f, skill: e.target.value })} /></label>
      {select('sort', 'Sort', [['newest', 'Newest'], ['deadline', 'Deadline'], ['match', 'Best match']])}
    </div>
  );
  return { list, ui };
}
