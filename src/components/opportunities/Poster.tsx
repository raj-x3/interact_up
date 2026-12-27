import { Link } from 'react-router-dom';
import type { Opportunity } from '../../data/opportunities';
import './poster.css';

export function Poster({ o }: { o: Opportunity }) {
  // Layout and colour follow the id, so a listing always looks the same.
  const n = [...o.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <Link to={`/opportunities/${o.id}`} data-no-motion className={`poster poster-l${n % 3} poster-c${n % 4}`} aria-label={`Details: ${o.title}`}>
      {o.image && <img src={o.image} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
      <span className="poster-cat">{o.category}</span>
      <strong className="font-display">{o.title}</strong>
      <span className="poster-glass">{[o.organization, o.mode, o.locationLabel, o.deadlineLabel, o.skills].filter(Boolean).join(' · ')}</span>
    </Link>
  );
}
