import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTranscript } from './speakMetrics';

test('analyzeTranscript returns insufficient_data for empty transcript', () => {
  const m = analyzeTranscript('', 30, 'Pitch an idea that would improve your campus.');
  assert.equal(m.wordCount, 0);
  assert.equal(m.wpm, 0);
  assert.equal(m.pace, 'insufficient_data');
  assert.equal(m.fillerCount, 0);
  assert.equal(m.topicOverlapPercent, null);
});

test('analyzeTranscript computes deterministic WPM, fillers, and topic overlap', () => {
  const sample = 'Um I think our campus needs a better study space. Like, basically a quiet idea lab for campus projects.';
  const m = analyzeTranscript(sample, 10, 'Pitch an idea that would improve your campus.');
  assert.equal(m.wordCount, 19);
  assert.equal(m.wpm, 114);
  assert.equal(m.pace, 'steady');
  assert.equal(m.fillers.um, 1);
  assert.equal(m.fillers.like, 1);
  assert.equal(m.fillers.basically, 1);
  assert.equal(m.fillerCount, 3);
  assert.ok(m.matchedTopicWords.includes('campus'));
  assert.ok(m.matchedTopicWords.includes('idea'));
  assert.ok((m.topicOverlapPercent ?? 0) > 0);
});
