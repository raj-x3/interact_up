import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import './matches.css';

const CATEGORIES = ['Community', 'Events', 'Programmes', 'Opportunities', 'Workshops', 'Newsletter', 'Achievements', 'Notices'];
type Item = { id: number; title: string; body: string; category: string; url: string; expires_at: string | null; status: string; published_at: string | null; expired: number };
const none: Item[] = [];

export function AnnouncementsPage() {
  const { data, loading, error } = useApi('/announcements', none);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [archive, setArchive] = useState(false);
  const list = data.filter((a) => !!a.expired === archive && (!category || a.category === category) && `${a.title} ${a.body}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="mx">
      <h1 className="font-display">Announcements</h1>
      <input className="mx-input" aria-label="Search announcements" placeholder="Search announcements" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select className="mx-input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <div className="mx-tabs">
        {[false, true].map((v) => <button key={String(v)} type="button" aria-pressed={archive === v} onClick={() => setArchive(v)}>{v ? 'Archive' : 'Current'}</button>)}
      </div>
      {loading || error ? <p role="status">{error || 'Loading…'}</p> : (
        <ul className="mx-list">
          {!list.length && <li>No announcements here.</li>}
          {list.map((a) => (
            <li key={a.id}>
              <small>{a.category} · {a.published_at?.slice(0, 10)}{a.expired ? ` · expired ${a.expires_at}` : a.expires_at ? ` · until ${a.expires_at}` : ''}</small>
              <strong>{a.title}</strong>
              <span className="whitespace-pre-line break-words">{a.body}</span>
              {a.url && !a.expired && <a className="underline" href={a.url} target="_blank" rel="noopener noreferrer">Open link</a>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AnnouncementsAdmin() {
  const { data, error, reload } = useApi('/admin/announcements', none);
  const [editing, setEditing] = useState<Item | null>(null);
  const [round, setRound] = useState(0);
  const [note, setNote] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await api(editing ? 'PUT' : 'POST', `/admin/announcements${editing ? `/${editing.id}` : ''}`, Object.fromEntries(new FormData(e.currentTarget)));
      setEditing(null); setRound(round + 1); setNote('Announcement saved.'); await reload();
    } catch (x) { setNote((x as Error).message); }
  };
  return (
    <section aria-label="Manage announcements">
      <h2>Announcements</h2>
      <form key={editing?.id ?? `new${round}`} className="mx-form" onSubmit={submit}>
        <label>Headline<input className="mx-input" name="title" defaultValue={editing?.title} required /></label>
        <label>Message<textarea className="mx-input" name="body" rows={4} defaultValue={editing?.body} required /></label>
        <label>Type<select className="mx-input" name="category" defaultValue={editing?.category}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Link (optional)<input className="mx-input" name="url" type="url" defaultValue={editing?.url} /></label>
        <label>Expires after (optional)<input className="mx-input" name="expires_at" type="date" defaultValue={editing?.expires_at ?? ''} /></label>
        <label>Visibility<select className="mx-input" name="status" defaultValue={editing?.status ?? 'unpublished'}><option value="unpublished">Unpublished</option><option value="published">Published</option></select></label>
        <button type="submit" className="mx-btn mx-go">{editing ? 'Update announcement' : 'Create announcement'}</button>
      </form>
      <p role="status">{error || note}</p>
      <ul className="mx-list">
        {data.map((a) => (
          <li key={a.id}><strong>{a.title}</strong><span>{a.expired ? 'expired' : a.status}</span>
            <button type="button" className="mx-btn" onClick={() => setEditing(a)}>Edit announcement</button></li>
        ))}
      </ul>
    </section>
  );
}
