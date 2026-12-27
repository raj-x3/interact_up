import { Link, useSearchParams } from 'react-router-dom';
import { ExplorePage } from './ExplorePage';
import { OpportunitiesPage } from './OpportunitiesPage';
import { VolumetricClouds } from '../components/atmosphere/VolumetricClouds';
import './matches.css';

export function ExploreHub() {
  const [params] = useSearchParams();
  // Old initiative links carry their own parameters; keep them working.
  const initiatives = params.get('view') === 'initiatives' || (!params.has('view') && params.size > 0);
  return (
    <div className="relative">
      <div className="relative overflow-hidden border-b border-[#0B162C]/8">
        <VolumetricClouds variant="subtle" parallax={false} />
        <nav aria-label="Explore areas" className="relative z-10 mx-tabs py-5 m-0">
          <Link className="mx-btn" style={initiatives ? {} : { background: '#0b162c', color: '#fff' }} aria-current={initiatives ? undefined : 'page'} to="/explore?view=opportunities">Opportunities</Link>
          <Link className="mx-btn" style={initiatives ? { background: '#0b162c', color: '#fff' } : {}} aria-current={initiatives ? 'page' : undefined} to="/explore?view=initiatives">Initiatives and communities</Link>
        </nav>
      </div>
      {initiatives ? <ExplorePage /> : <OpportunitiesPage />}
    </div>
  );
}
