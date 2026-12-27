import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { useUserData } from '../services/userData';
import './matches.css';

type Kind = 'startup' | 'mind' | 'immersion' | 'impact' | 'committee' | 'arena';
export const SECTIONS: Record<Kind, { path: string; name: string; intro: string; fields: [string, string, string?]; ask?: string }> = {
  startup: { path: '/startup-launch', name: 'Startup Launch', intro: 'Share an idea or MVP, or offer to collaborate.', fields: ['Startup name', 'Idea', 'Skills needed'], ask: 'Request to collaborate' },
  mind: { path: '/mind-nutrients', name: 'Mind Nutrients', intro: 'Invite-only peer learning. Materials appear once you are accepted.', fields: ['Group name', 'Topic', 'Schedule'], ask: 'Request an invitation' },
  immersion: { path: '/immersion', name: 'Immersion', intro: 'University and campus immersion programmes. Registering interest does not confirm a place.', fields: ['Programme', 'About', 'Dates, location and eligibility'], ask: 'Register interest' },
  impact: { path: '/impact', name: 'Impact and Brand', intro: 'Partnerships, campus activation, research and audits. Tell us what you want to do.', fields: ['Service', 'About'], ask: 'Ask about this' },
  committee: { path: '/committee', name: 'National Core Committee', intro: 'Public committee directory.', fields: ['Name', 'Role', 'Tenure'] },
  arena: { path: '/streak-arena', name: 'Streak Arena', intro: 'Provisional rules: organisers record each win. The latest winner holds a block, and points add up on the leaderboard.', fields: ['Player', 'Block', 'Points'] },
};
type Entry = { id: number; title: string; summary: string; detail: string; private?: string; status?: string };
type Mine = { entry_id: number; status: string; private: string };
const none: never[] = [];

function Ask({ kind, entry, label, mine, done }: { kind: Kind; entry: number; label: string; mine?: Mine; done: () => void }) {
  const [note, setNote] = useState('');
  if (mine) return <><p>Your request: {mine.status}</p>{mine.private && <p className="whitespace-pre-line">{mine.private}</p>}</>;
  return (
    <details className="w-full">
      <summary className="min-h-11 cursor-pointer font-semibold">{label}</summary>
      <form className="mx-form" onSubmit={async (e) => {
        e.preventDefault();
        try { await api('POST', `/sections/${kind}/requests`, { entry_id: entry, message: new FormData(e.currentTarget).get('message') }); done(); }
        catch (x) { setNote((x as Error).message); }
      }}>
        <label>Message and contact details<textarea className="mx-input" name="message" rows={3} required /></label>
        <button type="submit" className="mx-btn">Send request</button>
      </form>
      <p role="alert">{note}</p>
    </details>
  );
}

function EntryForm({ kind, admin, initial, saved }: { kind: Kind; admin: boolean; initial?: Entry; saved: () => void }) {
  const [a, b, c] = SECTIONS[kind].fields;
  const [note, setNote] = useState('');
  return (
    <form className="mx-form" onSubmit={async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      try {
        await api(initial ? 'PUT' : 'POST', `/sections/${kind}${initial ? `/${initial.id}` : ''}`, Object.fromEntries(new FormData(form)));
        form.reset(); setNote(admin ? 'Saved.' : 'Sent for review.'); saved();
      } catch (x) { setNote((x as Error).message); }
    }}>
      <label>{a}<input className="mx-input" name="title" defaultValue={initial?.title} required /></label>
      <label>{b}<textarea className="mx-input" name="summary" rows={2} defaultValue={initial?.summary} required /></label>
      {c && <label>{c}<input className="mx-input" name="detail" defaultValue={initial?.detail} required={kind === 'arena'} /></label>}
      {admin && kind === 'mind' && <label>Members-only materials<textarea className="mx-input" name="private" rows={3} defaultValue={initial?.private} /></label>}
      {admin && <label>Visibility<select className="mx-input" name="status" defaultValue={initial?.status === 'pending' ? 'published' : initial?.status}><option value="published">Published</option><option value="unpublished">Unpublished</option><option value="rejected">Rejected</option></select></label>}
      <button type="submit" className="mx-btn mx-go">{initial ? 'Update' : admin ? 'Add' : 'Submit for review'}</button>
      <p role="status">{note}</p>
    </form>
  );
}

function Leaderboard({ wins }: { wins: Entry[] }) {
  const points = new Map<string, number>(), blocks = new Map<string, string>();
  wins.forEach((w) => {
    points.set(w.title, (points.get(w.title) ?? 0) + Number(w.detail));
    if (!blocks.has(w.summary)) blocks.set(w.summary, w.title); // newest first
  });
  if (!wins.length) return <p className="mt-6">No wins recorded yet.</p>;
  return (
    <>
      <h2 className="mt-6 font-bold text-xl">Leaderboard</h2>
      <ol className="mx-list">{[...points].sort((x, y) => y[1] - x[1]).map(([name, p], i) => <li key={name}>{i + 1}. {name}: {p} points</li>)}</ol>
      <h2 className="mt-6 font-bold text-xl">Block holders</h2>
      <ul className="mx-list">{[...blocks].map(([block, name]) => <li key={block}><strong>{block}</strong><span>{name}</span></li>)}</ul>
    </>
  );
}

function Incoming() {
  const { data, reload } = useApi<{ id: number; title: string; message: string; status: string }[]>('/founder/requests', none);
  if (!data.length) return null;
  return (
    <>
      <h2 className="mt-8 font-bold text-xl">Requests to join your startup ({data.filter((q) => q.status === 'pending').length} new)</h2>
      <ul className="mx-list">{data.map((q) => (
        <li key={q.id} className="break-words"><strong>{q.title}</strong><span>{q.message}</span><span>{q.status}</span>
          <div className="mx-actions">{(['accepted', 'declined'] as const).map((st) => <button key={st} type="button" className="mx-btn" onClick={() => api('PATCH', `/founder/requests/${q.id}`, { status: st }).then(reload)}>{st === 'accepted' ? 'Accept' : 'Decline'}</button>)}</div></li>
      ))}</ul>
    </>
  );
}

export function SectionPage({ kind }: { kind: Kind }) {
  const s = SECTIONS[kind];
  const [, , { user }] = useUserData();
  const list = useApi<Entry[]>(`/sections/${kind}`, none);
  const mine = useApi<Mine[]>(`/sections/${kind}/mine`, none);
  const find = (id: number) => mine.data.find((m) => m.entry_id === id);
  const sent = () => void mine.reload();
  return (
    <div className="mx">
      <h1 className="font-display">{s.name}</h1>
      <p>{s.intro}</p>
      {!user && (s.ask || kind === 'startup') && <p className="mt-4"><Link className="underline" to="/account">Log in</Link> to send a request.</p>}
      {list.loading || list.error ? <p role="status">{list.error || 'Loading…'}</p> : kind === 'arena' ? <Leaderboard wins={list.data} /> : (
        <ul className="mx-list mt-4">
          {!list.data.length && <li>Nothing published yet.</li>}
          {list.data.map((e) => (
            <li key={e.id} className="break-words">
              <strong>{e.title}</strong><span>{e.summary}</span><small>{e.detail}</small>
              {s.ask && user && <Ask kind={kind} entry={e.id} label={s.ask} mine={find(e.id)} done={sent} />}
            </li>
          ))}
        </ul>
      )}
      {kind === 'impact' && user && <Ask kind={kind} entry={0} label="Send a partnership enquiry" mine={find(0)} done={sent} />}
      {kind === 'startup' && user && <Incoming />}
      {kind === 'startup' && user && <><h2 className="mt-8 font-bold text-xl">Submit your idea</h2><EntryForm kind={kind} admin={false} saved={() => {}} /></>}
    </div>
  );
}

export function SectionsAdmin() {
  const [kind, setKind] = useState<Kind>('startup');
  return (
    <section aria-label="Manage sections">
      <h2>Other sections</h2>
      <select className="mx-input" aria-label="Section to manage" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
        {Object.entries(SECTIONS).map(([k, s]) => <option key={k} value={k}>{s.name}</option>)}
      </select>
      <Manage key={kind} kind={kind} />
    </section>
  );
}

function Manage({ kind }: { kind: Kind }) {
  const { data, error, reload } = useApi<{ entries: Entry[]; requests: { id: number; email: string; title: string | null; message: string; status: string }[] }>(`/admin/sections/${kind}`, { entries: [], requests: [] });
  const [editing, setEditing] = useState<Entry>();
  const [round, setRound] = useState(0);
  return (
    <>
      <p role="alert">{error}</p>
      <EntryForm key={editing?.id ?? `new${round}`} kind={kind} admin initial={editing} saved={() => { setEditing(undefined); setRound(round + 1); void reload(); }} />
      <ul className="mx-list">{data.entries.map((e) => <li key={e.id}><strong>{e.title}</strong><span>{e.status}</span><button type="button" className="mx-btn" onClick={() => setEditing(e)}>Edit entry</button></li>)}</ul>
      <ul className="mx-list">
        {data.requests.map((q) => (
          <li key={q.id} className="break-words"><strong>{q.title ?? 'Enquiry'}</strong><span>{q.email}: {q.message}</span><span>{q.status}</span>
            <div className="mx-actions">{(['accepted', 'declined'] as const).map((st) => <button key={st} type="button" className="mx-btn" onClick={() => api('PATCH', `/admin/requests/${q.id}`, { status: st }).then(reload)}>{st === 'accepted' ? 'Accept' : 'Decline'}</button>)}</div></li>
        ))}
      </ul>
    </>
  );
}
