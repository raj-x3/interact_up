import { useOpportunities } from '../services/opportunities';
import { Link } from 'react-router-dom';
import { useUserData } from '../services/userData';
import { rank, reasons } from '../utils/recommend';
import { useRef, useState, type PointerEvent } from 'react';
import { type Opportunity } from '../data/opportunities';
import { swipeResult, type Decision } from '../utils/matches';
import './matches.css';

const TABS = ['Discover', 'My Matches', 'Passed', 'Saved'] as const;

function Apply({ o }: { o: Opportunity }) {
  return (
    <a className="mx-btn" href={o.actionUrl} {...(o.isInternal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
      {o.actionLabel}
    </a>
  );
}

export function MatchesPage() {
  const [state, send, { loading, error }] = useUserData();
  const live = useOpportunities();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Discover');
  const [dx, setDx] = useState(0);
  const [note, setNote] = useState('');
  const start = useRef<{ x: number; t: number } | null>(null);

  const decided = new Set(state.history.map((h) => h.id));
  const deck = rank(live.items.filter((o) => o.status !== 'Past Track' && !decided.has(o.id)), state.profile);
  const card = loading || live.loading ? undefined : deck[0];

  const choose = (d: Decision) => {
    if (!card) return;
    send({ type: 'decide', id: card.id, decision: d });
    setNote(d === 'match' ? `Matched: ${card.title}. This is not an application.` : `Passed: ${card.title}`);
    setDx(0);
  };
  const end = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    const result = s && swipeResult(e.clientX - s.x, e.timeStamp - s.t);
    if (result) choose(result);
    else setDx(0);
  };

  const ids =
    tab === 'Saved' ? state.saved : state.history.filter((h) => h.decision === (tab === 'Passed' ? 'pass' : 'match')).map((h) => h.id);
  const known = new Map([...(state.records ?? []), ...live.items].map((o) => [o.id, o]));
  const list = ids.flatMap((id) => known.get(id) ?? []);

  return (
    <div className="mx">
      <h1 className="font-display">Your matches</h1>
      <p>Swipe right to show interest, left to pass. Guest choices stay on this device. <Link to="/profile" className="underline">Set your preferences</Link></p>
      <div className="mx-tabs">
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <p role="status" className="mx-note">{error || (loading ? 'Loading your choices…' : note)}</p>

      {tab !== 'Discover' ? (
        <ul className="mx-list">
          {list.length === 0 && <li>Nothing here yet.</li>}
          {list.map((o) => (
            <li key={o.id}><strong>{o.title}</strong><span>{o.status} · {o.deadlineLabel}</span><Apply o={o} /></li>
          ))}
        </ul>
      ) : !card ? (
        <p>{live.error || (loading || live.loading ? 'Loading…' : 'No more open opportunities right now.')}</p>
      ) : (
        <>
          <div className="mx-stack">
            {deck[1] && <div className="mx-under" aria-hidden="true">{deck[1].title}</div>}
            <article
              key={card.id}
              data-no-motion
              tabIndex={0}
              aria-label={`${card.title}. Right arrow to match, left arrow to pass.`}
              className={`mx-card mx-v${card.id.length % 3}`}
              style={{ transform: `translateX(${dx}px) rotate(${Math.max(-10, Math.min(10, dx / 18))}deg)` }}
              onKeyDown={(e) => {
                if (e.repeat || e.target !== e.currentTarget) return;
                if (e.key === 'ArrowRight') choose('match');
                if (e.key === 'ArrowLeft') choose('pass');
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || (e.target as Element).closest('a,button')) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = { x: e.clientX, t: e.timeStamp };
              }}
              onPointerMove={(e) => start.current && setDx(e.clientX - start.current.x)}
              onPointerUp={end}
              onPointerCancel={() => { start.current = null; setDx(0); }}
            >
              <span className="mx-flag" style={{ opacity: Math.min(1, Math.abs(dx) / 110) }}>{dx > 0 ? 'MATCH' : 'PASS'}</span>
              <small>{card.category} · {card.status}</small>
              <h2 className="font-display">{card.title}</h2>
              <Link to={`/opportunities/${card.id}`} className="underline">Details</Link>
              <div className="mx-glass">
                {reasons(card, state.profile).length > 0 && <p><b>Recommended because</b> {reasons(card, state.profile).join(' and ')}.</p>}
                <p>{card.description}</p>
                <p><b>Eligibility:</b> {card.eligibility}</p>
                <p>{card.mode} · {card.locationLabel} · {card.deadlineLabel}</p>
                <Apply o={card} />
              </div>
            </article>
          </div>
          <div className="mx-actions">
            <button type="button" className="mx-btn" onClick={() => choose('pass')}>Pass</button>
            <button type="button" className="mx-btn" aria-pressed={state.saved.includes(card.id)} onClick={() => send({ type: 'save', id: card.id, on: !state.saved.includes(card.id) })}>
              {state.saved.includes(card.id) ? 'Saved' : 'Save'}
            </button>
            <button type="button" className="mx-btn mx-go" onClick={() => choose('match')}>Match</button>
          </div>
        </>
      )}
      <button type="button" className="mx-undo" disabled={!state.history.length} onClick={() => { send({ type: 'undo' }); setNote('Last decision undone.'); }}>
        Undo last decision
      </button>
    </div>
  );
}
