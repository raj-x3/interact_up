import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refine, EMPTY_EXTRA } from './refine';

test('filters by skill and sorts by deadline', () => {
  const items = [{ id: 'a', skills: 'Research' }, { id: 'b', deadline: '2027-01-01', skills: 'Design' }] as any[];
  assert.deepEqual(refine(items, { ...EMPTY_EXTRA, skill: 'rese' }).map((o) => o.id), ['a']);
  assert.deepEqual(refine(items, { ...EMPTY_EXTRA, sort: 'deadline' }).map((o) => o.id), ['b', 'a']);
});
