import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { ImageField } from './Marketplace';
import { VolumetricClouds } from '../components/atmosphere/VolumetricClouds';
import './matches.css';

const TYPES = ['Workshop', 'Leader talk', 'Debate', 'Meetup', 'Campus activity', 'Community event'];
type Item = { id: number; title: string; description: string; category: string; location: string; starts_at: string; url: string; image: string; status: string; past: number };
const none: Item[] = [];

export function EventsPage() {
  const { data, loading, error } = useApi('/events', none);
  const [type, setType] = useState('');
  const list = data.filter((e) => !type || e.category === type);
  return (
    <div data-no-motion>
      <section className="relative overflow-hidden text-[#FAF8F4] py-20 sm:py-28">
        <VolumetricClouds variant="archive" />
        <div className="editorial-container relative z-10 max-w-4xl">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#FCD34D]/90 font-medium">Digital Archive</p>
          <h1 className="font-display font-bold tracking-[-0.04em] leading-[1.02] text-[clamp(2.6rem,7vw,5.25rem)] mt-3">
            Event Gallery
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-200/90 max-w-xl leading-relaxed">
            Workshops, leader talks, debates, and community meetups — documented strictly from published InteractUp records.
          </p>
          <div className="mt-7 max-w-xs">
            <select
              className="w-full min-h-11 rounded-full border border-white/25 bg-white/10 backdrop-blur-md px-4 text-sm text-white focus:outline-none"
              aria-label="Event type"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="" className="text-[#0B162C]">All event types</option>
              {TYPES.map((t) => <option key={t} value={t} className="text-[#0B162C]">{t}</option>)}
            </select>
          </div>
        </div>
      </section>

      <div className="editorial-container py-14 sm:py-20">
        {loading || error ? <p role="status">{error || 'Loading…'}</p> : !list.length ? (
          <div className="rounded-2xl border border-[#0B162C]/10 bg-white/75 p-10 text-center max-w-xl mx-auto">
            <h2 className="font-display text-2xl font-semibold text-[#0B162C]">No events published yet</h2>
            <p className="text-sm text-[#5C6677] mt-2">
              Published workshops, debates, and community gatherings will appear here as an archive.
            </p>
          </div>
        ) : (
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((e, idx) => (
              <li
                key={e.id}
                className={`iu-poster-card group min-w-0 break-words rounded-2xl border border-[#0B162C]/10 bg-white overflow-hidden flex flex-col ${idx === 0 ? 'lg:col-span-2' : ''}`}
              >
                {e.image && (
                  <div className={`overflow-hidden ${idx === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]'}`}>
                    <img
                      src={e.image}
                      alt={`Photo from ${e.title}`}
                      loading="lazy"
                      className="iu-poster-img w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 flex flex-col gap-2 flex-1">
                  <small className="text-[11px] uppercase tracking-[0.12em] text-[#5C6677] font-medium">
                    {e.category} · {e.starts_at}{e.past ? '' : ' · upcoming'}
                  </small>
                  <h2 className="font-display font-bold text-2xl text-[#0B162C] leading-tight">{e.title}</h2>
                  {e.location && <p className="text-xs text-[#5C6677]">{e.location}</p>}
                  <p className="text-sm text-[#334155] whitespace-pre-line leading-relaxed">{e.description}</p>
                  {e.url && (
                    <a
                      className="mt-auto pt-3 text-sm font-semibold text-[#1D4ED8] underline underline-offset-4"
                      href={e.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open event link or video
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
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
