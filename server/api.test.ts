import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openDb } from './db';
import { createApp } from './app';

const file = `${mkdtempSync(`${tmpdir()}/iu-`)}/t.db`;
async function start() {
  const db = openDb(file);
  const server = createApp(db, { uploadDir: `${file}-uploads` }).listen(0);
  const base = `http://localhost:${(server.address() as { port: number }).port}/api`;
  const call = async (method: string, path: string, cookie = '', body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
    return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '', raw: r.headers.get('set-cookie') ?? '' };
  };
  return { db, call, stop: () => { server.close(); db.close(); } };
}
const cred = (n: string) => ({ email: `${n}@example.test`, password: 'long-enough-pw' });

test('auth, isolation, decisions, roles and restart', async () => {
  let s = await start();
  s.db.exec("UPDATE opportunities SET status='published' WHERE source='seed'");
  const a = await s.call('POST', '/auth/register', '', { ...cred('a'), role: 'admin' });
  assert.equal(a.body.role, 'user');
  assert.match(a.raw, /HttpOnly.*SameSite=Lax/);
  assert.match((s.db.prepare('SELECT password_hash h FROM users').get() as { h: string }).h, /^\$2[aby]\$12\$/);
  assert.equal((await s.call('GET', '/me/state')).status, 401);
  assert.equal((await s.call('GET', '/admin/submissions', a.cookie)).status, 403);
  assert.equal((await s.call('POST', '/partner/submissions', a.cookie)).status, 403);
  assert.equal((await s.call('POST', '/auth/login', '', { ...cred('a'), password: 'wrong-password' })).status, 401);

  const opp = 'opp-speaker-booth';
  await s.call('PUT', `/me/saved/${opp}`, a.cookie); await s.call('PUT', `/me/saved/${opp}`, a.cookie);
  await s.call('POST', '/me/decisions', a.cookie, { id: opp, decision: 'pass' });
  let st = (await s.call('POST', '/me/decisions', a.cookie, { id: opp, decision: 'match' })).body;
  assert.deepEqual([st.saved, st.history], [[opp], [{ id: opp, decision: 'pass' }]]);
  st = (await s.call('PUT', '/me/profile', a.cookie, { audience: 'Students', mode: '', interests: ['Live Projects'] })).body;
  assert.deepEqual(st.profile.interests, ['Live Projects']);

  const b = await s.call('POST', '/auth/register', '', cred('b'));
  assert.deepEqual((await s.call('GET', '/me/state', b.cookie)).body.history, []);
  const imported = await s.call('POST', '/me/import', b.cookie, { saved: [opp, opp, 'nope'], history: [] });
  assert.deepEqual(imported.body.saved, [opp]);

  s.stop(); s = await start();
  assert.equal((await s.call('GET', '/me/state', a.cookie)).body.history.length, 1);
  assert.equal((await s.call('DELETE', '/me/decisions/last', a.cookie)).body.history.length, 0);

  s.db.exec("UPDATE users SET role='partner' WHERE email='b@example.test'; UPDATE users SET role='admin' WHERE email='a@example.test'");
  const before = (await s.call('GET', '/opportunities')).body.length;
  const sub = await s.call('POST', '/partner/submissions', b.cookie, { title: 'Test', description: 'Test only', category: 'Live Projects', url: 'https://example.test', organization: 'Test Org', eligibility: 'Anyone', location: 'Online', mode: 'Online' });
  const review = await s.call('POST', `/admin/submissions/${sub.body.id}/review`, a.cookie, { decision: 'approved' });
  assert.equal((await s.call('GET', '/opportunities')).body.length, before);
  await s.call('PATCH', `/admin/opportunities/${review.body.oppId}`, a.cookie, { action: 'publish' });
  assert.equal((await s.call('GET', '/opportunities')).body.length, before + 1);

  const oppId = review.body.oppId;
  await s.call('PUT', `/me/saved/${oppId}`, a.cookie);
  await s.call('PATCH', `/admin/opportunities/${oppId}`, a.cookie, { action: 'unpublish' });
  assert.equal((await s.call('GET', '/opportunities')).body.length, before);
  assert.ok((await s.call('GET', '/me/state', a.cookie)).body.records.some((r: { id: string }) => r.id === oppId));
  assert.equal((await s.call('PATCH', `/admin/opportunities/${oppId}`, b.cookie, { action: 'publish' })).status, 403);
  await s.call('PATCH', `/admin/opportunities/${oppId}`, a.cookie, { action: 'publish' });
  s.db.prepare("UPDATE opportunities SET deadline='2000-01-01' WHERE id=?").run(oppId);
  assert.equal((await s.call('GET', '/opportunities')).body.length, before);
  const edit = { title: 'Edited', description: 'd', category: 'c', eligibility: 'e', locationLabel: 'l', mode: 'Online', actionUrl: 'https://example.test' };
  assert.equal((await s.call('PUT', `/admin/opportunities/${oppId}`, b.cookie, edit)).status, 403);
  assert.equal((await s.call('PUT', `/admin/opportunities/${oppId}`, a.cookie, { ...edit, actionUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await s.call('PUT', `/admin/opportunities/${oppId}`, a.cookie, edit)).status, 200);
  const draft = await s.call('POST', '/partner/submissions', b.cookie, { title: 'Draft', draft: true });
  assert.equal(draft.body.status, 'draft');
  assert.equal((await s.call('POST', `/admin/submissions/${draft.body.id}/review`, a.cookie, { decision: 'approved' })).status, 404);
  const full = { title: 'Draft', description: 'd', category: 'c', url: 'https://example.test', organization: 'o', eligibility: 'e', location: 'l', mode: 'Online' };
  assert.equal((await s.call('PUT', `/partner/submissions/${draft.body.id}`, a.cookie, full)).status, 403);
  await s.call('PUT', `/partner/submissions/${draft.body.id}`, b.cookie, full);
  await s.call('POST', `/admin/submissions/${draft.body.id}/review`, a.cookie, { decision: 'changes', reason: 'More detail' });
  assert.equal((await s.call('PUT', `/partner/submissions/${draft.body.id}`, b.cookie, full)).body.status, 'pending');
  assert.equal((await s.call('POST', '/partner/submissions', b.cookie, { ...full, image: '/api/images/../x.png' })).status, 400);
  const note = { title: 'N', body: 'B', category: 'Events', status: 'unpublished' };
  assert.equal((await s.call('POST', '/admin/announcements', b.cookie, note)).status, 403);
  const made = await s.call('POST', '/admin/announcements', a.cookie, note);
  assert.equal((await s.call('GET', '/announcements')).body.length, 0);
  assert.equal((await s.call('PUT', `/admin/announcements/${made.body.id}`, a.cookie, { ...note, url: 'javascript:alert(1)' })).status, 400);
  await s.call('PUT', `/admin/announcements/${made.body.id}`, a.cookie, { ...note, status: 'published', expires_at: '2000-01-01' });
  assert.equal((await s.call('GET', '/announcements')).body[0].expired, 1);
  const ev = { title: 'E', description: '', category: 'Meetup', starts_at: '2000-01-01', status: 'unpublished' };
  assert.equal((await s.call('POST', '/admin/events', b.cookie, ev)).status, 403);
  const e = await s.call('POST', '/admin/events', a.cookie, ev);
  assert.equal((await s.call('GET', '/events')).body.length, 0);
  assert.equal((await s.call('PUT', `/admin/events/${e.body.id}`, a.cookie, { ...ev, image: '/api/images/nope.png' })).status, 400);
  await s.call('PUT', `/admin/events/${e.body.id}`, a.cookie, { ...ev, status: 'published' });
  assert.equal((await s.call('GET', '/events')).body[0].past, 1);
  const group = { title: 'G', summary: 'S', private: 'secret', status: 'published' };
  assert.equal((await s.call('POST', '/sections/mind', b.cookie, group)).status, 403);
  await s.call('POST', '/sections/mind', a.cookie, group);
  const open = (await s.call('GET', '/sections/mind')).body;
  assert.equal(open[0].private, undefined);
  await s.call('POST', '/sections/mind/requests', b.cookie, { entry_id: open[0].id, message: 'hi' });
  assert.equal((await s.call('GET', '/sections/mind/mine', b.cookie)).body[0].private, '');
  const q = (await s.call('GET', '/admin/sections/mind', a.cookie)).body.requests[0];
  await s.call('PATCH', `/admin/requests/${q.id}`, a.cookie, { status: 'accepted' });
  assert.equal((await s.call('GET', '/sections/mind/mine', b.cookie)).body[0].private, 'secret');
  assert.equal((await s.call('POST', '/sections/startup', b.cookie, { title: 'T', summary: 'S', status: 'published' })).body.status, 'pending');
  assert.equal((await s.call('GET', '/committee/me', a.cookie)).status, 403);
  const c = await s.call('POST', '/auth/register', '', cred('c'));
  for (const [n, m] of [['b', true], ['c', false], ['a', false]] as const)
    await s.call('POST', '/admin/members', a.cookie, { email: cred(n).email, name: n, role_title: 'r', can_manage: m });
  const cid = c.body.id, bid = b.body.id;
  await s.call('POST', '/committee/tasks', b.cookie, { title: 't', detail: 'd', points: 5, reviewer_id: bid });
  const task = (await s.call('GET', '/committee/me', c.cookie)).body.tasks[0];
  await s.call('POST', `/committee/tasks/${task.id}/claim`, c.cookie);
  assert.equal((await s.call('POST', `/committee/tasks/${task.id}/approve`, c.cookie)).status, 403);
  await s.call('POST', `/committee/tasks/${task.id}/submit`, c.cookie, { text: 'done' });
  await s.call('POST', `/committee/tasks/${task.id}/approve`, b.cookie);
  await s.call('POST', '/committee/records', b.cookie, { to: cid, text: 'private' });
  await s.call('POST', '/committee/appreciation', b.cookie, { to: cid, text: 'thanks' });
  const mine = (await s.call('GET', '/committee/me', c.cookie)).body;
  assert.deepEqual([mine.points, mine.records.length, mine.appreciation[0].author], [5, 1, null]);
  assert.equal((await s.call('GET', '/committee/me', a.cookie)).body.records.length, 0);
  assert.equal((await s.call('PATCH', '/founder/requests/1', c.cookie, { status: 'accepted' })).status, 404);
  const { backupBeforeMigrate } = await import('./backup');
  s.stop(); s = await start();
  backupBeforeMigrate(s.db, file, 12);
  assert.ok((await import('node:fs')).existsSync(`${file}.v12.bak`));
  await s.call('POST', '/auth/logout', a.cookie);
  assert.equal((await s.call('GET', '/auth/me', a.cookie)).status, 401);
  s.stop();
});
