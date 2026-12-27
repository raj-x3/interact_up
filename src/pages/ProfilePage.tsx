import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useOpportunities } from '../services/opportunities';
import { useUserData } from '../services/userData';
import { EMPTY_PROFILE } from '../utils/recommend';
import './matches.css';


export function ProfilePage() {
  const [data, send, { user, error }] = useUserData();
  const live = useOpportunities();
  const CATEGORIES = [...new Set([...live.items.map((o) => o.category), ...(data.profile?.interests ?? [])])];
  const [draft, setDraft] = useState(data.profile ?? EMPTY_PROFILE);
  const [note, setNote] = useState('');
  useEffect(() => setDraft(data.profile ?? EMPTY_PROFILE), [data.profile]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send({ type: 'profile', profile: draft }).then(() => setNote('Preferences saved.'));
  };
  const select = (label: string, key: 'audience' | 'mode', options: string[]) => (
    <label>{label}
      <select value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}>
        <option value="">Skip</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
  return (
    <div className="mx">
      <h1 className="font-display">My InteractUp</h1>
      <p>Every question is optional. Your answers order your Matches deck.</p>
      <form onSubmit={submit} className="mx-form">
        {select('I am', 'audience', ['Students', 'Colleges', 'Professionals', 'Founders'])}
        {select('Preferred format', 'mode', ['Online', 'On-Ground', 'Hybrid'])}
        <fieldset>
          <legend>Interests</legend>
          {CATEGORIES.map((c) => (
            <label key={c} className="mx-check">
              <input type="checkbox" checked={draft.interests.includes(c)}
                onChange={(e) => setDraft({ ...draft, interests: e.target.checked ? [...draft.interests, c] : draft.interests.filter((x) => x !== c) })} />
              {c}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="mx-btn mx-go">Save preferences</button>
      </form>
      <p role="status" className="mx-note">{error || note}</p>
      <p><Link to="/account" className="underline">{user ? user.email : 'Log in to keep your choices in an account'}</Link></p>
      <p>
        {data.history.filter((h) => h.decision === 'match').length} matched · {data.saved.length} saved ·{' '}
        {data.history.filter((h) => h.decision === 'pass').length} passed. <Link to="/matches" className="underline">Open Matches</Link>
      </p>
      <button type="button" className="mx-undo" onClick={() => {
        send({ type: 'clear' });
        setDraft(EMPTY_PROFILE);
        setNote('Your preferences and choices were cleared.');
      }}>Clear my data</button>
    </div>
  );
}
