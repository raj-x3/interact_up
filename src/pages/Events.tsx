import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { ImageField } from './Marketplace';
import './matches.css';

const TYPES = ['Workshop', 'Leader talk', 'Debate', 'Meetup', 'Campus activity', 'Community event'];
type Item = { id: number; title: string; description: string; category: string; location: string; starts_at: string; url: string; image: string; status: string; past: number };
const none: Item[] = [];

export function EventsPage() {
  const { data, loading, error } = useApi('/events', none);
  const [type, setType] = useState('');
  const list = data.filter((e) => !type || e.category === type);
  return (
    <div className="mx" style={{ maxWidth: 1000 }}>
      <h1 className="font-display">Event Gallery</h1>
      <select className="mx-input" aria-label="Event type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="">All events</option>
        {TYPES.map((t) => <option key={t}>{t}</option>)}
      </select>
      {loading || error ? <p role="status">{error || 'Loading…'}</p> : !list.length ? <p className="mt-6">No events published yet.</p> : (
        <ul className="grid gap-6 mt-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((e) => (
            <li key={e.id} className="min-w-0 break-words">
              {e.image && <img src={e.image} alt={`Photo from ${e.title}`} loading="lazy" className="w-full aspect-[4/3] object-cover rounded-2xl" />}
              <small>{e.category} · {e.starts_at}{e.past ? '' : ' · upcoming'}</small>
              <h2 className="font-bold text-xl">{e.title}</h2>
              <p>{e.location}</p>
              <p className="whitespace-pre-line">{e.description}</p>
              {e.url && <a className="underline" href={e.url} target="_blank" rel="noopener noreferrer">Event link or video</a>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EventsAdmin() {
  const { data, error, reload } = useApi('/admin/events', none);
  const [editing, setEditing] = useState<Item | null>(null);
  const [round, setRound] = useState(0);
  const [note, setNote] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      await api(editing ? 'PUT' : 'POST', `/admin/events${editing ? `/${editing.id}` : ''}`, Object.fromEntries(new FormData(e.currentTarget)));
      setEditing(null); setRound(round + 1); setNote('Event saved.'); await reload();
    } catch (x) { setNote((x as Error).message); }
  };
  const input = (name: 'title' | 'location' | 'url' | 'starts_at', label: string, type = 'text', required = false) => (
    <label>{label}<input className="mx-input" name={name} type={type} required={required} defaultValue={editing?.[name]} /></label>
  );
  return (
    <section aria-label="Manage events">
      <h2>Events</h2>
      <form key={editing?.id ?? `new${round}`} className="mx-form" onSubmit={submit}>
        {input('title', 'Event name', 'text', true)}
        {input('starts_at', 'Event date', 'date', true)}
        {input('location', 'Venue')}
        {input('url', 'Event or video link (optional)', 'url')}
        <label>Event type<select className="mx-input" name="category" defaultValue={editing?.category}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Summary<textarea className="mx-input" name="description" rows={3} defaultValue={editing?.description} /></label>
        <ImageField label="Event photo" name="image" initial={editing?.image} />
        <label>Event visibility<select className="mx-input" name="status" defaultValue={editing?.status ?? 'unpublished'}><option value="unpublished">Unpublished</option><option value="published">Published</option></select></label>
        <button type="submit" className="mx-btn mx-go">{editing ? 'Update event' : 'Create event'}</button>
      </form>
      <p role="status">{error || note}</p>
      <ul className="mx-list">
        {data.map((e) => (
          <li key={e.id}><strong>{e.title}</strong><span>{e.starts_at} · {e.status}</span>
            <button type="button" className="mx-btn" onClick={() => setEditing(e)}>Edit event</button></li>
        ))}
      </ul>
    </section>
  );
}
