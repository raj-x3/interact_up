import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { useUserData } from '../services/userData';
import './matches.css';

type StartupCard = {
  id: number;
  title: string;
  summary: string;
  detail: string;
  stage: string;
  mvp_url: string;
  skills_needed: string;
  founder_interests: string;
  founder_name: string | null;
  completed_milestones: number;
  total_milestones: number;
  checkin_count: number;
};
type FounderProfile = { display_name: string; bio: string; skills: string; interests: string; availability: string; links: string };
type ReqHistory = { incoming: any[]; outgoing: any[] };
type Notification = { id: number; title: string; body: string; read_at: string | null; created_at: string };

export function StartupLaunchPage() {
  const [, , { user }] = useUserData();
  const [tab, setTab] = useState<'discover' | 'founder' | 'requests' | 'submit'>('discover');
  const [stageFilter, setStageFilter] = useState('');
  const [note, setNote] = useState('');
  const [replies, setReplies] = useState<Record<number, string>>({});

  const discovery = useApi<StartupCard[]>('/startup/discovery', []);
  const profile = useApi<FounderProfile | null>('/startup/profile', null);
  const mine = useApi<{ startups: any[]; milestones: any[]; checkins: any[] }>('/startup/mine', { startups: [], milestones: [], checkins: [] });
  const history = useApi<ReqHistory>('/startup/requests/history', { incoming: [], outgoing: [] });
  const notifications = useApi<Notification[]>('/startup/notifications', []);

  const filtered = discovery.data.filter((s) => !stageFilter || s.stage === stageFilter);
  const unread = notifications.data.filter((n) => !n.read_at).length;

  const sendCollab = async (entryId: number, e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api('POST', '/sections/startup/requests', { entry_id: entryId, message: new FormData(form).get('message') });
      form.reset();
      setNote('Collaboration request sent to the founder.');
      void history.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const respond = async (id: number, status: 'accepted' | 'declined') => {
    try {
      await api('POST', `/startup/requests/${id}/respond`, { status, reply: replies[id] ?? '' });
      setNote(`Request ${status}.`);
      void history.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  return (
    <div className="mx" style={{ maxWidth: 900 }} data-no-motion>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5C6677]">Builders & Founders</p>
      <h1 className="font-display">Startup Launch</h1>
      <p className="mt-2 text-[#334155]">
        Share startup ideas and MVPs, connect with collaborators, and track weekly progress. Kept separate from general opportunity matching.
      </p>

      <div className="mx-tabs justify-start mt-6" role="tablist" aria-label="Startup Launch sections">
        {([
          ['discover', 'Discover Startups'],
          ['founder', 'Founder Profile & Progress'],
          ['requests', `Requests${unread ? ` (${unread})` : ''}`],
          ['submit', 'Submit Idea'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {note && <p role="status" className="mt-3 text-sm font-medium text-[#1D4ED8]">{note}</p>}

      {tab === 'discover' && (
        <section className="mt-6">
          <div className="flex items-center gap-3">
            <select className="mx-input max-w-xs m-0 px-3" aria-label="Filter by stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
              <option value="">All stages</option>
              <option value="idea">Idea</option>
              <option value="validation">Validation</option>
              <option value="mvp">MVP</option>
              <option value="launched">Launched</option>
            </select>
          </div>
          {!filtered.length ? (
            <p className="mt-6 text-sm text-[#5C6677]">No published startups match this filter yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4 mt-5">
              {filtered.map((s) => (
                <article key={s.id} className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C6677]">
                    <span className="uppercase tracking-[0.08em] font-semibold">{s.stage}</span>
                    <span>{s.completed_milestones}/{s.total_milestones} milestones · {s.checkin_count} check-ins</span>
                  </div>
                  <h2 className="font-bold text-xl">{s.title}</h2>
                  {s.founder_name && <p className="text-xs text-[#5C6677]">Founder: {s.founder_name}</p>}
                  <p className="text-sm text-[#334155]">{s.summary}</p>
                  {s.skills_needed && <p className="text-xs"><strong>Skills needed:</strong> {s.skills_needed}</p>}
                  {s.founder_interests && <p className="text-xs"><strong>Looking for:</strong> {s.founder_interests}</p>}
                  {s.mvp_url && (
                    <a className="text-sm underline text-[#1D4ED8]" href={s.mvp_url} target="_blank" rel="noopener noreferrer">
                      View MVP showcase
                    </a>
                  )}
                  {user ? (
                    <details className="mt-auto pt-3">
                      <summary className="cursor-pointer font-semibold text-sm">Request to collaborate</summary>
                      <form className="mx-form mt-2" onSubmit={(e) => void sendCollab(s.id, e)}>
                        <textarea className="mx-input" name="message" rows={2} required placeholder="Share your skills and how you want to help" />
                        <button type="submit" className="mx-btn mx-go">Send request</button>
                      </form>
                    </details>
                  ) : (
                    <p className="text-xs mt-2"><Link className="underline" to="/account">Log in</Link> to request collaboration.</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'founder' && (
        <section className="mt-6 space-y-6">
          {!user ? (
            <p><Link className="underline" to="/account">Log in</Link> to manage your founder profile, milestones, and weekly check-ins.</p>
          ) : (
            <>
              <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
                <h2 className="font-bold text-xl">Founder Profile</h2>
                <form className="mx-form" onSubmit={async (e) => {
                  e.preventDefault();
                  try { await api('PUT', '/startup/profile', Object.fromEntries(new FormData(e.currentTarget))); setNote('Founder profile saved.'); void profile.reload(); }
                  catch (err) { setNote((err as Error).message); }
                }}>
                  <label>Display name<input className="mx-input" name="display_name" defaultValue={profile.data?.display_name ?? ''} required /></label>
                  <label>Bio<textarea className="mx-input" name="bio" rows={2} defaultValue={profile.data?.bio ?? ''} /></label>
                  <label>Skills<input className="mx-input" name="skills" defaultValue={profile.data?.skills ?? ''} /></label>
                  <label>Co-founder / startup interests<input className="mx-input" name="interests" defaultValue={profile.data?.interests ?? ''} /></label>
                  <label>Availability<input className="mx-input" name="availability" defaultValue={profile.data?.availability ?? ''} /></label>
                  <label>Portfolio / link (https)<input className="mx-input" name="links" type="url" defaultValue={profile.data?.links ?? ''} /></label>
                  <button type="submit" className="mx-btn mx-go">Save founder profile</button>
                </form>
              </div>

              {mine.data.startups.map((st) => (
                <div key={st.id} className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 space-y-4">
                  <div>
                    <h3 className="font-bold text-xl">{st.title} <small className="text-xs font-normal text-[#5C6677]">({st.status})</small></h3>
                    <p className="text-sm text-[#334155]">{st.summary}</p>
                  </div>

                  <form className="mx-form" onSubmit={async (e) => {
                    e.preventDefault();
                    try { await api('PUT', `/startup/${st.id}/details`, Object.fromEntries(new FormData(e.currentTarget))); setNote('Startup details updated.'); void mine.reload(); void discovery.reload(); }
                    catch (err) { setNote((err as Error).message); }
                  }}>
                    <label>Stage
                      <select className="mx-input" name="stage" defaultValue={st.stage}>
                        <option value="idea">Idea</option>
                        <option value="validation">Validation</option>
                        <option value="mvp">MVP</option>
                        <option value="launched">Launched</option>
                      </select>
                    </label>
                    <label>MVP showcase URL (https)<input className="mx-input" name="mvp_url" type="url" defaultValue={st.mvp_url} /></label>
                    <label>Skills needed<input className="mx-input" name="skills_needed" defaultValue={st.skills_needed} /></label>
                    <label>Founder interests<input className="mx-input" name="founder_interests" defaultValue={st.founder_interests} /></label>
                    <button type="submit" className="mx-btn">Update startup details</button>
                  </form>

                  <div>
                    <h4 className="font-semibold">Milestones</h4>
                    <ul className="mx-list">
                      {mine.data.milestones.filter((m) => m.entry_id === st.id).map((m) => (
                        <li key={m.id}>
                          <strong>{m.title}</strong>
                          <span>{m.status}{m.target_date ? ` · target ${m.target_date}` : ''}</span>
                          <div className="mx-actions">
                            {(['planned', 'in_progress', 'completed'] as const).map((next) => (
                              <button key={next} type="button" className="mx-btn" onClick={() => api('PATCH', `/startup/milestones/${m.id}`, { status: next }).then(() => mine.reload())}>
                                {next.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                    <form className="mx-form" onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      try { await api('POST', `/startup/${st.id}/milestones`, Object.fromEntries(new FormData(form))); form.reset(); setNote('Milestone added.'); void mine.reload(); }
                      catch (err) { setNote((err as Error).message); }
                    }}>
                      <input className="mx-input" name="title" placeholder="New milestone" required />
                      <input className="mx-input" name="target_date" type="date" />
                      <button type="submit" className="mx-btn">Add milestone</button>
                    </form>
                  </div>

                  <div>
                    <h4 className="font-semibold">Weekly Check-ins</h4>
                    <ul className="mx-list">
                      {mine.data.checkins.filter((c) => c.entry_id === st.id).map((c) => (
                        <li key={c.id}>
                          <small>Week of {c.week_of}</small>
                          <span><strong>Wins:</strong> {c.wins}</span>
                          {c.blockers && <span><strong>Blockers:</strong> {c.blockers}</span>}
                          {c.next_steps && <span><strong>Next:</strong> {c.next_steps}</span>}
                        </li>
                      ))}
                    </ul>
                    <form className="mx-form" onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      try { await api('POST', `/startup/${st.id}/checkins`, Object.fromEntries(new FormData(form))); form.reset(); setNote('Check-in logged.'); void mine.reload(); }
                      catch (err) { setNote((err as Error).message); }
                    }}>
                      <textarea className="mx-input" name="wins" rows={2} placeholder="What progressed this week?" required />
                      <input className="mx-input" name="blockers" placeholder="Blockers (optional)" />
                      <input className="mx-input" name="next_steps" placeholder="Next steps (optional)" />
                      <button type="submit" className="mx-btn">Log weekly check-in</button>
                    </form>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {tab === 'requests' && (
        <section className="mt-6 space-y-6">
          {!user ? (
            <p><Link className="underline" to="/account">Log in</Link> to view notifications and collaboration history.</p>
          ) : (
            <>
              <div>
                <h2 className="font-bold text-xl">Notifications</h2>
                <ul className="mx-list">
                  {!notifications.data.length && <li>No notifications yet.</li>}
                  {notifications.data.map((n) => (
                    <li key={n.id}>
                      <strong>{n.title}</strong>
                      <span>{n.body}</span>
                      {!n.read_at && (
                        <button type="button" className="mx-btn" onClick={() => api('POST', `/startup/notifications/${n.id}/read`).then(() => notifications.reload())}>
                          Mark read
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h2 className="font-bold text-xl">Incoming Requests to Your Startups</h2>
                <ul className="mx-list">
                  {!history.data.incoming.length && <li>No incoming collaboration requests yet.</li>}
                  {history.data.incoming.map((q) => (
                    <li key={q.id}>
                      <strong>{q.title} — {q.requester_name || q.requester_email}</strong>
                      <span>{q.message}</span>
                      <span className="capitalize">Status: {q.status}</span>
                      {q.reply && <small>Your reply: {q.reply}</small>}
                      <textarea
                        className="mx-input"
                        rows={2}
                        placeholder="Optional response to requester"
                        value={replies[q.id] ?? ''}
                        onChange={(e) => setReplies((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      />
                      <div className="mx-actions">
                        <button type="button" className="mx-btn mx-go" onClick={() => void respond(q.id, 'accepted')}>Accept</button>
                        <button type="button" className="mx-btn" onClick={() => void respond(q.id, 'declined')}>Decline</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h2 className="font-bold text-xl">Your Sent Requests</h2>
                <ul className="mx-list">
                  {!history.data.outgoing.length && <li>No outgoing requests yet.</li>}
                  {history.data.outgoing.map((q) => (
                    <li key={q.id}>
                      <strong>{q.title}</strong>
                      <span>{q.message}</span>
                      <span className="capitalize">Status: {q.status}</span>
                      {q.reply && <small>Founder reply: {q.reply}</small>}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'submit' && (
        <section className="mt-6">
          {!user ? (
            <p><Link className="underline" to="/account">Log in</Link> to submit a startup idea for review.</p>
          ) : (
            <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
              <h2 className="font-bold text-xl">Submit Your Idea</h2>
              <p className="text-xs text-[#5C6677] mt-1">New submissions enter admin review before appearing publicly.</p>
              <form className="mx-form" onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                try {
                  await api('POST', '/sections/startup', Object.fromEntries(new FormData(form)));
                  form.reset();
                  setNote('Idea submitted for review.');
                  void mine.reload();
                } catch (err) {
                  setNote((err as Error).message);
                }
              }}>
                <label>Startup name<input className="mx-input" name="title" required /></label>
                <label>Idea<textarea className="mx-input" name="summary" rows={3} required /></label>
                <label>Skills needed<input className="mx-input" name="detail" /></label>
                <button type="submit" className="mx-btn mx-go">Submit for review</button>
              </form>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
