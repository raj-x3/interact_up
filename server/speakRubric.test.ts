import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { openDb } from './db';
import { createApp } from './app';
import { SPEAK_RUBRIC, validateSpeakFeedback, type SpeakEvaluator } from './speak';

const GOOD_PAYLOAD = {
  criteria: [
    { key: 'topic_relevance', score: 25, evidence: 'Directly addressed the campus improvement prompt.' },
    { key: 'clarity_coherence', score: 21, evidence: 'Main point stayed easy to follow.' },
    { key: 'structure_organization', score: 16, evidence: 'Clear problem and proposed solution.' },
    { key: 'supporting_details', score: 8, evidence: 'Mentioned quiet study booths.' },
    { key: 'vocabulary_precision', score: 4, evidence: 'Clear, accurate everyday language.' },
    { key: 'delivery_pace_pauses', score: 8, evidence: '124 WPM steady pace with 1 filler word.' },
  ],
  summary: 'Clear, relevant pitch with practical detail.',
  improvements: ['State the target group in the opening sentence.', 'Close with one concrete next step.'],
};

test('SPEAK_RUBRIC totals exactly 100 points and validates strictly', () => {
  const total = SPEAK_RUBRIC.reduce((sum, c) => sum + c.maxPoints, 0);
  assert.equal(total, 100);

  const ok = validateSpeakFeedback(GOOD_PAYLOAD);
  assert.ok(ok);
  assert.equal(ok.totalScore, 82);
  assert.equal(ok.automated, true);
  assert.match(ok.disclaimer, /automated/i);

  // Out-of-range score rejected
  const bad = structuredClone(GOOD_PAYLOAD);
  bad.criteria[0].score = 31;
  assert.equal(validateSpeakFeedback(bad), null);

  // Missing criterion rejected
  assert.equal(validateSpeakFeedback({ ...GOOD_PAYLOAD, criteria: GOOD_PAYLOAD.criteria.slice(1) }), null);

  // Missing improvements rejected
  assert.equal(validateSpeakFeedback({ ...GOOD_PAYLOAD, improvements: [] }), null);
});

test('speak/analyze enforces consent, minimum length, schema validation, and returns 502 on bad provider output', async () => {
  const make = (ev: SpeakEvaluator) => {
    const file = `${mkdtempSync(`${tmpdir()}/iu-spk-`)}/t.db`;
    const db = openDb(file);
    const server = createApp(db, { uploadDir: `${file}-uploads`, speakEvaluator: ev }).listen(0);
    const base = `http://localhost:${(server.address() as { port: number }).port}/api`;
    const call = async (method: string, path: string, cookie = '', body?: unknown) => {
      const r = await fetch(base + path, {
        method,
        headers: { cookie, 'content-type': 'application/json' },
        body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
      });
      return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] ?? '' };
    };
    return { call, stop: () => { server.close(); db.close(); } };
  };

  const s = make(async () => GOOD_PAYLOAD);
  const u = await s.call('POST', '/auth/register', '', { email: 'spk@t.test', password: 'long-enough-pw' });
  const sample = 'Our campus needs quiet evening study booths so students can prepare for interviews without distractions.';

  assert.equal((await s.call('POST', '/speak/analyze', u.cookie, { prompt: 'Campus idea', transcript: sample, consent: false })).status, 400);
  assert.equal((await s.call('POST', '/speak/analyze', u.cookie, { prompt: 'Campus idea', transcript: 'One two three', consent: true })).status, 400);

  const ok = await s.call('POST', '/speak/analyze', u.cookie, { prompt: 'Campus idea', transcript: sample, duration_seconds: 15, filler_count: 0, consent: true });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.totalScore, 82);
  assert.equal(ok.body.criteria.length, 6);
  s.stop();

  const badServer = make(async () => ({ bogus: true }));
  const u2 = await badServer.call('POST', '/auth/register', '', { email: 'spk2@t.test', password: 'long-enough-pw' });
  const badRes = await badServer.call('POST', '/speak/analyze', u2.cookie, { prompt: 'Campus idea', transcript: sample, consent: true });
  assert.equal(badRes.status, 502);
  badServer.stop();
});
