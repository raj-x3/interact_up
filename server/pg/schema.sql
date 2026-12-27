-- InteractUp — Complete PostgreSQL Schema (translated from SQLite Migrations 1–14)
-- Target: Supabase Free PostgreSQL
-- Safe to run on an empty database; uses IF NOT EXISTS where appropriate.

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','partner','admin')),
  email_verified INTEGER NOT NULL DEFAULT 0,
  password_changed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('verify_email','reset_password')),
  expires_at BIGINT NOT NULL,
  used_at BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON auth_tokens(user_id, kind);

CREATE TABLE IF NOT EXISTS profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  audience TEXT,
  mode TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest TEXT NOT NULL,
  PRIMARY KEY (user_id, interest)
);

CREATE TABLE IF NOT EXISTS user_skills (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill TEXT NOT NULL,
  PRIMARY KEY (user_id, skill)
);

CREATE TABLE IF NOT EXISTS organizations (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  profile TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  owner_id BIGINT REFERENCES users(id),
  source TEXT NOT NULL,
  verification TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('published','unpublished')),
  deadline TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS saved (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opp_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, opp_id)
);

CREATE TABLE IF NOT EXISTS decisions (
  seq BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opp_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('match','pass')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, opp_id)
);

CREATE TABLE IF NOT EXISTS applications (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opp_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, opp_id)
);

CREATE TABLE IF NOT EXISTS submissions (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('draft','pending','changes','approved','rejected')),
  details TEXT NOT NULL DEFAULT '{}',
  reason TEXT,
  opp_id TEXT REFERENCES opportunities(id)
);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON submissions(status);

CREATE TABLE IF NOT EXISTS uploads (
  name TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit (
  id BIGSERIAL PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS announcements (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Notices',
  url TEXT NOT NULL DEFAULT '',
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'unpublished',
  published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  title TEXT NOT NULL,
  starts_at TEXT,
  url TEXT,
  category TEXT NOT NULL DEFAULT 'Community event',
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'unpublished'
);

CREATE TABLE IF NOT EXISTS entries (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  private TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS entries_kind_idx ON entries(kind, status);

CREATE TABLE IF NOT EXISTS requests (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  kind TEXT NOT NULL,
  entry_id BIGINT NOT NULL DEFAULT 0,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  UNIQUE (kind, entry_id, user_id)
);

-- Committee (Migrations 7, 8, 14)
CREATE TABLE IF NOT EXISTS members (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  tenure TEXT NOT NULL DEFAULT '',
  can_manage INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS member_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  privileges_note TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by BIGINT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  assignee_id BIGINT REFERENCES users(id),
  reviewer_id BIGINT NOT NULL REFERENCES users(id),
  points INTEGER NOT NULL DEFAULT 0,
  submission TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('open','assigned','submitted','completed'))
);

CREATE TABLE IF NOT EXISTS task_history (
  id BIGSERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  actor_id BIGINT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appreciation (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  from_id BIGINT NOT NULL REFERENCES users(id),
  to_id BIGINT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id BIGINT NOT NULL REFERENCES users(id),
  author_id BIGINT NOT NULL REFERENCES users(id),
  note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS policy (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
INSERT INTO policy (key, value) VALUES
  ('show_appreciation_author', 0),
  ('managers_read_all_records', 0),
  ('show_reviewer_identity', 0),
  ('subject_reads_peer_review', 0),
  ('managers_read_peer_reviews', 0)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS committee_roles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  committee_role TEXT NOT NULL DEFAULT 'member' CHECK (committee_role IN ('member','team_lead','committee_admin')),
  can_read_concerns INTEGER NOT NULL DEFAULT 0,
  public_appreciation_opt_in INTEGER NOT NULL DEFAULT 0,
  public_photo_url TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_teams (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  lead_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_team_members (
  team_id BIGINT NOT NULL REFERENCES committee_teams(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS committee_appreciation_v1 (
  id BIGSERIAL PRIMARY KEY,
  from_user_id BIGINT NOT NULL REFERENCES users(id),
  to_user_id BIGINT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_task_reviews_v1 (
  id BIGSERIAL PRIMARY KEY,
  task_id BIGINT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  submitter_id BIGINT NOT NULL REFERENCES users(id),
  reviewer_id BIGINT NOT NULL REFERENCES users(id),
  score INTEGER,
  feedback TEXT NOT NULL DEFAULT '',
  internal_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'under_review' CHECK (status IN ('under_review','changes_requested','completed','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_accountability_v1 (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id),
  task_id BIGINT REFERENCES tasks(id) ON DELETE SET NULL,
  record_type TEXT NOT NULL DEFAULT 'note',
  description TEXT NOT NULL,
  evidence TEXT NOT NULL DEFAULT '',
  feedback TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','resolved')),
  reviewer_id BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_concern_reports (
  id BIGSERIAL PRIMARY KEY,
  reporter_id BIGINT NOT NULL REFERENCES users(id),
  subject_user_id BIGINT REFERENCES users(id),
  category TEXT NOT NULL DEFAULT 'general',
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS committee_sensitive_audit (
  id BIGSERIAL PRIMARY KEY,
  actor_id BIGINT NOT NULL REFERENCES users(id),
  actor_role TEXT NOT NULL,
  record_type TEXT NOT NULL,
  record_id TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  auth_result TEXT NOT NULL CHECK (auth_result IN ('allowed','denied')),
  context TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Streak Arena (Migrations 9 & 13)
CREATE TABLE IF NOT EXISTS arena_blocks (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  holder_player_id BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_seasons (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','active','finalizing','completed','archived')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  created_by BIGINT NOT NULL REFERENCES users(id),
  finalized_at TIMESTAMPTZ,
  finalized_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_player_tz (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_season_entries (
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  block_id BIGINT NOT NULL REFERENCES arena_blocks(id),
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (season_id, user_id)
);

CREATE TABLE IF NOT EXISTS arena_score_tx (
  id BIGSERIAL PRIMARY KEY,
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  block_id BIGINT REFERENCES arena_blocks(id),
  activity_type TEXT NOT NULL CHECK (activity_type IN (
    'approved_task','verified_event','speak_booth','mind_nutrients','volunteering',
    'challenge_win','challenge_draw','challenge_loss'
  )),
  points INTEGER NOT NULL,
  source_ref TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  local_date TEXT NOT NULL,
  recorded_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_score_corrections (
  id BIGSERIAL PRIMARY KEY,
  tx_id BIGINT NOT NULL REFERENCES arena_score_tx(id),
  previous_points INTEGER NOT NULL,
  corrected_points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  admin_id BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_outage_credits (
  id BIGSERIAL PRIMARY KEY,
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  local_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  admin_id BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_id, user_id, local_date)
);

CREATE TABLE IF NOT EXISTS arena_rubrics (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  criteria_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_v1_challenges (
  id BIGSERIAL PRIMARY KEY,
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id),
  challenger_id BIGINT NOT NULL REFERENCES users(id),
  opponent_id BIGINT NOT NULL REFERENCES users(id),
  rubric_id BIGINT NOT NULL REFERENCES arena_rubrics(id),
  prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','accepted','declined','expired','judged','appealed','resolved')),
  invite_expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  submit_due_at TIMESTAMPTZ,
  challenger_submission TEXT NOT NULL DEFAULT '',
  opponent_submission TEXT NOT NULL DEFAULT '',
  reviewer_id BIGINT REFERENCES users(id),
  challenger_score INTEGER,
  opponent_score INTEGER,
  winner_id BIGINT REFERENCES users(id),
  decision_reason TEXT NOT NULL DEFAULT '',
  judged_at TIMESTAMPTZ,
  appeal_due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_v1_appeals (
  id BIGSERIAL PRIMARY KEY,
  challenge_id BIGINT NOT NULL REFERENCES arena_v1_challenges(id),
  appellant_id BIGINT NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','upheld','overturned')),
  original_winner_id BIGINT,
  outcome_winner_id BIGINT,
  reviewer_id BIGINT REFERENCES users(id),
  outcome_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS arena_season_champions (
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id),
  block_id BIGINT NOT NULL REFERENCES arena_blocks(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  season_points INTEGER NOT NULL,
  active_days INTEGER NOT NULL,
  wins_1v1 INTEGER NOT NULL,
  shared INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (season_id, block_id, user_id)
);

CREATE TABLE IF NOT EXISTS arena_v1_certificates (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  season_id BIGINT NOT NULL REFERENCES arena_seasons(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK (category IN ('Arena Participant','Arena Finisher','Block Champion')),
  block_id BIGINT REFERENCES arena_blocks(id),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked INTEGER NOT NULL DEFAULT 0,
  revoke_reason TEXT NOT NULL DEFAULT '',
  revoked_by BIGINT REFERENCES users(id),
  UNIQUE (season_id, user_id, category)
);

-- Speak Booth (Migration 10)
CREATE TABLE IF NOT EXISTS speak_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  transcript TEXT NOT NULL DEFAULT '',
  metrics_json TEXT NOT NULL DEFAULT '{}',
  consent_given INTEGER NOT NULL CHECK (consent_given = 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Startup Launch (Migration 11)
CREATE TABLE IF NOT EXISTS founder_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '',
  availability TEXT NOT NULL DEFAULT '',
  links TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_details (
  entry_id BIGINT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'idea' CHECK (stage IN ('idea','validation','mvp','launched')),
  mvp_url TEXT NOT NULL DEFAULT '',
  skills_needed TEXT NOT NULL DEFAULT '',
  founder_interests TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_milestones (
  id BIGSERIAL PRIMARY KEY,
  entry_id BIGINT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','in_progress','completed')),
  progress_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_checkins (
  id BIGSERIAL PRIMARY KEY,
  entry_id BIGINT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_of TEXT NOT NULL,
  wins TEXT NOT NULL,
  blockers TEXT NOT NULL DEFAULT '',
  next_steps TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_request_replies (
  request_id BIGINT PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
  reply TEXT NOT NULL,
  responded_by BIGINT NOT NULL REFERENCES users(id),
  responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
