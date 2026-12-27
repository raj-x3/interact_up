import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { guestAdapter, importGuestData, refresh, useUserData } from '../services/userData';
import './matches.css';

export function AccountPage() {
  const [, , { user, loading, error }] = useUserData();
  const [params, setParams] = useSearchParams();
  const verifyToken = params.get('verify');
  const resetToken = params.get('reset');

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState(0);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    guestAdapter().load().then((s) => setLocal(s.saved.length + s.history.length + (s.profile ? 1 : 0))).catch(() => {});
    api<{ emailConfigured: boolean }>('GET', '/auth/config').then((c) => setEmailConfigured(c.emailConfigured)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!verifyToken) return;
    api('POST', '/auth/verify-email', { token: verifyToken })
      .then(async () => {
        setNote('Your email address has been verified.');
        params.delete('verify');
        setParams(params, { replace: true });
        await refresh();
      })
      .catch((err: Error) => setNote(err.message));
  }, [verifyToken]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setNote('');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (mode === 'forgot') {
        const res = await api<{ message?: string }>('POST', '/auth/forgot-password', body);
        setNote(res.message ?? 'If an account exists, a reset link has been sent.');
      } else {
        await api('POST', `/auth/${mode}`, body);
        await refresh();
      }
    } catch (err) { setNote((err as Error).message); }
    setBusy(false);
  };

  const submitReset = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setNote('');
    try {
      const password = String(new FormData(e.currentTarget).get('password') ?? '');
      await api('POST', '/auth/reset-password', { token: resetToken, password });
      setNote('Password updated. All previous sessions were signed out. Please log in.');
      params.delete('reset');
      setParams(params, { replace: true });
      setMode('login');
      await refresh();
    } catch (err) { setNote((err as Error).message); }
    setBusy(false);
  };

  const changePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setNote('');
    const form = e.currentTarget;
    try {
      await api('POST', '/auth/change-password', Object.fromEntries(new FormData(form)));
      form.reset();
      setNote('Password updated. Other active sessions were signed out.');
    } catch (err) { setNote((err as Error).message); }
    setBusy(false);
  };

  const requestVerification = async () => {
    setNote('');
    try {
      const res = await api<{ sent?: boolean; alreadyVerified?: boolean }>('POST', '/auth/request-verification');
      setNote(res.alreadyVerified ? 'Your email is already verified.' : res.sent ? 'Verification email sent.' : 'Verification email could not be delivered.');
    } catch (err) { setNote((err as Error).message); }
  };

  return (
    <div className="mx">
      <h1 className="font-display">Account</h1>
      <p role="alert" className="mx-note">{note || error}</p>

      {resetToken ? (
        <form className="mx-form" onSubmit={submitReset}>
          <h2 className="font-bold text-xl">Reset password</h2>
          <label>New password (10+ characters)
            <input className="mx-input" name="password" type="password" minLength={10} maxLength={72} autoComplete="new-password" required />
          </label>
          <button type="submit" className="mx-btn mx-go" disabled={busy}>Set new password</button>
        </form>
      ) : loading ? <p>Loading…</p> : user ? (
        <div className="mx-form">
          <p>
            Signed in as <strong>{user.email}</strong> ({user.role}) ·{' '}
            <span>{user.email_verified ? 'Email verified' : 'Email unverified'}</span>
          </p>
          {!user.email_verified && (
            <button type="button" className="mx-btn" onClick={() => void requestVerification()}>
              Send verification email
            </button>
          )}
          {user.role !== 'user' && <a className="mx-btn" href={user.role === 'admin' ? '/admin' : '/partner'}>Open {user.role} dashboard</a>}
          {local > 0 && (
            <button type="button" className="mx-btn" onClick={async () => { if (!window.confirm(`Move these choices into ${user.email}? They will be removed from this browser.`)) return; await importGuestData(); setLocal((await guestAdapter().load()).history.length); setNote('Import finished. Existing account choices were kept.'); }}>
              Import {local} items saved in this browser
            </button>
          )}

          <details className="mt-2 rounded-xl border border-[#0B162C]/12 p-4">
            <summary className="cursor-pointer font-semibold">Change password</summary>
            <form className="mx-form" onSubmit={changePassword}>
              <label>Current password
                <input className="mx-input" name="currentPassword" type="password" autoComplete="current-password" required />
              </label>
              <label>New password (10+ characters)
                <input className="mx-input" name="newPassword" type="password" minLength={10} maxLength={72} autoComplete="new-password" required />
              </label>
              <button type="submit" className="mx-btn mx-go" disabled={busy}>Update password</button>
            </form>
          </details>

          <button type="button" className="mx-btn mx-go" onClick={async () => { await api('POST', '/auth/logout').catch(() => {}); await refresh(); }}>Log out</button>
        </div>
      ) : (
        <form className="mx-form" onSubmit={submit}>
          <label>Email<input className="mx-input" name="email" type="email" autoComplete="email" required /></label>
          {mode !== 'forgot' && (
            <label>Password (10+ characters)
              <input className="mx-input" name="password" type="password" minLength={10} maxLength={72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
            </label>
          )}
          {mode === 'forgot' && emailConfigured === false && (
            <p className="text-xs text-[#5C6677]">
              Note: Email delivery is not configured on this server (RESEND_API_KEY / EMAIL_FROM). Password reset emails cannot be sent until configured.
            </p>
          )}
          <button type="submit" className="mx-btn mx-go" disabled={busy}>
            {mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Send reset link'}
          </button>
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className="mx-undo m-0" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
              {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
            </button>
            {mode === 'login' && (
              <button type="button" className="mx-undo m-0" onClick={() => setMode('forgot')}>
                Forgot password?
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
