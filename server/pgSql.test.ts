import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateToPg } from './pg/runtime';

test('translateToPg converts ?, INSERT OR IGNORE, date(now), and instr cleanly', () => {
  assert.equal(
    translateToPg('SELECT * FROM users WHERE email=? AND role=?'),
    'SELECT * FROM users WHERE email=$1 AND role=$2',
  );
  assert.equal(
    translateToPg("SELECT * FROM opportunities WHERE status='published' AND (deadline IS NULL OR deadline>=date('now'))"),
    "SELECT * FROM opportunities WHERE status='published' AND (deadline IS NULL OR deadline>=CURRENT_DATE::text)",
  );
  assert.equal(
    translateToPg('INSERT OR IGNORE INTO saved(user_id,opp_id) VALUES(?,?)'),
    'INSERT INTO saved(user_id,opp_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
  );
  assert.equal(
    translateToPg("SELECT substr(email, 1, instr(email, '@') - 1) AS handle FROM users WHERE id<>?"),
    "SELECT substr(email, 1, strpos(email, '@') - 1) AS handle FROM users WHERE id<>$1",
  );
  assert.equal(
    translateToPg('INSERT INTO users(email,password_hash) VALUES(?,?)', true),
    'INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id',
  );
  // Question mark inside single-quoted string literal must NOT become a placeholder.
  assert.equal(
    translateToPg("SELECT 'what?' AS q, id FROM users WHERE email=?"),
    "SELECT 'what?' AS q, id FROM users WHERE email=$1",
  );
});
