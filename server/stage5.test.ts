import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openDb } from './db';
import { createApp } from './app';
import type { EmailMessage, EmailProvider } from './security';

function makeServer(emailProvider?: EmailProvider) {
  const file = `${mkdtempSync(`${tmpdir()}/iu5-`)}/t.db`;
  const db = openDb(file);
  const server = createApp(db, { uploadDir: `${file}-uploads`, emailProvider }).listen(0);
  const base = `http://localhost:${(server.address() as { port: number }).port}/api`;
  const call = async (method: string, path: string, cookie = '', body?: unknown) => {
    const r = await fetch(base + path, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    });
    return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' };
  };
  return { db, call, stop: () => { server.close(); db.close(); } };
}

test('committee profile, task history, peer reviews privacy, and policy toggles', async () => {
  const s = makeServer();
  const reg = async (n: string) => s.call('POST', '/auth/register', '', { email: `${n}@t.test`, password: 'long-enough-pw' });
  const a = await reg('admin');
  const m1 = await reg('m1');
  const m2 = await reg('m2');
  s.db.exec("UPDATE users SET role='admin' WHERE email='admin@t.test'");

  await s.call('POST', '/admin/members', a.cookie, { email: 'm1@t.test', name: 'M1', role_title: 'Lead', tenure: '2026', can_manage: true, privileges_note: 'Priority showcase' });
  await s.call('POST', '/admin/members', a.cookie, { email: 'm2@t.test', name: 'M2', role_title: 'Member', tenure: '2026', can_manage: false });

  assert.equal((await s.call('PUT', '/committee/profile', m2.cookie, { bio: 'Builder', skills: 'Research', availability: 'Weekdays' })).status, 200);
  assert.equal((await s.call('POST', '/committee/tasks', m1.cookie, { title: 'Deck', detail: 'Make deck', points: 10, assignee_id: m2.body.id, reviewer_id: m1.body.id })).status, 200);
  const t = (await s.call('GET', '/committee/me', m2.cookie)).body.tasks[0];
  await s.call('POST', `/committee/tasks/${t.id}/submit`, m2.cookie, { text: 'Done!' });
  await s.call('POST', `/committee/tasks/${t.id}/approve`, m1.cookie);
  const me2 = (await s.call('GET', '/committee/me', m2.cookie)).body;
  assert.equal(me2.points, 10);
  assert.ok(me2.history.length >= 3);
  assert.equal(me2.profile.bio, 'Builder');

  // Assign peer review: m1 reviews m2.
  assert.equal((await s.call('POST', '/committee/peer-reviews', m1.cookie, { reviewer_id: m1.body.id, subject_id: m2.body.id, period: 'Q1 2027' })).status, 200);
  const pr = (await s.call('GET', '/committee/me', m1.cookie)).body.assigned_reviews[0];
  // Subject cannot submit another person's review.
  assert.equal((await s.call('POST', `/committee/peer-reviews/${pr.id}/submit`, m2.cookie, { summary: 'Self' })).status, 403);
  assert.equal((await s.call('POST', `/committee/peer-reviews/${pr.id}/submit`, m1.cookie, { summary: 'Solid work' })).status, 200);
  // Default privacy: subject cannot read review yet.
  assert.equal((await s.call('GET', '/committee/me', m2.cookie)).body.received_reviews.length, 0);
  // Enable subject_reads_peer_review without reviewer identity.
  await s.call('PUT', '/admin/committee/policy', a.cookie, { subject_reads_peer_review: true, show_reviewer_identity: false });
  const shared = (await s.call('GET', '/committee/me', m2.cookie)).body.received_reviews;
  assert.equal(shared.length, 1);
  assert.equal(shared[0].reviewer_name, null);
  assert.equal((await s.call('GET', '/admin/members', a.cookie)).body.members.length, 2);
  s.stop();
});

test('streak arena versioned rules, historical immutability, and certificate verification', async () => {
  const s = makeServer();
  const a = await s.call('POST', '/auth/register', '', { email: 'a@t.test', password: 'long-enough-pw' });
  s.db.exec("UPDATE users SET role='admin' WHERE email='a@t.test'");

  let ov = (await s.call('GET', '/arena/overview')).body;
  assert.equal(ov.configured, false);
  assert.equal(ov.activeRule.version, 0);

  const p = (await s.call('POST', '/admin/arena/players', a.cookie, { display_name: 'Player One' })).body;
  const b = (await s.call('POST', '/admin/arena/blocks', a.cookie, { name: 'North Block' })).body;
  const ev = (await s.call('POST', '/admin/arena/events', a.cookie, { title: 'Opening Match', player_id: p.id, block_id: b.id, points: 25 })).body;
  assert.equal(ev.rules_version, 0);

  // Create and activate v1; historical event must keep v0.
  const v1 = (await s.call('POST', '/admin/arena/rules', a.cookie, { name: 'Season 1', configured: true, scoring: 'Custom' })).body;
  await s.call('POST', `/admin/arena/rules/${v1.version}/activate`, a.cookie);
  ov = (await s.call('GET', '/arena/overview')).body;
  assert.equal(ov.configured, true);
  assert.equal(ov.events[0].rules_version, 0);
  assert.equal(ov.blocks[0].holder_name, 'Player One');

  const cert = (await s.call('POST', '/admin/arena/certificates', a.cookie, { player_id: p.id, event_id: ev.id, title: 'Participation' })).body;
  const verified = await s.call('GET', `/arena/certificates/${cert.code}`);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.valid, true);
  assert.equal((await s.call('GET', '/arena/certificates/IU-UNKNOWN')).status, 404);
  s.stop();
});

test('speak booth consent gate, session isolation, and unconfigured AI adapter', async () => {
  const s = makeServer();
  const u1 = await s.call('POST', '/auth/register', '', { email: 'u1@t.test', password: 'long-enough-pw' });
  const u2 = await s.call('POST', '/auth/register', '', { email: 'u2@t.test', password: 'long-enough-pw' });

  const st = (await s.call('GET', '/speak/status')).body;
  assert.equal(st.rubricConfigured, true);
  assert.equal((await s.call('POST', '/speak/analyze', u1.cookie, { prompt: 'Test', transcript: 'Hi', consent: false })).status, 400);
  assert.equal((await s.call('POST', '/speak/analyze', u1.cookie, { prompt: 'Test', transcript: 'Too short', consent: true })).status, 400);
  assert.equal((await s.call('POST', '/speak/sessions', u1.cookie, { prompt: 'Test', duration_seconds: 12, consent: false })).status, 400);

  const saved = (await s.call('POST', '/speak/sessions', u1.cookie, { prompt: 'Test', duration_seconds: 12, transcript: 'Hello world', metrics: { wpm: 60 }, consent: true })).body;
  assert.equal((await s.call('GET', '/speak/sessions', u1.cookie)).body.length, 1);
  assert.equal((await s.call('GET', '/speak/sessions', u2.cookie)).body.length, 0);
  assert.equal((await s.call('DELETE', `/speak/sessions/${saved.id}`, u2.cookie)).status, 404);
  assert.equal((await s.call('DELETE', `/speak/sessions/${saved.id}`, u1.cookie)).status, 200);
  s.stop();
});

test('startup launch profile, details, milestones, checkins, replies and notifications', async () => {
  const s = makeServer();
  const admin = await s.call('POST', '/auth/register', '', { email: 'adm@t.test', password: 'long-enough-pw' });
  const founder = await s.call('POST', '/auth/register', '', { email: 'f@t.test', password: 'long-enough-pw' });
  const helper = await s.call('POST', '/auth/register', '', { email: 'h@t.test', password: 'long-enough-pw' });
  s.db.exec("UPDATE users SET role='admin' WHERE email='adm@t.test'");

  await s.call('PUT', '/startup/profile', founder.cookie, { display_name: 'Founder A', skills: 'Product', interests: 'EdTech' });
  await s.call('POST', '/sections/startup', founder.cookie, { title: 'CampusMap', summary: 'Help freshers navigate', detail: 'Frontend' });
  const entry = (await s.call('GET', '/admin/sections/startup', admin.cookie)).body.entries[0];
  await s.call('PUT', `/sections/startup/${entry.id}`, admin.cookie, { title: entry.title, summary: entry.summary, detail: entry.detail, status: 'published' });

  await s.call('PUT', `/startup/${entry.id}/details`, founder.cookie, { stage: 'mvp', mvp_url: 'https://example.test/mvp', skills_needed: 'React, Design' });
  await s.call('POST', `/startup/${entry.id}/milestones`, founder.cookie, { title: 'Beta launch', status: 'in_progress' });
  await s.call('POST', `/startup/${entry.id}/checkins`, founder.cookie, { wins: 'Shipped onboarding' });

  const disc = (await s.call('GET', '/startup/discovery')).body;
  assert.equal(disc.length, 1);
  assert.equal(disc[0].stage, 'mvp');
  assert.equal(disc[0].founder_name, 'Founder A');
  assert.equal(disc[0].checkin_count, 1);

  await s.call('POST', '/sections/startup/requests', helper.cookie, { entry_id: entry.id, message: 'Can help with UI' });
  const reqId = (await s.call('GET', '/startup/requests/history', founder.cookie)).body.incoming[0].id;
  await s.call('POST', `/startup/requests/${reqId}/respond`, founder.cookie, { status: 'accepted', reply: 'Welcome aboard!' });

  const out = (await s.call('GET', '/startup/requests/history', helper.cookie)).body.outgoing;
  assert.equal(out[0].status, 'accepted');
  assert.equal(out[0].reply, 'Welcome aboard!');
  const notifs = (await s.call('GET', '/startup/notifications', helper.cookie)).body;
  assert.equal(notifs.length, 1);
  s.stop();
});

test('account security: email verification, reset password, change password and session invalidation', async () => {
  // Unconfigured provider reports 503 honestly.
  const unconf = makeServer({ configured: false, async send() { return { delivered: false }; } });
  const u0 = await unconf.call('POST', '/auth/register', '', { email: 'x@t.test', password: 'long-enough-pw' });
  assert.equal((await unconf.call('POST', '/auth/request-verification', u0.cookie)).status, 503);
  assert.equal((await unconf.call('POST', '/auth/forgot-password', '', { email: 'x@t.test' })).status, 503);
  unconf.stop();

  const sent: EmailMessage[] = [];
  const s = makeServer({ configured: true, async send(m) { sent.push(m); return { delivered: true }; } });
  const u1 = await s.call('POST', '/auth/register', '', { email: 'sec@t.test', password: 'long-enough-pw' });
  const second = await s.call('POST', '/auth/login', '', { email: 'sec@t.test', password: 'long-enough-pw' });

  // Email verification.
  await s.call('POST', '/auth/request-verification', u1.cookie);
  const vToken = sent.at(-1)?.token!;
  assert.equal((await s.call('POST', '/auth/verify-email', '', { token: vToken })).status, 200);
  // One-time token cannot be reused.
  assert.equal((await s.call('POST', '/auth/verify-email', '', { token: vToken })).status, 400);
  assert.equal((await s.call('GET', '/auth/me', u1.cookie)).body.email_verified, true);

  // Change password keeps current session, invalidates second session.
  assert.equal((await s.call('POST', '/auth/change-password', u1.cookie, { currentPassword: 'long-enough-pw', newPassword: 'even-longer-new-pw' })).status, 200);
  assert.equal((await s.call('GET', '/auth/me', u1.cookie)).status, 200);
  assert.equal((await s.call('GET', '/auth/me', second.cookie)).status, 401);

  // Forgot/reset password invalidates all sessions.
  const fp = await s.call('POST', '/auth/forgot-password', '', { email: 'sec@t.test' });
  assert.equal(fp.status, 200);
  assert.equal(fp.body.token, undefined); // Never leak token in API response.
  const rToken = sent.at(-1)?.token!;
  assert.equal((await s.call('POST', '/auth/reset-password', '', { token: rToken, password: 'brand-new-password-1' })).status, 200);
  assert.equal((await s.call('GET', '/auth/me', u1.cookie)).status, 401);
  assert.equal((await s.call('POST', '/auth/login', '', { email: 'sec@t.test', password: 'brand-new-password-1' })).status, 200);
  s.stop();
});
