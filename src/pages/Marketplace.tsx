import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi, useOpportunities } from '../services/opportunities';
import { useUserData } from '../services/userData';
import { AnnouncementsAdmin } from './Announcements';
import { EventsAdmin } from './Events';
import { SectionsAdmin } from './Sections';
import { EnrolMember } from './MemberPortal';
import { ArenaAdmin } from './StreakArenaPage';
import { CommitteeV1Admin } from '../components/admin/CommitteeV1Admin';
import './matches.css';

export function DetailsPage() {
  const { id } = useParams();
  const { items, loading, error } = useOpportunities();
  const [data, send] = useUserData();
  const o = items.find((x) => x.id === id);
  if (!o) return <div className="mx"><p role="status">{error || (loading ? 'Loading…' : 'This opportunity is not open.')}</p><Link to="/opportunities">All opportunities</Link></div>;
  const decision = data.history.find((h) => h.id === o.id)?.decision;
  const saved = data.saved.includes(o.id);
  return (
    <div className="mx">
      <small>{o.category}</small>
      <h1 className="font-display">{o.title}</h1>
      <p>{o.description}</p>
      <p><b>Eligibility:</b> {o.eligibility}</p>
      <p>{o.mode} · {o.locationLabel} · {o.deadlineLabel}</p>
      <div className="mx-actions">
        <button type="button" className="mx-btn" onClick={() => send({ type: 'save', id: o.id, on: !saved })}>{saved ? 'Saved' : 'Save'}</button>
        {(['pass', 'match'] as const).map((d) => (
          <button key={d} type="button" className="mx-btn" disabled={!!decision} aria-pressed={decision === d} onClick={() => send({ type: 'decide', id: o.id, decision: d })}>{d === 'match' ? 'Match' : 'Pass'}</button>
        ))}
        {o.isInternal ? <Link className="mx-btn mx-go" to={o.actionUrl}>{o.actionLabel}</Link>
          : <a className="mx-btn mx-go" href={o.actionUrl} target="_blank" rel="noopener noreferrer">{o.actionLabel}</a>}
      </div>
    </div>
  );
}

const FIELDS = ['title', 'organization', 'category', 'eligibility', 'location', 'url', 'skills', 'deadline'] as const;
type Sub = { id: number; title: string; description: string; category: string; url: string; details: string; status: string; reason: string | null; email?: string; live?: string | null };

async function upload(file: File) {
  const res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? 'Upload failed. Use an image up to 2 MB.');
  return json.url as string;
}

export function ImageField({ label, name, initial }: { label: string; name: string; initial?: string }) {
  const [url, setUrl] = useState(initial ?? '');
  const [error, setError] = useState('');
  return (
    <label>{label}
      <input className="mx-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) upload(file).then((u) => { setUrl(u); setError(''); }).catch((x: Error) => setError(x.message));
      }} />
      <input type="hidden" name={name} value={url} />
      {url && <img data-no-motion src={url} alt={`${label} preview`} className="mt-2 max-h-40 rounded-lg" />}
      {error && <span role="alert">{error}</span>}
    </label>
  );
}

function Organization() {
  const { data, loading, reload } = useApi<Record<string, string> | null>('/partner/organization', null);
  const [note, setNote] = useState('');
  if (loading) return null;
  return (
    <details className="mt-6">
      <summary className="min-h-11 font-semibold cursor-pointer">Organization profile{data ? `: ${data.name}` : ''}</summary>
      <form className="mx-form" onSubmit={async (e) => {
        e.preventDefault();
        try { await api('PUT', '/partner/organization', Object.fromEntries(new FormData(e.currentTarget))); setNote('Organization saved.'); await reload(); }
        catch (x) { setNote((x as Error).message); }
      }}>
        {['name', 'description', 'website', 'contact'].map((f) => <label key={f} className="capitalize">{f}<input className="mx-input" name={f} defaultValue={data?.[f]} required={f === 'name'} /></label>)}
        <ImageField label="Logo" name="logo" initial={data?.logo} />
        <button type="submit" className="mx-btn">Save organization</button>
      </form>
      <p role="status">{note}</p>
    </details>
  );
}

export function PartnerPage() {
  const { data, error, reload } = useApi<Sub[]>('/partner/submissions', []);
  const [editing, setEditing] = useState<Sub | null>(null);
  const [note, setNote] = useState('');
  const old: Record<string, string> = editing ? { ...JSON.parse(editing.details), title: editing.title, category: editing.category, url: editing.url } : {};
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const draft = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft';
    try {
      await api(editing ? 'PUT' : 'POST', `/partner/submissions${editing ? `/${editing.id}` : ''}`, { ...Object.fromEntries(new FormData(form)), draft });
      form.reset(); setEditing(null); setNote(draft ? 'Draft saved.' : 'Sent for review.'); await reload();
    } catch (err) { setNote((err as Error).message); }
  };
  if (error) return <div className="mx"><p role="alert">{error}</p><Link to="/account">Account</Link></div>;
  return (
    <div className="mx">
      <h1 className="font-display">Partner dashboard</h1>
      <Organization />
      <form key={editing?.id ?? 'new'} onSubmit={submit} className="mx-form">
        {FIELDS.map((f) => (
          <label key={f} className="capitalize">{f === 'url' ? 'Application link (https)' : f}
            <input className="mx-input" name={f} defaultValue={old[f]} type={f === 'deadline' ? 'date' : f === 'url' ? 'url' : 'text'} required={f !== 'skills' && f !== 'deadline'} />
          </label>
        ))}
        <label>Format<select name="mode" defaultValue={old.mode}><option>Online</option><option>On-Ground</option><option>Hybrid</option></select></label>
        <label>Description<textarea className="mx-input" name="description" rows={4} defaultValue={editing?.description} required /></label>
        <ImageField label="Poster artwork" name="image" initial={old.image} />
        <button type="submit" className="mx-btn mx-go">{editing && editing.status !== 'draft' ? 'Resubmit' : 'Submit for review'}</button>
        <button type="submit" value="draft" formNoValidate className="mx-btn">Save draft</button>
      </form>
      <p role="status" className="mx-note">{note}</p>
      <ul className="mx-list">
        {data.map((s) => (
          <li key={s.id}><strong>{s.title}</strong><span>{s.status === 'changes' ? 'changes requested' : s.status}{s.live ? ` · listing ${s.live}` : ''}{s.reason ? `: ${s.reason}` : ''}</span>
            {['draft', 'changes', 'rejected'].includes(s.status) && <button type="button" className="mx-btn" onClick={() => setEditing(s)}>{s.status === 'draft' ? 'Continue draft' : 'Edit and resubmit'}</button>}</li>
        ))}
      </ul>
    </div>
  );
}

const EDIT = ['title', 'organization', 'category', 'eligibility', 'locationLabel', 'skills', 'deadline', 'actionUrl'] as const;
type Listing = { id: string; title: string; verification: string; state: string; description: string; mode: string } & Partial<Record<(typeof EDIT)[number], string>>;
type Overview = { submissions: Sub[]; opportunities: Listing[]; audit: { action: string; target: string; email: string; at: string }[] };
export function AdminPage() {
  const { data, error, loading, reload } = useApi<Overview>('/admin/overview', { submissions: [], opportunities: [], audit: [] });
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState('');
  const [note, setNote] = useState('');
  const act = async (method: string, path: string, body: object) => {
    try { await api(method, path, body); setNote('Done.'); } catch (e) { setNote((e as Error).message); }
    await reload();
  };
  if (error || loading) return <div className="mx"><p role="alert">{error || 'Loading…'}</p><Link to="/account">Account</Link></div>;
  const pending = data.submissions.filter((s) => s.status === 'pending');
  const count = (state: string) => data.opportunities.filter((o) => o.state === state).length;
  return (
    <div className="mx">
      <h1 className="font-display">Admin console</h1>
      <p>{data.opportunities.length} total · {count('published')} published · {count('expired')} expired · {pending.length} pending · {data.submissions.filter((s) => s.status === 'rejected').length} rejected</p>
      <p role="status" className="mx-note">{note}</p>
      <h2>Review queue</h2>
      <ul className="mx-list">
        {pending.length === 0 && <li>Nothing waiting.</li>}
        {pending.map((s) => (
          <li key={s.id}><strong>{s.title}</strong><span>{s.email} · {s.category}</span><span>{s.description}</span>
            <span>{Object.entries(JSON.parse(s.details)).map(([k, v]) => `${k}: ${v || '-'}`).join(' · ')}</span>
            {JSON.parse(s.details).image && <img data-no-motion src={JSON.parse(s.details).image} alt="Poster preview" className="max-h-40 rounded-lg" />}
            <a className="underline break-all" href={s.url} target="_blank" rel="noopener noreferrer">{s.url}</a>
            <button type="button" className="mx-btn" onClick={() => act('POST', `/admin/submissions/${s.id}/review`, { decision: 'approved' })}>Approve</button>
            <button type="button" className="mx-btn" onClick={() => { const reason = window.prompt('Why is it rejected?'); if (reason) void act('POST', `/admin/submissions/${s.id}/review`, { decision: 'rejected', reason }); }}>Reject</button>
            <button type="button" className="mx-btn" onClick={() => { const reason = window.prompt('What should change?'); if (reason) void act('POST', `/admin/submissions/${s.id}/review`, { decision: 'changes', reason }); }}>Request changes</button></li>
        ))}
      </ul>
      <h2>Opportunities</h2>
      <input className="mx-input" aria-label="Search by title or status" placeholder="Search title or status" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="mx-list">
        {data.opportunities.filter((o) => `${o.title} ${o.state}`.toLowerCase().includes(query.toLowerCase())).map((o) => (
          <li key={o.id}><strong>{o.title}</strong><span>{o.state} · {o.verification}</span>
            {editing === o.id && (
              <form className="mx-form w-full" onSubmit={async (e) => {
                e.preventDefault();
                try { await api('PUT', `/admin/opportunities/${o.id}`, Object.fromEntries(new FormData(e.currentTarget))); setEditing(''); setNote('Saved.'); await reload(); }
                catch (err) { setNote((err as Error).message); window.alert((err as Error).message); }
              }}>
                {EDIT.map((f) => <label key={f} className="capitalize">{f === 'locationLabel' ? 'location' : f === 'actionUrl' ? 'application link' : f}
                  <input className="mx-input" name={f} type={f === 'deadline' ? 'date' : 'text'} defaultValue={o[f] ?? ''} required={!['organization', 'skills', 'deadline'].includes(f)} /></label>)}
                <label>Format<select name="mode" defaultValue={o.mode}><option>Online</option><option>On-Ground</option><option>Hybrid</option></select></label>
                <label>Description<textarea className="mx-input" name="description" rows={4} defaultValue={o.description} required /></label>
                <button type="submit" className="mx-btn mx-go">Save changes</button>
              </form>
            )}
            {o.state !== 'archived' && <div className="mx-actions">
              <button type="button" className="mx-btn" aria-expanded={editing === o.id} onClick={() => setEditing(editing === o.id ? '' : o.id)}>Edit</button>
              <button type="button" className="mx-btn" onClick={() => act('PATCH', `/admin/opportunities/${o.id}`, { action: o.state === 'published' ? 'unpublish' : 'publish' })}>{o.state === 'published' ? 'Unpublish' : 'Publish'}</button>
              <button type="button" className="mx-btn" onClick={() => window.confirm(`Archive “${o.title}”? This cannot be undone here.`) && act('PATCH', `/admin/opportunities/${o.id}`, { action: 'archive' })}>Archive</button>
            </div>}</li>
        ))}
      </ul>
      <AnnouncementsAdmin />
      <EventsAdmin />
      <SectionsAdmin />
      <EnrolMember />
      <CommitteeV1Admin />
      <ArenaAdmin />
      <h2>Recent actions</h2>
      <ul>{data.audit.map((a, i) => <li key={i}>{a.at}: {a.email} {a.action} {a.target}</li>)}</ul>
    </div>
  );
}
