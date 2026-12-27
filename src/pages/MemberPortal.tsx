import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { CommitteeV1Panels } from '../components/committee/CommitteeV1Panels';
import './matches.css';

type Task = {
  id: number;
  title: string;
  detail: string;
  status: string;
  points: number;
  submission: string;
  assignee_id: number | null;
  reviewer_id: number;
};
type HistoryEntry = { id: number; task_id: number; action: string; note: string; created_at: string; actor_name: string | null };
type PeerReview = {
  id: number;
  period: string;
  summary: string;
  strengths: string;
  areas_to_grow: string;
  status: string;
  subject_name?: string;
  subject_role?: string;
  reviewer_name?: string | null;
  updated_at: string;
};
type Profile = { bio: string; skills: string; privileges_note: string; availability: string; updated_at: string | null };
type Data = {
  member: { user_id: number; name: string; role_title: string; tenure: string; can_manage: number };
  profile: Profile;
  policy: Record<string, boolean>;
  people: { id: number; name: string; role_title: string }[];
  points: number;
  completed_count: number;
  tasks: Task[];
  history: HistoryEntry[];
  reviews: Task[];
  assigned_reviews: PeerReview[];
  received_reviews: PeerReview[];
  managed_reviews: PeerReview[];
  appreciation: { id: number; message: string; author: string | null; created_at: string }[];
  records: { id: number; user_id: number; note: string; created_at: string }[];
};

function Send({
  path,
  method = 'POST',
  label,
  children,
  done,
  resetOnSuccess = true,
}: {
  path: string;
  method?: 'POST' | 'PUT';
  label: string;
  children: ReactNode;
  done: () => void;
  resetOnSuccess?: boolean;
}) {
  const [note, setNote] = useState('');
  return (
    <form
      className="mx-form"
      onSubmit={async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = e.currentTarget;
        try {
          await api(method, path, Object.fromEntries(new FormData(form)));
          if (resetOnSuccess) form.reset();
          setNote('Saved.');
          done();
        } catch (x) {
          setNote((x as Error).message);
        }
      }}
    >
      {children}
      <button type="submit" className="mx-btn mx-go">{label}</button>
      <p role="status" className="text-sm text-[#334155]">{note}</p>
    </form>
  );
}

const POLICY_LABELS: Record<string, string> = {
  show_appreciation_author: 'Show sender name on appreciation notes',
  managers_read_all_records: 'Allow committee admins to read all private records',
  show_reviewer_identity: 'Show reviewer identity on peer reviews',
  subject_reads_peer_review: 'Allow members to read submitted peer reviews about themselves',
  managers_read_peer_reviews: 'Allow committee admins to read submitted peer reviews',
};

export function MemberPortal() {
  const { data, loading, error, reload } = useApi<Data | null>('/committee/me', null);
  const [tab, setTab] = useState<'overview' | 'tasks' | 'recognition' | 'records' | 'privacy'>('overview');

  if (!data) {
    return (
      <div className="mx">
        <h1 className="font-display">Member portal</h1>
        <p role="status" className="mt-4">{error || (loading ? 'Loading…' : '')}</p>
        <p className="mt-4">
          <Link className="underline" to="/account">Account</Link>
          {' · '}
          <Link className="underline" to="/committee">Public directory</Link>
        </p>
      </div>
    );
  }

  const done = () => void reload();
  const me = data.member;
  const others = data.people.filter((p) => p.id !== me.user_id);
  const nameOf = (id: number | null) => data.people.find((p) => p.id === id)?.name ?? (id ? `Member #${id}` : 'Open');
  const pick = (name: string, label: string, list = others, blank?: string) => (
    <label>
      {label}
      <select className="mx-input" name={name}>
        {blank && <option value="">{blank}</option>}
        {list.map((p) => (
          <option key={p.id} value={p.id}>{p.name} ({p.role_title})</option>
        ))}
      </select>
    </label>
  );
  const area = (name: string, label: string, required = true, defaultValue = '') => (
    <label>
      {label}
      <textarea className="mx-input" name={name} rows={3} required={required} defaultValue={defaultValue} />
    </label>
  );

  return (
    <div className="mx" style={{ maxWidth: 820 }} data-no-motion>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5C6677]">National Core Committee</p>
      <h1 className="font-display">Member portal</h1>
      <p className="mt-2 text-[#334155]">
        {me.name} · {me.role_title}{me.tenure ? ` · ${me.tenure}` : ''} · {data.points} appreciation points
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
        {[
          ['Points', data.points],
          ['Completed', data.completed_count],
          ['Open / assigned', data.tasks.filter((t) => t.status !== 'completed').length],
          ['Pending reviews', data.reviews.length + data.assigned_reviews.filter((r) => r.status === 'assigned').length],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-xl border border-[#0B162C]/12 bg-white/80 p-4">
            <span className="block text-xs text-[#5C6677]">{label}</span>
            <strong className="text-2xl font-bold text-[#0B162C]">{val}</strong>
          </div>
        ))}
      </div>

      <div className="mx-tabs justify-start mt-6" role="tablist" aria-label="Member portal sections">
        {([
          ['overview', 'Profile & Privileges'],
          ['tasks', 'Tasks & History'],
          ['recognition', 'Appreciation & Reviews'],
          ['records', 'Private Records'],
          ['privacy', 'Privacy, Concerns & Audit'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <section className="mt-6 space-y-6">
          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5 space-y-2">
            <h2 className="font-bold text-xl">Career privileges & role</h2>
            <p className="text-sm text-[#334155]"><strong>Role:</strong> {me.role_title}</p>
            <p className="text-sm text-[#334155]"><strong>Tenure:</strong> {me.tenure || 'Not specified by admin'}</p>
            <p className="text-sm text-[#334155]">
              <strong>Career privileges:</strong>{' '}
              {data.profile.privileges_note || 'No role-specific privileges have been recorded by a platform administrator yet.'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5">
            <h2 className="font-bold text-xl">Your member profile</h2>
            <p className="text-xs text-[#5C6677] mt-1">Only visible to authorized committee operations. Role and tenure are managed by administrators.</p>
            <Send path="/committee/profile" method="PUT" label="Save profile" done={done} resetOnSuccess={false}>
              {area('bio', 'Short bio', false, data.profile.bio)}
              <label>
                Skills & focus areas
                <input className="mx-input" name="skills" defaultValue={data.profile.skills} placeholder="e.g., research, moderation, partnerships" />
              </label>
              <label>
                Availability
                <input className="mx-input" name="availability" defaultValue={data.profile.availability} placeholder="e.g., weekday evenings" />
              </label>
            </Send>
          </div>
        </section>
      )}

      {tab === 'tasks' && (
        <section className="mt-6">
          <h2 className="font-bold text-xl">Tasks</h2>
          <ul className="mx-list">
            {!data.tasks.length && <li>No tasks yet.</li>}
            {data.tasks.map((t) => (
              <li key={t.id} className="break-words">
                <strong>{t.title}</strong>
                <span>{t.status} · {t.points} points · Owner: {nameOf(t.assignee_id)} · Reviewer: {nameOf(t.reviewer_id)}</span>
                <span>{t.detail}</span>
                {t.status === 'open' && t.reviewer_id !== me.user_id && (
                  <button type="button" className="mx-btn" onClick={() => api('POST', `/committee/tasks/${t.id}/claim`).then(done, done)}>
                    Claim
                  </button>
                )}
                {t.status === 'assigned' && t.assignee_id === me.user_id && (
                  <Send path={`/committee/tasks/${t.id}/submit`} label="Submit work" done={done}>
                    {area('text', 'Your work')}
                  </Send>
                )}
                {t.submission && <small className="text-[#334155]">Submission: {t.submission}</small>}
              </li>
            ))}
          </ul>

          {data.reviews.length > 0 && (
            <>
              <h2 className="mt-8 font-bold text-xl">Waiting for your review</h2>
              <ul className="mx-list">
                {data.reviews.map((t) => (
                  <li key={t.id} className="break-words">
                    <strong>{t.title}</strong>
                    <span>{t.submission}</span>
                    <div className="mx-actions">
                      {(['approve', 'return'] as const).map((a) => (
                        <button key={a} type="button" className="mx-btn" onClick={() => api('POST', `/committee/tasks/${t.id}/${a}`).then(done, done)}>
                          {a === 'approve' ? 'Approve' : 'Send back'}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className="mt-8 font-bold text-xl">Activity history</h2>
          <ul className="mx-list">
            {!data.history.length && <li>No task activity recorded yet.</li>}
            {data.history.map((h) => (
              <li key={h.id}>
                <small>{h.created_at.slice(0, 16)} · Task #{h.task_id} · {h.actor_name ?? 'Member'}</small>
                <span className="capitalize"><strong>{h.action}</strong>{h.note ? ` — ${h.note}` : ''}</span>
              </li>
            ))}
          </ul>

          {!!me.can_manage && (
            <div className="mt-8 rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5">
              <h2 className="font-bold text-xl">Create a task</h2>
              <Send path="/committee/tasks" label="Create task" done={done}>
                <label>Task title<input className="mx-input" name="title" required /></label>
                {area('detail', 'Details')}
                <label>Points<input className="mx-input" name="points" type="number" min={0} max={1000} defaultValue={0} /></label>
                {pick('assignee_id', 'Assign to', data.people, 'Open to claim')}
                {pick('reviewer_id', 'Reviewer', data.people)}
              </Send>
            </div>
          )}
        </section>
      )}

      {tab === 'recognition' && (
        <section className="mt-6">
          <h2 className="font-bold text-xl">Appreciation received</h2>
          <ul className="mx-list">
            {!data.appreciation.length && <li>No appreciation notes yet.</li>}
            {data.appreciation.map((a) => (
              <li key={a.id}>
                <span>{a.message}{a.author ? ` — ${a.author}` : ''}</span>
                <small className="text-[#5C6677]">{a.created_at.slice(0, 10)}</small>
              </li>
            ))}
          </ul>
          {others.length > 0 && (
            <Send path="/committee/appreciation" label="Send appreciation" done={done}>
              {pick('to', 'To')}
              {area('text', 'Appreciation')}
            </Send>
          )}

          <h2 className="mt-8 font-bold text-xl">Assigned peer reviews</h2>
          <p className="text-xs text-[#5C6677] mt-1">
            Conservative privacy defaults apply: private reviews are visible only to the assigned reviewer until platform policy enables broader access.
          </p>
          <ul className="mx-list">
            {!data.assigned_reviews.length && <li>No peer reviews assigned to you.</li>}
            {data.assigned_reviews.map((pr) => (
              <li key={pr.id} className="break-words">
                <strong>{pr.subject_name} ({pr.subject_role}) · {pr.period}</strong>
                <span className="capitalize">Status: {pr.status}</span>
                {pr.status === 'assigned' ? (
                  <Send path={`/committee/peer-reviews/${pr.id}/submit`} label="Submit review" done={done}>
                    {area('summary', 'Confidential review summary')}
                    {area('strengths', 'Strengths (optional)', false)}
                    {area('areas_to_grow', 'Areas to improve (optional)', false)}
                  </Send>
                ) : (
                  <small className="text-[#334155]">Submitted: {pr.summary}</small>
                )}
              </li>
            ))}
          </ul>

          {data.policy.subject_reads_peer_review && (
            <>
              <h2 className="mt-8 font-bold text-xl">Peer reviews shared with you</h2>
              <ul className="mx-list">
                {!data.received_reviews.length && <li>No submitted peer reviews yet.</li>}
                {data.received_reviews.map((pr) => (
                  <li key={pr.id}>
                    <strong>{pr.period}{pr.reviewer_name ? ` — ${pr.reviewer_name}` : ''}</strong>
                    <span>{pr.summary}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {!!me.can_manage && others.length > 0 && (
            <div className="mt-8 rounded-2xl border border-[#0B162C]/12 bg-white/80 p-5">
              <h2 className="font-bold text-xl">Assign a peer review</h2>
              <Send path="/committee/peer-reviews" label="Assign review" done={done}>
                {pick('reviewer_id', 'Reviewer', data.people)}
                {pick('subject_id', 'Member to review', data.people)}
                <label>Review period<input className="mx-input" name="period" placeholder="e.g., Q1 2027" required /></label>
              </Send>
            </div>
          )}
        </section>
      )}

      {tab === 'records' && (
        <section className="mt-6">
          <h2 className="font-bold text-xl">Private records</h2>
          <p className="text-xs text-[#5C6677] mt-1">
            Default policy keeps accountability records strictly scoped to the subject and author.
          </p>
          <ul className="mx-list">
            {!data.records.length && <li>None.</li>}
            {data.records.map((x) => (
              <li key={x.id}>
                <span>{x.note}</span>
                <small className="text-[#5C6677]">{x.created_at.slice(0, 10)}</small>
              </li>
            ))}
          </ul>
          {!!me.can_manage && others.length > 0 && (
            <Send path="/committee/records" label="Add record" done={done}>
              {pick('to', 'About')}
              {area('text', 'Record')}
            </Send>
          )}
        </section>
      )}

      {tab === 'privacy' && <CommitteeV1Panels people={data.people} />}
    </div>
  );
}

export function EnrolMember() {
  const { data, reload } = useApi<{ members: any[]; policy: Record<string, boolean> }>('/admin/members', { members: [], policy: {} });
  const [policyNote, setPolicyNote] = useState('');

  const togglePolicy = async (key: string, next: boolean) => {
    try {
      await api('PUT', '/admin/committee/policy', { [key]: next });
      setPolicyNote('Visibility policy updated.');
      await reload();
    } catch (e) {
      setPolicyNote((e as Error).message);
    }
  };

  return (
    <section aria-label="Committee members">
      <h2>Committee members</h2>
      <Send path="/admin/members" label="Save member" done={() => void reload()}>
        {[
          ['email', 'Registered email'],
          ['name', 'Member name'],
          ['role_title', 'Committee role'],
          ['tenure', 'Tenure'],
          ['privileges_note', 'Career privileges note (optional)'],
        ].map(([n, l]) => (
          <label key={n}>{l}<input className="mx-input" name={n} required={n !== 'tenure' && n !== 'privileges_note'} /></label>
        ))}
        <label className="mx-check"><input type="checkbox" name="can_manage" />Committee administrator</label>
      </Send>

      {data.members.length > 0 && (
        <ul className="mx-list mt-4">
          {data.members.map((m) => (
            <li key={m.user_id}>
              <strong>{m.name} · {m.role_title}</strong>
              <span>{m.email}{m.tenure ? ` · ${m.tenure}` : ''}{m.can_manage ? ' · admin' : ''}{!m.active ? ' · inactive' : ''}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 space-y-2">
        <h3 className="font-semibold">Committee privacy policy (configurable)</h3>
        {Object.entries(POLICY_LABELS).map(([key, label]) => (
          <label key={key} className="mx-check">
            <input
              type="checkbox"
              checked={!!data.policy[key]}
              onChange={(e) => void togglePolicy(key, e.target.checked)}
            />
            {label}
          </label>
        ))}
        <p role="status" className="text-sm">{policyNote}</p>
      </div>
    </section>
  );
}
