import { RollText } from '../RollText';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SITE_IMAGES as I } from '../../data/site';
import './mosaic.css';

// Image paths or solid colours; five tiles per column.
const COLS = [
  ['#ef5d44', I.communityDebateStage, I.startupBuildersTable, '#9fd5f7', I.communityCircleGather],
  ['#fcdd71', I.fieldLabRetailAudit, '#151515', I.universityImmersionDelhi, '#ef5d44'],
  ['#9fd5f7', '#f9f6f1', I.heroYouthMomentum, '#fcdd71', I.startupBuildersTable],
];

export function MosaicFinale() {
  const [paused, setPaused] = useState(false);
  return (
    <section className="mosaic" data-paused={paused} aria-labelledby="mosaic-title">
      <div className="mosaic-copy">
        <h2 id="mosaic-title" className="font-display">Every journey leads to a connection</h2>
        <p>Speaking rooms, live field projects and peer circles. Pick where you want to begin.</p>
        <div className="mosaic-actions">
          <a href="#section-circle" className="mosaic-cta"><RollText>Find my circle</RollText></a>
          <Link to="/explore"><RollText>Explore initiatives →</RollText></Link>
        </div>
        <button type="button" className="mosaic-pause" aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? 'Play motion' : 'Pause motion'}
        </button>
      </div>
      <div className="mosaic-grid" aria-hidden="true">
        {COLS.map((col, c) => (
          <div className="mosaic-col" key={c}>
            {[...col, ...col].map((v, i) =>
              v.startsWith('#') ? (
                <div key={i} className="mosaic-tile" style={{ background: v }} />
              ) : (
                <img key={i} className="mosaic-tile" src={v} alt="" loading="lazy" />
              ),
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
