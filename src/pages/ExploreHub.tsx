import { Link, useSearchParams } from 'react-router-dom';
import { ExplorePage } from './ExplorePage';
import { OpportunitiesPage } from './OpportunitiesPage';
import './matches.css';

export function ExploreHub() {
  const [params] = useSearchParams();
  // Old initiative links carry their own parameters; keep them working.
  const initiatives = params.get('view') === 'initiatives' || (!params.has('view') && params.size > 0);
  return (
    <>
      <nav aria-label="Explore areas" className="mx-tabs py-4">
        <Link className="mx-btn" style={initiatives ? {} : { background: '#0b162c', color: '#fff' }} aria-current={initiatives ? undefined : 'page'} to="/explore?view=opportunities">Opportunities</Link>
        <Link className="mx-btn" style={initiatives ? { background: '#0b162c', color: '#fff' } : {}} aria-current={initiatives ? 'page' : undefined} to="/explore?view=initiatives">Initiatives and communities</Link>
      </nav>
      {initiatives ? <ExplorePage /> : <OpportunitiesPage />}
    </>
  );
}
