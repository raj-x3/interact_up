import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, reasons } from './recommend';
import { guestAdapter } from '../services/userData';
import { OPPORTUNITIES } from '../data/opportunities';
import { SAVED_STORAGE_KEY } from './logic';

test('ranking follows the profile and explains why', () => {
  const last = OPPORTUNITIES[OPPORTUNITIES.length - 1];
  const p = { audience: last.audience[0], mode: last.mode, interests: [last.category] };
  assert.equal(reasons(rank(OPPORTUNITIES, p)[0], p).length, 3);
  assert.deepEqual(reasons(last), []);
});
test('old saved items migrate once', async () => {
  const m = new Map([[SAVED_STORAGE_KEY, '["a"]']]);
  const storage = { read: (k: string) => m.get(k) ?? null, write: (k: string, v: string) => void m.set(k, v) };
  assert.deepEqual((await guestAdapter(storage).load()).saved, ['a']);
  await guestAdapter(storage).apply({ type: 'save', id: 'a', on: false });
  assert.deepEqual((await guestAdapter(storage).load()).saved, []);
});
