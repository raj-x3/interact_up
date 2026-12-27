export const MIGRATION_3 = `
CREATE TABLE subs(id INTEGER PRIMARY KEY, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('draft','pending','changes','approved','rejected')),
  details TEXT NOT NULL DEFAULT '{}', reason TEXT, opp_id TEXT REFERENCES opportunities(id));
INSERT INTO subs(id,created_at,user_id,title,description,category,url,status,details,reason) SELECT id,created_at,user_id,title,description,category,url,status,details,reason FROM submissions;
DROP TABLE submissions;
ALTER TABLE subs RENAME TO submissions;
CREATE INDEX submissions_status ON submissions(status);
UPDATE submissions SET opp_id=(SELECT o.id FROM opportunities o WHERE o.owner_id=submissions.user_id AND json_extract(o.data,'$.title')=submissions.title LIMIT 1) WHERE status='approved';
ALTER TABLE organizations ADD COLUMN profile TEXT NOT NULL DEFAULT '{}';
CREATE TABLE uploads(name TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id));
`;
