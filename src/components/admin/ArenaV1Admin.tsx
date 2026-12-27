import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { useApi } from '../../services/opportunities';
import '../../pages/matches.css';

const ACTIVITY_OPTIONS = [
  ['approved_task', 'Approved task/project (+10, max 3/wk)'],
  ['verified_event', 'Verified event attendance (+5, max 2/wk)'],
  ['speak_booth', 'Completed Speak Booth (+3, max 2/wk)'],
  ['mind_nutrients', 'Mind Nutrients participation (+5, max 2/wk)'],
  ['volunteering', 'Volunteering/campus contribution (+10, max 2/wk)'],
] as const;

type Dash = {
  seasons: any[];
  blocks: any[];
  rubrics: any[];
  players: { id: number; email: string; handle: string }[];
  transactions: any[];
  challenges: any[];
  appeals: any[];
  certificates: any[];
};

export function ArenaV1Admin() {
  const { data, error, reload } = useApi<Dash>('/admin/arena/v1/dashboard', {
    seasons: [], blocks: [], rubrics: [], players: [], transactions: [], challenges: [], appeals: [], certificates: [],
  });
  const [note, setNote] = useState('');
  const [c1, setC1] = useState(50);
  const [c2, setC2] = useState(50);

  const act = async (method: string, path: string, body?: unknown, confirmMsg?: string) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    try {
      await api(method, path, body);
      setNote('Saved.');
      await reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const formPost = (path: string, map?: (fd: Record<string, string>) => unknown, confirmMsg?: string) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    const form = e.currentTarget;
    const raw = Object.fromEntries(new FormData(form)) as Record<string, string>;
    try {
      await api('POST', path, map ? map(raw) : raw);
      form.reset();
      setNote('Saved.');
      await reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  return (
    <section aria-label="Streak Arena V1 Administration" className="mt-10 space-y-4">
      <h2>Streak Arena V1 Administration</h2>
      <p role="status" className="text-sm text-[#1D4ED8]">{error || note}</p>

      {/* Seasons */}
      <details className="rounded-xl border border-[#0B162C]/12 p-4" open>
        <summary className="cursor-pointer font-semibold">Seasons (28-day cycle) — {data.seasons.length}</summary>
        <form className="mx-form" onSubmit={formPost('/admin/arena/v1/seasons', (d) => ({ name: d.name, starts_at: new Date(d.starts_at).toISOString() }))}>
          <label>Season name<input className="mx-input" name="name" placeholder="e.g., Season 1 — Q1 2027" required /></label>
          <label>Start date (UTC)<input className="mx-input" name="starts_at" type="date" required /></label>
          <button type="submit" className="mx-btn mx-go">Create 28-day draft season</button>
        </form>
        <ul className="mx-list mt-3">
          {data.seasons.map((s) => (
            <li key={s.id}>
              <strong>{s.name}</strong>
              <span className="capitalize">{s.status} · {s.starts_at.slice(0, 10)} → {s.ends_at.slice(0, 10)}</span>
              <div className="mx-actions">
                {s.status === 'draft' && (
                  <>
                    <button type="button" className="mx-btn" onClick={() => void act('PATCH', `/admin/arena/v1/seasons/${s.id}/status`, { status: 'scheduled' })}>Schedule</button>
                    <button type="button" className="mx-btn mx-go" onClick={() => void act('PATCH', `/admin/arena/v1/seasons/${s.id}/status`, { status: 'active' }, `Activate "${s.name}"?`)}>Activate</button>
                  </>
                )}
                {s.status === 'scheduled' && (
                  <button type="button" className="mx-btn mx-go" onClick={() => void act('PATCH', `/admin/arena/v1/seasons/${s.id}/status`, { status: 'active' }, `Activate "${s.name}"?`)}>Activate</button>
                )}
                {(s.status === 'active' || s.status === 'finalizing') && (
                  <button type="button" className="mx-btn mx-go" onClick={() => void act('POST', `/admin/arena/v1/seasons/${s.id}/finalize`, {}, `Finalize "${s.name}" and issue verified certificates? Completed seasons cannot be modified.`)}>Finalize & issue certificates</button>
                )}
                {s.status === 'completed' && (
                  <button type="button" className="mx-btn" onClick={() => void act('PATCH', `/admin/arena/v1/seasons/${s.id}/status`, { status: 'archived' })}>Archive</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </details>

      {/* Official Scoring */}
      <details className="rounded-xl border border-[#0B162C]/12 p-4">
        <summary className="cursor-pointer font-semibold">Award Official Verified Activity Points</summary>
        <form className="mx-form" onSubmit={formPost('/admin/arena/v1/scores')}>
          <label>Active season
            <select className="mx-input" name="season_id" required>
              {data.seasons.filter((s) => s.status === 'active').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Player
            <select className="mx-input" name="user_id" required>
              {data.players.map((p) => <option key={p.id} value={p.id}>{p.handle} ({p.email})</option>)}
            </select>
          </label>
          <label>Verified activity type
            <select className="mx-input" name="activity_type" required>
              {ACTIVITY_OPTIONS.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </label>
          <label>Unique source reference (prevents duplicates)<input className="mx-input" name="source_ref" placeholder="e.g., task-42-u7" required /></label>
          <label>Reason<input className="mx-input" name="reason" required /></label>
          <label>Occurred date (UTC)<input className="mx-input" name="occurred_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
          <button type="submit" className="mx-btn mx-go">Award verified points</button>
        </form>

        <h3 className="font-semibold mt-5">Recent transactions ({data.transactions.length})</h3>
        <ul className="mx-list mt-2">
          {data.transactions.slice(0, 15).map((t) => (
            <li key={t.id}>
              <strong>#{t.id} · {t.handle} · {t.effective_points} pts ({t.activity_type})</strong>
              <span>{t.local_date} · {t.reason} · ref: {t.source_ref}</span>
              <button
                type="button"
                className="text-xs underline"
                onClick={() => {
                  const pts = window.prompt(`Corrected points for tx #${t.id} (was ${t.effective_points}):`, String(t.effective_points));
                  if (pts === null) return;
                  const reason = window.prompt('Reason for audited correction:');
                  if (!reason) return;
                  void act('POST', `/admin/arena/v1/scores/${t.id}/correct`, { corrected_points: Number(pts), reason });
                }}
              >
                Correct score (audited)
              </button>
            </li>
          ))}
        </ul>

        <h3 className="font-semibold mt-5">Platform-outage streak credit</h3>
        <form className="mx-form" onSubmit={formPost('/admin/arena/v1/outage-credit')}>
          <label>Season
            <select className="mx-input" name="season_id" required>
              {data.seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Player
            <select className="mx-input" name="user_id" required>
              {data.players.map((p) => <option key={p.id} value={p.id}>{p.handle}</option>)}
            </select>
          </label>
          <label>Local calendar date<input className="mx-input" name="local_date" type="date" required /></label>
          <label>Verified outage reason<input className="mx-input" name="reason" required /></label>
          <button type="submit" className="mx-btn">Grant outage credit</button>
        </form>
      </details>

      {/* Rubrics */}
      <details className="rounded-xl border border-[#0B162C]/12 p-4">
        <summary className="cursor-pointer font-semibold">100-Point Rubrics ({data.rubrics.length})</summary>
        <form
          className="mx-form"
          onSubmit={formPost('/admin/arena/v1/rubrics', (d) => ({
            name: d.name,
            publish: d.publish === 'on',
            criteria: [
              { name: d.c1_name, max_points: Number(d.c1_pts), description: d.c1_desc || '' },
              { name: d.c2_name, max_points: Number(d.c2_pts), description: d.c2_desc || '' },
            ],
          }))}
        >
          <label>Rubric name<input className="mx-input" name="name" required /></label>
          <label>Criterion 1 name<input className="mx-input" name="c1_name" defaultValue="Clarity & Structure" required /></label>
          <label>Criterion 1 max points<input className="mx-input" name="c1_pts" type="number" min={1} max={99} value={c1} onChange={(e) => setC1(Number(e.target.value))} required /></label>
          <label>Criterion 2 name<input className="mx-input" name="c2_name" defaultValue="Evidence & Impact" required /></label>
          <label>Criterion 2 max points<input className="mx-input" name="c2_pts" type="number" min={1} max={99} value={c2} onChange={(e) => setC2(Number(e.target.value))} required /></label>
          <p className="text-xs font-medium">Total: {c1 + c2} / 100 points</p>
          <label className="mx-check"><input type="checkbox" name="publish" defaultChecked />Publish rubric immediately</label>
          <button type="submit" className="mx-btn mx-go">Create rubric</button>
        </form>
        <ul className="mx-list mt-3">
          {data.rubrics.map((rb) => (
            <li key={rb.id}><strong>{rb.name} (v{rb.version})</strong><span>{rb.status}</span></li>
          ))}
        </ul>
      </details>

      {/* Challenges & Appeals */}
      <details className="rounded-xl border border-[#0B162C]/12 p-4">
        <summary className="cursor-pointer font-semibold">1v1 Challenges ({data.challenges.length}) & Appeals ({data.appeals.length})</summary>
        <ul className="mx-list mt-2">
          {!data.challenges.length && <li>No challenges yet.</li>}
          {data.challenges.map((ch) => (
            <li key={ch.id}>
              <strong>#{ch.id}: {ch.challenger_handle} vs {ch.opponent_handle} ({ch.status})</strong>
              <span>{ch.prompt}</span>
              {ch.challenger_submission && <small>Challenger: {ch.challenger_submission}</small>}
              {ch.opponent_submission && <small>Opponent: {ch.opponent_submission}</small>}
              {ch.status === 'accepted' && (
                <button
                  type="button"
                  className="mx-btn"
                  onClick={() => {
                    const cs = window.prompt(`${ch.challenger_handle} score (0-100):`);
                    const os = window.prompt(`${ch.opponent_handle} score (0-100):`);
                    const reason = window.prompt('Judging reason:');
                    if (cs === null || os === null || !reason) return;
                    void act('POST', `/admin/arena/v1/challenges/${ch.id}/judge`, { challenger_score: Number(cs), opponent_score: Number(os), reason });
                  }}
                >
                  Record independent judgement
                </button>
              )}
            </li>
          ))}
        </ul>
        {data.appeals.length > 0 && (
          <ul className="mx-list mt-4">
            {data.appeals.map((a) => (
              <li key={a.id}>
                <strong>Appeal #{a.id} (challenge #{a.challenge_id}) — {a.appellant_handle} ({a.status})</strong>
                <span>{a.reason}</span>
                {a.status === 'pending' && (
                  <div className="mx-actions">
                    {(['upheld', 'overturned'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className="mx-btn"
                        onClick={() => {
                          const outcome_note = window.prompt(`Outcome note for ${st}:`);
                          if (!outcome_note) return;
                          void act('POST', `/admin/arena/v1/appeals/${a.id}/resolve`, { status: st, outcome_note });
                        }}
                      >
                        Mark {st}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </details>

      {/* Certificates */}
      <details className="rounded-xl border border-[#0B162C]/12 p-4">
        <summary className="cursor-pointer font-semibold">Issued V1 Certificates ({data.certificates.length})</summary>
        <ul className="mx-list mt-2">
          {!data.certificates.length && <li>No certificates issued yet (issued on season finalization).</li>}
          {data.certificates.map((c) => (
            <li key={c.id}>
              <strong>{c.code} · {c.category}</strong>
              <span>{c.player_handle} · {c.season_name} · {c.revoked ? `REVOKED (${c.revoke_reason})` : 'active'}</span>
              {!c.revoked && (
                <button
                  type="button"
                  className="text-xs underline text-red-700"
                  onClick={() => {
                    const reason = window.prompt('Revocation reason (audited):');
                    if (reason) void act('POST', `/admin/arena/v1/certificates/${c.id}/revoke`, { reason });
                  }}
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
