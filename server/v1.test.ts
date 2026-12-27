import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openDb } from './db';
import { createApp } from './app';
import { computeStreaks, computeBlockHolders, toLocalDate, SEASON_DURATION_MS } from './arenaV1';

function makeServer() {
  const file = `${mkdtempSync(`${tmpdir()}/iu-v1-`)}/t.db`;
  const db = openDb(file);
  const server = createApp(db, { uploadDir: `${file}-uploads` }).listen(0);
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

test('streak arena v1: pure streak, timezone, and tie-breaking logic', () => {
  assert.equal(toLocalDate('2026-12-26T20:00:00.000Z', 'Asia/Kolkata'), '2026-12-27');
  assert.deepEqual(computeStreaks(['2026-12-24', '2026-12-25', '2026-12-25', '2026-12-26'], '2026-12-27'), {
    current: 3, longest: 3, activeDays: 3,
  });
  assert.deepEqual(computeStreaks(['2026-12-20', '2026-12-21', '2026-12-22'], '2026-12-27'), {
    current: 0, longest: 3, activeDays: 3,
  });

  // Shared Block Champion when points, active_days, and wins_1v1 are all equal.
  const holders = computeBlockHolders([
    { user_id: 1, block_id: 10, points: 50, active_days: 5, wins_1v1: 1 },
    { user_id: 2, block_id: 10, points: 50, active_days: 5, wins_1v1: 1 },
    { user_id: 3, block_id: 10, points: 50, active_days: 4, wins_1v1: 2 },
  ]);
  assert.equal(holders.get(10)?.shared, true);
  assert.equal(holders.get(10)?.winners.length, 2);
});

test('streak arena v1: seasons, scoring limits, block locking, corrections, timezone cooldown, and certificates', async () => {
  const s = makeServer();
  const reg = (n: string) => s.call('POST', '/auth/register', '', { email: `${n}@t.test`, password: 'long-enough-pw' });
  const admin = await reg('admin');
  const p1 = await reg('p1');
  const p2 = await reg('p2');
  s.db.exec("UPDATE users SET role='admin' WHERE email='admin@t.test'");

  // 28-day season
  const startIso = '2026-12-01T00:00:00.000Z';
  const season = await s.call('POST', '/admin/arena/v1/seasons', admin.cookie, { name: 'Winter 2026', starts_at: startIso });
  assert.equal(season.status, 201);
  assert.equal(Date.parse(season.body.ends_at) - Date.parse(season.body.starts_at), SEASON_DURATION_MS);
  await s.call('PATCH', `/admin/arena/v1/seasons/${season.body.id}/status`, admin.cookie, { status: 'active' });

  const b1 = (await s.call('POST', '/admin/arena/blocks', admin.cookie, { name: 'Alpha' })).body;
  const b2 = (await s.call('POST', '/admin/arena/blocks', admin.cookie, { name: 'Beta' })).body;

  // Player selects b1, can change to b2 before first point
  assert.equal((await s.call('PUT', `/arena/v1/seasons/${season.body.id}/block`, p1.cookie, { block_id: b1.id })).status, 200);
  assert.equal((await s.call('PUT', `/arena/v1/seasons/${season.body.id}/block`, p1.cookie, { block_id: b2.id })).status, 200);
  await s.call('PUT', `/arena/v1/seasons/${season.body.id}/block`, p2.cookie, { block_id: b2.id });

  // Timezone change + 30-day cooldown
  assert.equal((await s.call('PUT', '/arena/v1/me/timezone', p1.cookie, { timezone: 'Asia/Kolkata' })).status, 200);
  assert.equal((await s.call('PUT', '/arena/v1/me/timezone', p1.cookie, { timezone: 'UTC' })).status, 429);

  // Award approved_task (+10, max 3/week)
  const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`;
  const tx1 = await s.call('POST', '/admin/arena/v1/scores', admin.cookie, {
    season_id: season.body.id, user_id: p1.body.id, activity_type: 'approved_task', source_ref: 'task-1', reason: 'Task 1', occurred_at: day(7),
  });
  assert.equal(tx1.status, 201);
  assert.equal(tx1.body.points, 10);
  // Duplicate source_ref rejected
  assert.equal((await s.call('POST', '/admin/arena/v1/scores', admin.cookie, {
    season_id: season.body.id, user_id: p1.body.id, activity_type: 'approved_task', source_ref: 'task-1', reason: 'Dup', occurred_at: day(7),
  })).status, 409);
  // Block is now locked after first point!
  assert.equal((await s.call('PUT', `/arena/v1/seasons/${season.body.id}/block`, p1.cookie, { block_id: b1.id })).status, 409);

  await s.call('POST', '/admin/arena/v1/scores', admin.cookie, { season_id: season.body.id, user_id: p1.body.id, activity_type: 'approved_task', source_ref: 'task-2', reason: 'Task 2', occurred_at: day(8) });
  await s.call('POST', '/admin/arena/v1/scores', admin.cookie, { season_id: season.body.id, user_id: p1.body.id, activity_type: 'approved_task', source_ref: 'task-3', reason: 'Task 3', occurred_at: day(9) });
  // 4th approved_task in same week rejected (429)
  assert.equal((await s.call('POST', '/admin/arena/v1/scores', admin.cookie, {
    season_id: season.body.id, user_id: p1.body.id, activity_type: 'approved_task', source_ref: 'task-4', reason: 'Over limit', occurred_at: day(10),
  })).status, 429);

  // Add verified events across 2 more days -> total 5 active days, 40 points (qualifies for Arena Participant!)
  await s.call('POST', '/admin/arena/v1/scores', admin.cookie, { season_id: season.body.id, user_id: p1.body.id, activity_type: 'verified_event', source_ref: 'ev-1', reason: 'Event 1', occurred_at: day(10) });
  await s.call('POST', '/admin/arena/v1/scores', admin.cookie, { season_id: season.body.id, user_id: p1.body.id, activity_type: 'verified_event', source_ref: 'ev-2', reason: 'Event 2', occurred_at: day(11) });

  // Score correction preserves original tx
  assert.equal((await s.call('POST', `/admin/arena/v1/scores/${tx1.body.id}/correct`, admin.cookie, { corrected_points: 10, reason: 'Verified correction' })).status, 201);
  // Outage credit
  assert.equal((await s.call('POST', '/admin/arena/v1/outage-credit', admin.cookie, { season_id: season.body.id, user_id: p1.body.id, local_date: '2026-12-12', reason: 'Outage' })).status, 201);

  // 100-pt rubric enforcement & 1v1 challenge workflow
  assert.equal((await s.call('POST', '/admin/arena/v1/rubrics', admin.cookie, { name: 'Bad', criteria: [{ name: 'A', max_points: 60 }], publish: true })).status, 400);
  const rubric = (await s.call('POST', '/admin/arena/v1/rubrics', admin.cookie, {
    name: 'Pitch Rubric',
    criteria: [{ name: 'Clarity', max_points: 50 }, { name: 'Impact', max_points: 50 }],
    publish: true,
  })).body;

  const ch = await s.call('POST', '/arena/v1/challenges', p1.cookie, { season_id: season.body.id, opponent_id: p2.body.id, rubric_id: rubric.id, prompt: 'Pitch in 3 lines' });
  assert.equal(ch.status, 201);
  // Second concurrent challenge rejected
  assert.equal((await s.call('POST', '/arena/v1/challenges', p1.cookie, { season_id: season.body.id, opponent_id: p2.body.id, rubric_id: rubric.id, prompt: 'Dup' })).status, 409);
  assert.equal((await s.call('POST', `/arena/v1/challenges/${ch.body.id}/respond`, p2.cookie, { action: 'accept' })).status, 200);
  assert.equal((await s.call('POST', `/arena/v1/challenges/${ch.body.id}/submit`, p1.cookie, { submission: 'Pitch A' })).status, 200);
  assert.equal((await s.call('POST', `/arena/v1/challenges/${ch.body.id}/submit`, p2.cookie, { submission: 'Pitch B' })).status, 200);

  // Player cannot judge own challenge; admin judges -> p1 wins (+10), p2 loses (+2)
  assert.equal((await s.call('POST', `/admin/arena/v1/challenges/${ch.body.id}/judge`, p1.cookie, { challenger_score: 90, opponent_score: 10, reason: 'self' })).status, 403);
  const judged = await s.call('POST', `/admin/arena/v1/challenges/${ch.body.id}/judge`, admin.cookie, { challenger_score: 85, opponent_score: 70, reason: 'Stronger clarity' });
  assert.equal(judged.status, 200);
  assert.equal(judged.body.winner_id, p1.body.id);

  // Finalize season -> issues Block Champion + Arena Participant certificates!
  const fin = await s.call('POST', `/admin/arena/v1/seasons/${season.body.id}/finalize`, admin.cookie);
  assert.equal(fin.status, 200);
  assert.ok(fin.body.certsIssued >= 2);

  // Completed season rejects further corrections
  assert.equal((await s.call('POST', `/admin/arena/v1/scores/${tx1.body.id}/correct`, admin.cookie, { corrected_points: 50, reason: 'Too late' })).status, 409);

  // Public certificate verification works with no email leaked
  const certs = (await s.call('GET', '/arena/v1/me', p1.cookie)).body.certificates;
  assert.ok(certs.length >= 2);
  const ver = await s.call('GET', `/arena/v1/certificates/${certs[0].code}`);
  assert.equal(ver.status, 200);
  assert.equal(ver.body.valid, true);
  assert.equal(ver.body.email, undefined);
  s.stop();
});

test('committee v1: privacy, roles, team lead scope, internal notes, concern reports, and sensitive audit', async () => {
  const s = makeServer();
  const reg = (n: string) => s.call('POST', '/auth/register', '', { email: `${n}@t.test`, password: 'long-enough-pw' });
  const platAdmin = await reg('plat');
  const cAdmin = await reg('cadmin');
  const lead = await reg('lead');
  const m1 = await reg('m1');
  const m2 = await reg('m2');
  s.db.exec("UPDATE users SET role='admin' WHERE email='plat@t.test'");

  for (const [u, name, roleTitle] of [
    [cAdmin, 'Committee Admin', 'Chair'],
    [lead, 'Team Lead', 'Lead'],
    [m1, 'Member One', 'Member'],
    [m2, 'Member Two', 'Member'],
  ] as const) {
    await s.call('POST', '/admin/members', platAdmin.cookie, { email: `${u.body.email}`, name, role_title: roleTitle, tenure: '2026' });
  }
  await s.call('PUT', `/admin/committee/v1/roles/${cAdmin.body.id}`, platAdmin.cookie, { committee_role: 'committee_admin', can_read_concerns: true });
  await s.call('PUT', `/admin/committee/v1/roles/${lead.body.id}`, platAdmin.cookie, { committee_role: 'team_lead' });

  const team = (await s.call('POST', '/admin/committee/v1/teams', platAdmin.cookie, { name: 'Ops', lead_user_id: lead.body.id })).body;
  await s.call('POST', `/admin/committee/v1/teams/${team.id}/members`, platAdmin.cookie, { user_id: m1.body.id });

  // Public directory: no appreciation count until opt-in
  await s.call('POST', '/committee/v1/appreciation', m2.cookie, { to_user_id: m1.body.id, message: 'Great help!' });
  let dir = (await s.call('GET', '/committee/v1/directory')).body;
  const m1Pub = dir.find((x: any) => x.name === 'Member One');
  assert.equal(m1Pub.appreciation_count, undefined);
  assert.equal(m1Pub.email, undefined);

  // Opt in -> aggregate count appears publicly, NEVER message contents
  await s.call('PUT', '/committee/v1/preferences', m1.cookie, { public_appreciation_opt_in: true });
  dir = (await s.call('GET', '/committee/v1/directory')).body;
  assert.equal(dir.find((x: any) => x.name === 'Member One').appreciation_count, 1);

  // Recipient sees sender + message; other member and Platform Admin denied!
  assert.equal((await s.call('GET', '/committee/v1/appreciation/me', m1.cookie)).body.received[0].sender_name, 'Member Two');
  assert.equal((await s.call('GET', `/committee/v1/appreciation/user/${m1.body.id}`, m2.cookie)).status, 403);
  assert.equal((await s.call('GET', `/committee/v1/appreciation/user/${m1.body.id}`, platAdmin.cookie)).status, 403);

  // Accountability: self allowed, direct lead allowed, unrelated member & Platform Admin denied!
  assert.equal((await s.call('POST', '/committee/v1/accountability', lead.cookie, { user_id: m1.body.id, description: 'Missed sync' })).status, 201);
  assert.equal((await s.call('POST', '/committee/v1/accountability', lead.cookie, { user_id: m2.body.id, description: 'Out of scope' })).status, 403);
  assert.equal((await s.call('GET', `/committee/v1/accountability/user/${m1.body.id}`, m1.cookie)).status, 200);
  assert.equal((await s.call('GET', `/committee/v1/accountability/user/${m1.body.id}`, lead.cookie)).status, 200);
  assert.equal((await s.call('GET', `/committee/v1/accountability/user/${m1.body.id}`, m2.cookie)).status, 403);
  assert.equal((await s.call('GET', `/committee/v1/accountability/user/${m1.body.id}`, platAdmin.cookie)).status, 403);

  // Task reviews: internal_notes NEVER returned to ordinary submitter
  await s.call('POST', '/committee/tasks', cAdmin.cookie, { title: 'Report', detail: 'Write report', points: 5, assignee_id: m1.body.id, reviewer_id: lead.body.id });
  const task = (await s.call('GET', '/committee/me', m1.cookie)).body.tasks[0];
  const rev = (await s.call('POST', '/committee/v1/task-reviews', lead.cookie, { task_id: task.id, feedback: 'Nice work', internal_notes: 'Confidential note', score: 90 })).body;
  const subView = (await s.call('GET', `/committee/v1/task-reviews/${rev.id}`, m1.cookie)).body;
  assert.equal(subView.feedback, 'Nice work');
  assert.equal(subView.internal_notes, undefined);
  assert.equal((await s.call('GET', `/committee/v1/task-reviews/${rev.id}`, lead.cookie)).body.internal_notes, 'Confidential note');

  // Private concern reports: ONLY explicitly authorized Committee Admin can read; reporter hidden!
  await s.call('POST', '/committee/v1/concerns', m1.cookie, { subject_user_id: m2.body.id, category: 'conduct', details: 'Private report' });
  assert.equal((await s.call('GET', '/committee/v1/concerns', platAdmin.cookie)).status, 403);
  assert.equal((await s.call('GET', '/committee/v1/concerns', lead.cookie)).status, 403);
  const concerns = (await s.call('GET', '/committee/v1/concerns', cAdmin.cookie)).body;
  assert.equal(concerns.length, 1);
  assert.equal(concerns[0].reporter_id, undefined);

  // Sensitive access audit log recorded denials and reads
  const audit = (await s.call('GET', '/committee/v1/audit', cAdmin.cookie)).body;
  assert.ok(audit.some((a: any) => a.auth_result === 'denied'));
  assert.ok(audit.some((a: any) => a.record_type === 'concern_report' && a.auth_result === 'allowed'));
  s.stop();
});
