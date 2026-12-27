import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { useApi } from '../../services/opportunities';
import '../../pages/matches.css';

type RoleRow = {
  user_id: number;
  email: string;
  name: string;
  role_title: string;
  tenure: string;
  committee_role: 'member' | 'team_lead' | 'committee_admin';
  can_read_concerns: number;
};
type TeamRow = {
  id: number;
  name: string;
  description: string;
  lead_user_id: number | null;
  lead_name: string | null;
  members: { user_id: number; name: string; role_title: string }[];
};

export function CommitteeV1Admin() {
  const roles = useApi<RoleRow[]>('/admin/committee/v1/roles', []);
  const teams = useApi<TeamRow[]>('/admin/committee/v1/teams', []);
  const [note, setNote] = useState('');

  const updateRole = async (userId: number, committee_role: string, can_read_concerns: boolean) => {
    try {
      await api('PUT', `/admin/committee/v1/roles/${userId}`, { committee_role, can_read_concerns });
      setNote('Committee role updated (audited).');
      await roles.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const createTeam = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api('POST', '/admin/committee/v1/teams', Object.fromEntries(new FormData(form)));
      form.reset();
      setNote('Team created.');
      await teams.reload();
      await roles.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const addTeamMember = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api('POST', `/admin/committee/v1/teams/${fd.team_id}/members`, { user_id: Number(fd.user_id) });
      setNote('Member added to team.');
      await teams.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  return (
    <section aria-label="Committee V1 Roles and Teams" className="mt-8 space-y-4">
      <h2>Committee V1 Roles & Teams</h2>
      <p className="text-xs text-[#5C6677]">
        Platform Admin manages roles and teams only — confidential personal records, accountability notes, and concern reports remain strictly restricted to authorized committee roles.
      </p>
      <p role="status" className="text-sm text-[#1D4ED8]">{note}</p>

      <details className="rounded-xl border border-[#0B162C]/12 p-4" open>
        <summary className="cursor-pointer font-semibold">Member Roles ({roles.data.length})</summary>
        <ul className="mx-list mt-3">
          {!roles.data.length && <li>No enrolled committee members yet.</li>}
          {roles.data.map((m) => (
            <li key={m.user_id}>
              <strong>{m.name} ({m.role_title})</strong>
              <span>{m.email} · current: {m.committee_role}{m.can_read_concerns ? ' · concern access' : ''}</span>
              <div className="mx-actions">
                {(['member', 'team_lead', 'committee_admin'] as const).map((rName) => (
                  <button
                    key={rName}
                    type="button"
                    className={`mx-btn ${m.committee_role === rName ? 'mx-go' : ''}`}
                    onClick={() => void updateRole(m.user_id, rName, Boolean(m.can_read_concerns))}
                  >
                    {rName.replace('_', ' ')}
                  </button>
                ))}
                {m.committee_role === 'committee_admin' && (
                  <button
                    type="button"
                    className="mx-btn"
                    onClick={() => void updateRole(m.user_id, m.committee_role, !m.can_read_concerns)}
                  >
                    {m.can_read_concerns ? 'Revoke concern access' : 'Grant concern access'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </details>

      <details className="rounded-xl border border-[#0B162C]/12 p-4">
        <summary className="cursor-pointer font-semibold">Teams & Team Leads ({teams.data.length})</summary>
        <form className="mx-form" onSubmit={createTeam}>
          <label>Team name<input className="mx-input" name="name" required /></label>
          <label>Description<input className="mx-input" name="description" /></label>
          <label>Team Lead
            <select className="mx-input" name="lead_user_id">
              <option value="">Unassigned</option>
              {roles.data.map((m) => <option key={m.user_id} value={m.user_id}>{m.name} ({m.role_title})</option>)}
            </select>
          </label>
          <button type="submit" className="mx-btn mx-go">Create team</button>
        </form>

        {teams.data.length > 0 && roles.data.length > 0 && (
          <form className="mx-form mt-4" onSubmit={addTeamMember}>
            <label>Team
              <select className="mx-input" name="team_id" required>
                {teams.data.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label>Member
              <select className="mx-input" name="user_id" required>
                {roles.data.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
              </select>
            </label>
            <button type="submit" className="mx-btn">Add member to team</button>
          </form>
        )}

        <ul className="mx-list mt-3">
          {teams.data.map((t) => (
            <li key={t.id}>
              <strong>{t.name}</strong>
              <span>Lead: {t.lead_name ?? 'Unassigned'} · Members: {t.members.map((mm) => mm.name).join(', ') || 'none'}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
