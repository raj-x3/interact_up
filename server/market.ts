export const LIVE = "status='published' AND archived=0 AND (deadline IS NULL OR deadline>=date('now'))";
export const MIGRATION_2 = `
ALTER TABLE opportunities ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE opportunities ADD COLUMN published_at TEXT;
ALTER TABLE opportunities ADD COLUMN updated_at TEXT;
ALTER TABLE submissions ADD COLUMN details TEXT NOT NULL DEFAULT '{}';
ALTER TABLE submissions ADD COLUMN reason TEXT;
CREATE TABLE audit(id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL, target TEXT NOT NULL, at TEXT DEFAULT CURRENT_TIMESTAMP);
UPDATE opportunities SET status='unpublished' WHERE source='seed' AND verification='unverified';
`;
