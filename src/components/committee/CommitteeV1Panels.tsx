import { useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import { useApi } from '../../services/opportunities';
import '../../pages/matches.css';

type V1Me = {
  user_id: number;
  name: string;
  role_title: string;
  tenure: string;
  committee_role: 'member' | 'team_lead' | 'committee_admin';
  can_read_concerns: boolean;
  public_appreciation_opt_in: boolean;
  teams: { id: number; name: string; lead_user_id: number | null }[];
};

export function CommitteeV1Panels({ people }: { people: { id: number; name: string; role_title: string }[] }) {
  const me = useApi<V1Me | null>('/committee/v1/me', null);
  const appr = useApi<{ received: any[]; sent: any[]; total_received: number; public_opt_in: boolean }>('/committee/v1/appreciation/me', {
    received: [], sent: [], total_received: 0, public_opt_in: false,
  });
  const acc = useApi<any[]>(me.data ? `/committee/v1/accountability/user/${me.data.user_id}` : '/committee/v1/me', []);
  const concerns = useApi<any[]>(me.data?.committee_role === 'committee_admin' && me.data?.can_read_concerns ? '/committee/v1/concerns' : '/committee/v1/me', []);
  const audit = useApi<any[]>(me.data?.committee_role === 'committee_admin' ? '/committee/v1/audit' : '/committee/v1/me', []);
  const [note, setNote] = useState('');

  if (!me.data) return <p className="text-sm text-[#5C6677]">{me.error || 'Loading committee privacy controls…'}</p>;
  const others = people.filter((p) => p.id !== me.data!.user_id);

  const toggleOptIn = async (checked: boolean) => {
    try {
      await api('PUT', '/committee/v1/preferences', { public_appreciation_opt_in: checked });
      setNote(checked ? 'Public aggregate appreciation enabled.' : 'Public aggregate appreciation disabled.');
      void me.reload();
      void appr.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const sendAppreciation = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const fd = Object.fromEntries(new FormData(form));
      await api('POST', '/committee/v1/appreciation', { to_user_id: Number(fd.to_user_id), message: fd.message });
      form.reset();
      setNote('Private appreciation sent.');
      void appr.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const submitConcern = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const fd = Object.fromEntries(new FormData(form));
      await api('POST', '/committee/v1/concerns', {
        subject_user_id: fd.subject_user_id ? Number(fd.subject_user_id) : null,
        category: fd.category,
        details: fd.details,
      });
      form.reset();
      setNote('Concern report submitted confidentially.');
      if (me.data?.committee_role === 'committee_admin' && me.data?.can_read_concerns) void concerns.reload();
    } catch (err) {
      setNote((err as Error).message);
    }
  };

  const myAcc = Array.isArray(acc.data) ? acc.data : [];
  const concernList = Array.isArray(concerns.data) ? concerns.data : [];
  const auditList = Array.isArray(audit.data) ? audit.data : [];

  return (
    <div className="space-y-6 mt-4">
      <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-xl">Your Committee Access & Privacy</h2>
          <span className="rounded-full border border-[#0B162C]/15 px-3 py-1 text-xs font-semibold uppercase">
            {me.data.committee_role.replace('_', ' ')}
          </span>
        </div>
        <p className="text-sm text-[#334155]">
          Teams: {me.data.teams.length ? me.data.teams.map((t) => t.name).join(', ') : 'No team assigned'}
        </p>
        <label className="mx-check text-sm pt-2">
          <input
            type="checkbox"
            checked={me.data.public_appreciation_opt_in}
            onChange={(e) => void toggleOptIn(e.target.checked)}
          />
          Display my aggregate appreciation and earned badges on my public profile (messages stay strictly private).
        </label>
        {note && <p role="status" className="text-sm text-[#1D4ED8]">{note}</p>}
      </div>

      {/* Private Peer Appreciation V1 */}
      <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 space-y-4">
        <h3 className="font-bold text-lg">Private Peer Appreciation</h3>
        <p className="text-xs text-[#5C6677]">
          Recipients see full message and sender identity. Other members cannot read private appreciation messages.
        </p>
        {others.length > 0 && (
          <form className="mx-form" onSubmit={sendAppreciation}>
            <label>To
              <select className="mx-input" name="to_user_id" required>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role_title})</option>)}
              </select>
            </label>
            <label>Message<textarea className="mx-input" name="message" rows={2} required /></label>
            <button type="submit" className="mx-btn mx-go">Send private appreciation</button>
          </form>
        )}

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <div>
            <h4 className="font-semibold text-sm">Received ({appr.data.received.length})</h4>
            <ul className="mx-list mt-1">
              {!appr.data.received.length && <li className="text-xs">None yet.</li>}
              {appr.data.received.map((a) => (
                <li key={a.id}>
                  <span>{a.message}</span>
                  <small className="text-[#5C6677]">From {a.sender_name} · {a.created_at.slice(0, 10)}</small>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-sm">Sent ({appr.data.sent.length})</h4>
            <ul className="mx-list mt-1">
              {!appr.data.sent.length && <li className="text-xs">None yet.</li>}
              {appr.data.sent.map((a) => (
                <li key={a.id}>
                  <span>{a.message}</span>
                  <small className="text-[#5C6677]">To {a.recipient_name} · {a.created_at.slice(0, 10)}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Accountability V1 */}
      <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
        <h3 className="font-bold text-lg">Your Accountability Records</h3>
        <ul className="mx-list mt-2">
          {!myAcc.length && <li>No accountability records for your account.</li>}
          {myAcc.map((r) => (
            <li key={r.id}>
              <strong>{r.record_type} · {r.status}</strong>
              <span>{r.description}</span>
              {r.feedback && <small>Feedback: {r.feedback}</small>}
            </li>
          ))}
        </ul>
      </div>

      {/* Private Concern Reports */}
      <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5 space-y-4">
        <h3 className="font-bold text-lg">Submit a Confidential Concern Report</h3>
        <p className="text-xs text-[#5C6677]">
          Accessible only to designated Committee Admins with explicit concern-report authorization. Your identity is kept confidential by default.
        </p>
        <form className="mx-form" onSubmit={submitConcern}>
          <label>Category
            <select className="mx-input" name="category">
              <option value="conduct">Conduct</option>
              <option value="privacy">Privacy</option>
              <option value="process">Process / Fairness</option>
              <option value="general">General</option>
            </select>
          </label>
          {others.length > 0 && (
            <label>Member involved (optional)
              <select className="mx-input" name="subject_user_id">
                <option value="">Not specific to one member</option>
                {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          <label>Details<textarea className="mx-input" name="details" rows={3} required /></label>
          <button type="submit" className="mx-btn mx-go">Submit confidential report</button>
        </form>

        {me.data.committee_role === 'committee_admin' && me.data.can_read_concerns && (
          <div className="pt-4 border-t border-[#0B162C]/10">
            <h4 className="font-semibold">Authorized Concern Reports ({concernList.length})</h4>
            <p className="text-xs text-[#5C6677]">Every read is logged in the append-only sensitive access audit log. Reporter identity is omitted.</p>
            <ul className="mx-list mt-2">
              {!concernList.length && <li>No reports submitted.</li>}
              {concernList.map((c) => (
                <li key={c.id}>
                  <strong>#{c.id} · {c.category} · {c.status}</strong>
                  <span>{c.details}</span>
                  <small>{c.created_at?.slice(0, 16)}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Append-only Sensitive Access Audit Log */}
      {me.data.committee_role === 'committee_admin' && (
        <div className="rounded-2xl border border-[#0B162C]/12 bg-white/85 p-5">
          <h3 className="font-bold text-lg">Sensitive Access Audit Log (Append-only)</h3>
          <ul className="mx-list mt-2">
            {!auditList.length && <li>No sensitive access events recorded yet.</li>}
            {auditList.slice(0, 25).map((ev) => (
              <li key={ev.id}>
                <small>{ev.created_at?.slice(0, 19)} · actor #{ev.actor_id} ({ev.actor_role}) · {ev.auth_result.toUpperCase()}</small>
                <span><strong>{ev.action}</strong> on {ev.record_type} {ev.record_id}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
