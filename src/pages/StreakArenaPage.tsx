import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useApi } from '../services/opportunities';
import { useUserData } from '../services/userData';
import { VolumetricClouds } from '../components/atmosphere/VolumetricClouds';
import './matches.css';

const COMMON_TIMEZONES = ['UTC', 'Asia/Kolkata', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Singapore', 'Australia/Sydney'];

type Overview = {
  scoring: Record<string, { points: number; weeklyLimit: number; streakEligible: boolean; label: string }>;
  activeSeason: any | null;
  seasons: any[];
  blocks: { id: number; slug: string; name: string; description: string }[];
  standings: { user_id: number; block_id: number | null; points: number; active_days: number; wins_1v1: number; display: string }[];
  blockHolders: { id: number; name: string; description: string; shared: boolean; holders: { user_id: number; points: number; active_days: number; wins_1v1: number }[] }[];
  champions: any[];
};

type MyArena = {
  timezone: string;
  timezoneChangedAt: string | null;
  activeSeason: any | null;
  seasonEntry: { season_id: number; user_id: number; block_id: number } | null;
  seasonPoints: number;
  seasonActiveDays: number;
  blockLocked: boolean;
  streaks: { current: number; longest: number; activeDays: number };
  history: any[];
  certificates: { code: string; category: string; issued_at: string; revoked: number; season_name: string }[];
  challenges: any[];
};

export function StreakArenaPage() {
  const [, , { user }] = useUserData();
  const [params] = useSearchParams();
  const verifyParam = params.get('verify') ?? '';

  const [tab, setTab] = useState<'overview' | 'leaderboard' | 'challenges' | 'certificates'>('overview');
  const [note, setNote] = useState('');
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('');
  const [certCode, setCertCode] = useState(verifyParam);
  const [certResult, setCertResult] = useState<any | null>(null);
  const [tzValue, setTzValue] = useState('UTC');

  const overview = useApi<Overview | null>('/arena/v1/overview', null);
  const me = useApi<MyArena | null>('/arena/v1/me', null);
  const rubrics = useApi<any[]>('/arena/v1/rubrics', []);
  const opponents = useApi<{ id: number; handle: string }[]>('/arena/v1/opponents', []);
  const seasonStandings = useApi<any | null>(selectedSeasonId ? `/arena/v1/seasons/${selectedSeasonId}/standings` : '/arena/v1/overview', null);

  useEffect(() => {
    if (me.data?.timezone) setTzValue(me.data.timezone);
  }, [me.data?.timezone]);

  const checkCert = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    try {
      const res = await api('GET', `/arena/v1/certificates/${encodeURIComponent(clean)}`);
      setCertResult(res);
    } catch {
      try {
        const legacy = await api('GET', `/arena/certificates/${encodeURIComponent(clean)}`);
        setCertResult(legacy);
      } catch (err) {
        setCertResult({ error: (err as Error).message });
      }
    }
  };

  useEffect(() => {
    if (verifyParam) {
      setTab('certificates');
      void checkCert(verifyParam);
    }
  }, [verifyParam]);

  const chooseBlock = async (blockId: number) => {
    if (!overview.data?.activeSeason) return;
    setNote('');
    try {
      await api('PUT', `/arena/v1/seasons/${overview.data.activeSeason.id}/block`, { block_id: blockId });
      setNote('Arena block updated.');
      void me.reload();
      void overview.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const updateTimezone = async (e: FormEvent) => {
    e.preventDefault();
    setNote('');
    try {
      await api('PUT', '/arena/v1/me/timezone', { timezone: tzValue });
      setNote('Timezone updated.');
      void me.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const sendChallenge = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!overview.data?.activeSeason) return;
    try {
      await api('POST', '/arena/v1/challenges', {
        ...Object.fromEntries(new FormData(form)),
        season_id: overview.data.activeSeason.id,
      });
      form.reset();
      setNote('Challenge invitation sent (48-hour acceptance window).');
      void me.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const respondChallenge = async (id: number, action: 'accept' | 'decline') => {
    try {
      await api('POST', `/arena/v1/challenges/${id}/respond`, { action });
      setNote(action === 'accept' ? 'Challenge accepted! You have 72 hours to submit.' : 'Challenge declined.');
      void me.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const active = overview.data?.activeSeason;
  const daysLeft = active ? Math.max(0, Math.ceil((Date.parse(active.ends_at) - Date.now()) / 864e5)) : null;
  const activeRank = me.data && overview.data ? overview.data.standings.findIndex((s) => s.user_id === user?.id) + 1 : 0;

  return (
    <div className="relative overflow-x-clip" data-no-motion>
      <div className="pointer-events-none fixed inset-x-0 top-16 h-[42vh] -z-0 opacity-80">
        <VolumetricClouds variant="subtle" parallax={false} />
      </div>
      <div className="mx relative z-10" style={{ maxWidth: 960 }} data-no-motion>
      <p className="text-xs uppercase tracking-[0.14em] text-[#5C6677]">Official V1 Competition</p>
      <h1 className="font-display">Streak Arena</h1>
      <p className="mt-2 text-[#334155]">
        28-day competitive seasons with verified scoring, daily streaks, block ownership, 1v1 challenges, and verifiable certificates.
      </p>

      <div className="mx-tabs justify-start mt-6" role="tablist" aria-label="Streak Arena sections">
        {([
          ['overview', 'Overview & Streaks'],
          ['leaderboard', 'Leaderboard & Blocks'],
          ['challenges', '1v1 Challenges'],
          ['certificates', 'Certificates & Verify'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {note && <p role="status" className="mt-3 text-sm font-medium text-[#1D4ED8]">{note}</p>}
      {overview.loading && <p className="mt-4">Loading…</p>}
      {overview.error && <p role="alert" className="mt-4">{overview.error}</p>}

      {overview.data && tab === 'overview' && (
        <section className="mt-6 space-y-6">
          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
            {active ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-[0.12em] font-semibold text-[#1D4ED8]">Active Season</span>
                  <h2 className="text-2xl font-bold mt-1">{active.name}</h2>
                  <p className="text-sm text-[#5C6677]">
                    {new Date(active.starts_at).toLocaleDateString()} → {new Date(active.ends_at).toLocaleDateString()} · {daysLeft} day(s) remaining
                  </p>
                </div>
                <span className="rounded-full border border-[#0B162C]/20 px-4 py-1 text-xs font-semibold uppercase">{active.status}</span>
              </div>
            ) : (
              <div>
                <h2 className="font-bold text-xl">No active season right now</h2>
                <p className="text-sm text-[#5C6677] mt-1">An administrator can schedule and activate the next 28-day season from the Admin console.</p>
              </div>
            )}
          </div>

          {user && me.data ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Season points', me.data.seasonPoints],
                  ['Rank', activeRank > 0 ? `#${activeRank}` : '—'],
                  ['Current streak', `${me.data.streaks.current}d`],
                  ['Longest streak', `${me.data.streaks.longest}d`],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-xl border border-[#0B162C]/12 bg-white/85 p-4">
                    <span className="block text-xs text-[#5C6677]">{label}</span>
                    <strong className="text-2xl font-bold">{val}</strong>
                  </div>
                ))}
              </div>

              {active && overview.data.blocks.length > 0 && (
                <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
                  <h3 className="font-bold text-lg">Your Season Block</h3>
                  <p className="text-xs text-[#5C6677] mt-1">
                    {me.data.blockLocked
                      ? 'Your block selection is locked because you have earned verified points this season.'
                      : 'Choose one block for this season. It locks automatically after your first awarded point.'}
                  </p>
                  <div className="grid sm:grid-cols-3 gap-3 mt-4">
                    {overview.data.blocks.map((b) => {
                      const selected = me.data?.seasonEntry?.block_id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          disabled={me.data?.blockLocked}
                          onClick={() => void chooseBlock(b.id)}
                          className={`rounded-xl border p-4 text-left transition ${selected ? 'border-[#1D4ED8] bg-[#1D4ED8]/10' : 'border-[#0B162C]/12 bg-white'} ${me.data?.blockLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <strong className="block">{b.name}</strong>
                          <small className="text-[#5C6677]">{b.description || 'Arena block'}</small>
                          {selected && <span className="block text-xs font-semibold text-[#1D4ED8] mt-1">Selected</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
                <h3 className="font-bold text-lg">Timezone & Streak History</h3>
                <p className="text-xs text-[#5C6677] mt-1">
                  Current timezone: <strong>{me.data.timezone}</strong>
                  {me.data.timezoneChangedAt ? ` · last changed ${me.data.timezoneChangedAt.slice(0, 10)}` : ''} (max 1 change per 30 days).
                </p>
                <form className="flex flex-wrap gap-2 mt-3" onSubmit={updateTimezone}>
                  <select className="mx-input max-w-xs m-0" value={tzValue} onChange={(e) => setTzValue(e.target.value)} aria-label="IANA timezone">
                    {COMMON_TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                  </select>
                  <button type="submit" className="mx-btn">Update timezone</button>
                </form>

                <h4 className="font-semibold mt-5">Recent Verified Activity ({me.data.history.length})</h4>
                <ul className="mx-list mt-2">
                  {!me.data.history.length && <li>No verified scoring transactions yet.</li>}
                  {me.data.history.slice(0, 15).map((h) => (
                    <li key={h.id}>
                      <small>{h.local_date} · {h.activity_type}</small>
                      <strong>+{h.effective_points} pts — {h.reason}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <p className="text-sm"><Link className="underline" to="/account">Log in</Link> to select a block, track streaks, and join 1v1 challenges.</p>
          )}

          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
            <h3 className="font-bold text-lg">Official Scoring Table</h3>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-xs sm:text-sm text-left min-w-0">
                <thead>
                  <tr className="border-b border-[#0B162C]/12">
                    <th className="py-2 pr-2 sm:pr-4">Activity</th>
                    <th className="py-2 pr-2 sm:pr-4">Pts</th>
                    <th className="py-2 pr-2 sm:pr-4">Cap</th>
                    <th className="py-2">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(overview.data.scoring).map(([k, rule]) => (
                    <tr key={k} className="border-b border-[#0B162C]/8">
                      <td className="py-2 pr-2 sm:pr-4">{rule.label}</td>
                      <td className="py-2 pr-2 sm:pr-4 font-semibold whitespace-nowrap">+{rule.points}</td>
                      <td className="py-2 pr-2 sm:pr-4 whitespace-nowrap">{rule.weeklyLimit}/wk</td>
                      <td className="py-2 whitespace-nowrap">{rule.streakEligible ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {overview.data && tab === 'leaderboard' && (
        <section className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <select
              className="mx-input max-w-xs m-0"
              aria-label="Select season"
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(e.target.value)}
            >
              <option value="">Active season standings</option>
              {overview.data.seasons.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.status})</option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
            <h2 className="font-bold text-xl">Standings</h2>
            <p className="text-xs text-[#5C6677] mt-1">Tie-breaker order: season points → verified active days → 1v1 victories → shared champion.</p>
            {(() => {
              const rows = selectedSeasonId ? seasonStandings.data?.standings ?? [] : overview.data.standings;
              if (!rows.length) return <p className="mt-3 text-sm text-[#5C6677]">No standings recorded yet for this season.</p>;
              return (
                <ol className="mx-list mt-3">
                  {rows.map((s: any, idx: number) => (
                    <li key={s.user_id}>
                      <strong>#{idx + 1} · {s.display}</strong>
                      <span>{s.points} pts · {s.active_days} active days · {s.wins_1v1} 1v1 wins</span>
                    </li>
                  ))}
                </ol>
              );
            })()}
          </div>

          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
            <h2 className="font-bold text-xl">Current Block Holders</h2>
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              {!overview.data.blockHolders.length && <p className="text-sm text-[#5C6677]">No arena blocks configured yet.</p>}
              {overview.data.blockHolders.map((b) => (
                <div key={b.id} className="rounded-xl border border-[#0B162C]/12 p-4">
                  <strong>{b.name}</strong>
                  <p className="text-xs text-[#5C6677] mt-1">{b.description || 'Arena block'}</p>
                  <p className="text-sm mt-2">
                    {!b.holders.length ? 'Unclaimed' : `${b.shared ? 'Shared: ' : ''}${b.holders.map((h) => `Player #${h.user_id} (${h.points} pts)`).join(', ')}`}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {overview.data.champions.length > 0 && (
            <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
              <h2 className="font-bold text-xl">Historical Block Champions</h2>
              <ul className="mx-list mt-2">
                {overview.data.champions.map((c, i) => (
                  <li key={i}>
                    <strong>{c.season_name} — {c.block_name}</strong>
                    <span>Player #{c.user_id} · {c.season_points} pts · {c.active_days} active days{c.shared ? ' (shared champion)' : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {tab === 'challenges' && (
        <section className="mt-6 space-y-6">
          {!user ? (
            <p><Link className="underline" to="/account">Log in</Link> to send and accept 1v1 challenges.</p>
          ) : (
            <>
              <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
                <h2 className="font-bold text-xl">Send 1v1 Challenge Invitation</h2>
                <p className="text-xs text-[#5C6677] mt-1">
                  48h to accept · 72h to submit · judged independently on a 100-point rubric · max 1 active challenge at a time · max 2 scored matches/week.
                </p>
                {!active || !rubrics.data.length ? (
                  <p className="text-sm text-[#5C6677] mt-3">Requires an active season and at least one published 100-point rubric.</p>
                ) : (
                  <form className="mx-form" onSubmit={sendChallenge}>
                    <label>Opponent
                      <select className="mx-input" name="opponent_id" required>
                        {opponents.data.map((o) => <option key={o.id} value={o.id}>{o.handle}</option>)}
                      </select>
                    </label>
                    <label>100-point judging rubric
                      <select className="mx-input" name="rubric_id" required>
                        {rubrics.data.map((rb) => <option key={rb.id} value={rb.id}>{rb.name} (v{rb.version})</option>)}
                      </select>
                    </label>
                    <label>Challenge prompt<textarea className="mx-input" name="prompt" rows={3} required /></label>
                    <button type="submit" className="mx-btn mx-go">Send invitation</button>
                  </form>
                )}
              </div>

              <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
                <h2 className="font-bold text-xl">Your Challenges</h2>
                <ul className="mx-list mt-2">
                  {!me.data?.challenges.length && <li>No challenges yet.</li>}
                  {me.data?.challenges.map((ch) => (
                    <li key={ch.id}>
                      <strong>#{ch.id} · {ch.season_name} · <span className="capitalize">{ch.status}</span></strong>
                      <span>{ch.prompt}</span>
                      {ch.status === 'invited' && ch.opponent_id === user.id && (
                        <div className="mx-actions">
                          <button type="button" className="mx-btn mx-go" onClick={() => void respondChallenge(ch.id, 'accept')}>Accept (72h submit)</button>
                          <button type="button" className="mx-btn" onClick={() => void respondChallenge(ch.id, 'decline')}>Decline</button>
                        </div>
                      )}
                      {ch.status === 'accepted' && (
                        <form className="mx-form w-full" onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            await api('POST', `/arena/v1/challenges/${ch.id}/submit`, Object.fromEntries(new FormData(e.currentTarget)));
                            setNote('Challenge submission saved.');
                            void me.reload();
                          } catch (err) { setNote((err as Error).message); }
                        }}>
                          <textarea className="mx-input" name="submission" rows={2} placeholder="Your challenge submission" required />
                          <button type="submit" className="mx-btn mx-go">Submit entry</button>
                        </form>
                      )}
                      {ch.status === 'judged' && (
                        <>
                          <small>Score: {ch.challenger_score} vs {ch.opponent_score} · {ch.winner_id === null ? 'Draw (+5 each)' : ch.winner_id === user.id ? 'You won (+10)' : 'Opponent won (+2)'}</small>
                          <small>Reviewer note: {ch.decision_reason}</small>
                          <button
                            type="button"
                            className="text-xs underline"
                            onClick={async () => {
                              const reason = window.prompt('Explain why you are appealing (48h window):');
                              if (!reason) return;
                              try { await api('POST', `/arena/v1/challenges/${ch.id}/appeal`, { reason }); setNote('Appeal submitted.'); void me.reload(); }
                              catch (err) { setNote((err as Error).message); }
                            }}
                          >
                            Submit appeal
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'certificates' && (
        <section className="mt-6 space-y-6">
          <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
            <h2 className="font-bold text-xl">Public Certificate Verification</h2>
            <p className="text-xs text-[#5C6677] mt-1">Verify any official Arena certificate code. Private member details are never exposed.</p>
            <form className="flex flex-wrap gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); void checkCert(certCode); }}>
              <input className="mx-input max-w-sm m-0" value={certCode} onChange={(e) => setCertCode(e.target.value)} placeholder="e.g., IU-AP-A1B2C3D4" aria-label="Certificate code" />
              <button type="submit" className="mx-btn mx-go">Verify</button>
            </form>
            {certResult && (
              <div className="mt-3 text-sm" role="status">
                {certResult.error ? (
                  <p className="text-red-700">{certResult.error}</p>
                ) : (
                  <p>
                    <strong>{certResult.valid ? 'Verified' : 'Revoked'}:</strong> {certResult.category || certResult.title} — {certResult.player_handle || certResult.player_name} ({certResult.season_name || `v${certResult.rules_version}`}, issued {certResult.issued_at?.slice(0, 10)})
                  </p>
                )}
              </div>
            )}
          </div>

          {user && (
            <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
              <h2 className="font-bold text-xl">Your Issued Certificates</h2>
              <p className="text-xs text-[#5C6677] mt-1">Eligibility: Participant (5 days & 40 pts), Finisher (12 days & 80 pts), Block Champion (final holder at season close).</p>
              <ul className="mx-list mt-3">
                {!me.data?.certificates.length && <li>No certificates issued yet.</li>}
                {me.data?.certificates.map((c) => (
                  <li key={c.code}>
                    <strong>{c.category} — {c.season_name}</strong>
                    <span>Code: {c.code} · Issued {c.issued_at.slice(0, 10)}{c.revoked ? ' · REVOKED' : ''}</span>
                    <a className="text-xs underline text-[#1D4ED8]" href={`/streak-arena?verify=${encodeURIComponent(c.code)}`}>Verification link</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      </div>
    </div>
  );
}

export { ArenaV1Admin as ArenaAdmin } from '../components/admin/ArenaV1Admin';
