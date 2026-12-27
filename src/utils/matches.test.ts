import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, decide, undo, toggleSave, swipeResult, parseState } from './matches';

test('decisions are unique and undo restores', () => {
  const a = decide(EMPTY, 'x', 'pass');
  assert.equal(decide(a, 'x', 'match'), a);
  assert.deepEqual(undo(a), EMPTY);
});
test('save toggles without deciding', () => {
  const a = toggleSave(EMPTY, 'x');
  assert.equal(a.history.length, 0);
  assert.deepEqual(toggleSave(a, 'x'), EMPTY);
});
test('swipe thresholds and bad storage', () => {
  assert.equal(swipeResult(30, 10), null);
  assert.equal(swipeResult(60, 500), null);
  assert.equal(swipeResult(60, 50), 'match');
  assert.equal(swipeResult(-130, 900), 'pass');
  assert.deepEqual(parseState('{bad'), EMPTY);
});
