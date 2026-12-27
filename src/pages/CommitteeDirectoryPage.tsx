import { Link } from 'react-router-dom';
import { useApi } from '../services/opportunities';
import { VolumetricClouds } from '../components/atmosphere/VolumetricClouds';
import './matches.css';

type PublicMember = {
  name: string;
  role_title: string;
  tenure: string;
  photo_url: string | null;
  appreciation_count?: number;
};

export function CommitteeDirectoryPage() {
  const { data, loading, error } = useApi<PublicMember[]>('/committee/v1/directory', []);

  return (
    <div className="relative overflow-x-clip" data-no-motion>
      <div className="pointer-events-none fixed inset-x-0 top-16 h-[42vh] -z-0 opacity-75">
        <VolumetricClouds variant="subtle" parallax={false} />
      </div>
      <div className="mx relative z-10" style={{ maxWidth: 920 }} data-no-motion>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5C6677]">Public Directory</p>
      <h1 className="font-display">National Core Committee</h1>
      <p className="mt-2 text-[#334155]">
        Only approved public directory fields are displayed. Private tasks, peer reviews, appreciation messages, and accountability records are never exposed publicly.
      </p>
      <p className="mt-3 text-sm">
        Committee member? <Link className="underline text-[#1D4ED8]" to="/member">Open Member Portal</Link>.
      </p>

      {loading && <p className="mt-6">Loading directory…</p>}
      {error && <p role="alert" className="mt-6">{error}</p>}

      {!loading && !error && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {!data.length && (
            <p className="text-sm text-[#5C6677]">No active public committee members listed yet.</p>
          )}
          {data.map((m, i) => (
            <article key={`${m.name}-${i}`} className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 flex flex-col gap-2">
              {m.photo_url && (
                <img src={m.photo_url} alt={m.name} className="w-16 h-16 rounded-full object-cover" />
              )}
              <h2 className="font-bold text-xl">{m.name}</h2>
              <p className="text-sm font-medium text-[#1D4ED8]">{m.role_title}</p>
              {m.tenure && <p className="text-xs text-[#5C6677]">Tenure: {m.tenure}</p>}
              {typeof m.appreciation_count === 'number' && (
                <span className="mt-auto inline-flex self-start rounded-full border border-[#0B162C]/15 px-3 py-1 text-xs font-medium">
                  {m.appreciation_count} appreciation{m.appreciation_count === 1 ? '' : 's'}
                </span>
              )}
            </article>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
