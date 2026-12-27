# InteractUp — Antigravity Handoff & Continuation Report

## Baseline Checkpoint

- **Source directory**: `/Users/raj/Downloads/interactup-stage4`
- **Git status**: Not initialized (no `.git` directory in source archive).
- **Backup checkpoint**: Tarball saved before modifications at:
  `~/.gemini/antigravity/brain/b12f03aa-c955-4c6f-b581-4aa274094ece/scratch/interactup-stage4-baseline.tar.gz`
- **Database**: No pre-existing `data/interactup.db` present in the archive; database is created lazily on server start using `openDb()` (`server/db.ts`).
- **Node / npm**: Node `v26.13.0` (requirement `>=22.13` for `node:sqlite`), npm `11.20.0`.
- **Dependencies**: Installed cleanly with `npm ci --no-audit --no-fund` preserving `package-lock.json`.
- **Baseline verification** (executed before any edits):
  - `npm test`: **24 passed, 0 failed** (1.05s)
  - `npm run lint` (`tsc --noEmit`): **passed (0 errors)**
  - `npm run build` (`vite build`): **passed** (215ms; Vite warns about `__dirname` in `vite.config.ts` and chunk > 500 kB)

## Architecture Overview

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `react-router-dom` v7 + Framer Motion / GSAP / Three.js / `lucide-react` / `jspdf`.
- **Backend**: Express 4 (`server/app.ts`, `server/index.ts`) using Node's built-in synchronous `node:sqlite` (`DatabaseSync`) with WAL mode and `PRAGMA foreign_keys=ON`.
- **Persistence & Migrations**: Sequential schema migrations tracked via `PRAGMA user_version` in `server/db.ts`. Automatic pre-migration snapshot with `VACUUM INTO` and integrity check in `server/backup.ts`.
- **Auth & Sessions**: `bcryptjs` (cost 12), opaque random 64-hex session cookie (`sid`, `HttpOnly`, `SameSite=Lax`, `Secure` in production), SHA-256 token hash stored in `sessions` table, 7-day TTL, CSRF mitigation requiring `application/json` (or `image/*` on `/api/uploads`), IP-based in-memory rate limit (20 req / 15 min on login/register).
- **Roles**: `user` (default on registration; cannot self-assign role), `partner`, `admin`. Elevated via server CLI only: `npm run role -- <email> <user|partner|admin>`. Committee membership is separately tracked in `members` (`can_manage`, `active`).
- **File Uploads**: `server/uploads.ts` accepts raw PNG/JPEG/WebP up to 2 MB, verifies magic bytes, stores in `UPLOAD_DIR` (default `data/uploads`), serves via `/api/images` with `X-Content-Type-Options: nosniff`.
- **Client State**: `src/services/userData.ts` implements `useSyncExternalStore` with serialized action queue, switching cleanly between `guestAdapter` (`localStorage`) and `accountAdapter` (`/api/me/*`), with one-time explicit import.
- **Opportunities Source**: `src/services/opportunities.ts` fetches `/api/opportunities` only (no bundled fallback). Seeded listings start `unpublished` (`verification='unverified'`); `npm run demo` marks them `demo` for development only.

## Existing Routes (`src/App.tsx`)

| Route | Component | Purpose |
|---|---|---|
| `/` | `HomePage` | Paper-plane storytelling, torn-paper sequential posters, Circle Matches, Mosaic finale |
| `/explore` | `ExploreHub` | Verified initiatives directory (13 programmes) |
| `/opportunities` | `OpportunitiesPage` | Filterable marketplace explorer |
| `/opportunities/:id` | `DetailsPage` | Opportunity details, save, match/pass, apply |
| `/matches` | `MatchesPage` | Swipe-based opportunity matching, pass, undo, saved |
| `/profile` | `ProfilePage` | Onboarding preferences & saved/matched activity |
| `/account` | `AccountPage` | Register, login, logout, guest data import, role dashboard links |
| `/partner` | `PartnerPage` | Organization profile, draft/submit/resubmit opportunity submissions |
| `/admin` | `AdminPage` | Review queue, publish/edit/archive opportunities, announcements/events/sections/member admin, audit log |
| `/announcements` | `AnnouncementsPage` | Search, category filter, current vs archive (expired) |
| `/events` | `EventsPage` | Event gallery with category filter and uploaded photos |
| `/speak-booth` | `SpeakBoothPage` | 30s recording booth with live waveform, pause/resume/stop, playback, download |
| `/startup-launch` | `SectionPage` (`startup`) | Startup ideas, collaboration requests, founder inbox |
| `/mind-nutrients` | `SectionPage` (`mind`) | Invite-only peer learning groups with gated `private` materials |
| `/immersion` | `SectionPage` (`immersion`) | Campus immersion listings and interest registration |
| `/impact` | `SectionPage` (`impact`) | Impact & Brand service listings and partnership enquiries |
| `/committee` | `SectionPage` (`committee`) | Public committee directory |
| `/member` | `MemberPortal` | Authenticated committee portal (tasks, reviews, appreciation, private records) |
| `/streak-arena` | `SectionPage` (`arena`) | Provisional leaderboard and block holders from admin-recorded wins |
| `/field-lab` | `FieldLabPage` | Fictional Mystery Audit interactive simulation + PDF report |
| `/students`, `/colleges`, `/companies`, `/community` | Pathway pages | Dedicated editorial pages + immersion estimator on `/colleges` |

## Existing API Endpoints (`server/*.ts`)

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Opportunities**: `GET /api/opportunities`
- **Me**: `GET /api/me/state`, `PUT /api/me/saved/:id`, `DELETE /api/me/saved/:id`, `POST /api/me/decisions`, `DELETE /api/me/decisions/last`, `PUT /api/me/profile`, `POST /api/me/import`, `DELETE /api/me/data`, `GET /api/me/applications`, `PUT /api/me/applications/:id`
- **Uploads**: `POST /api/uploads`, `GET /api/images/:name`
- **Partner**: `GET/PUT /api/partner/organization`, `GET/POST /api/partner/submissions`, `PUT /api/partner/submissions/:id`
- **Admin**: `GET /api/admin/overview`, `GET /api/admin/submissions`, `POST /api/admin/submissions/:id/review`, `PUT /api/admin/opportunities/:id`, `PATCH /api/admin/opportunities/:id`
- **Announcements**: `GET /api/announcements`, `GET/POST /api/admin/announcements`, `PUT /api/admin/announcements/:id`
- **Events**: `GET /api/events`, `GET/POST /api/admin/events`, `PUT /api/admin/events/:id`
- **Sections**: `GET /api/sections/:kind`, `GET /api/sections/:kind/mine`, `POST /api/sections/:kind/requests`, `POST /api/sections/:kind`, `PUT /api/sections/:kind/:id`, `GET /api/admin/sections/:kind`, `PATCH /api/admin/requests/:id`, `GET /api/founder/requests`, `PATCH /api/founder/requests/:id`
- **Committee**: `POST /api/admin/members`, `GET /api/committee/me`, `POST /api/committee/tasks`, `POST /api/committee/tasks/:id/:action`, `POST /api/committee/:kind`

## Database Schema Summary (Migrations 1–7)

- **M1 (`server/db.ts`)**: `users`, `sessions`, `profiles`, `user_interests`, `user_skills`, `organizations`, `opportunities`, `saved`, `decisions`, `applications`, `submissions`, `announcements`, `events`
- **M2 (`server/market.ts`)**: opportunity `archived`, `published_at`, `updated_at`; submission `details`, `reason`; `audit` table
- **M3 (`server/migration3.ts`)**: submissions `draft`/`changes` statuses, `opp_id`; organizations `profile`; `uploads`
- **M4 (`server/announcements.ts`)**: announcements `category`, `url`, `status`, `published_at`
- **M5 (`server/events.ts`)**: events `category`, `description`, `location`, `image`, `status`
- **M6 (`server/sections.ts`)**: `entries`, `requests` (unique per `kind, entry_id, user_id`)
- **M7 (`server/committee.ts`)**: `members`, `tasks`, `appreciation`, `records`, `policy` (`show_appreciation_author=0`, `managers_read_all_records=0`)

## Environment Variables

- `DATABASE_PATH` (default `data/interactup.db`)
- `UPLOAD_DIR` (default `data/uploads`)
- `PORT` (default `3001`)
- `NODE_ENV` (`production` enables `Secure` session cookie and serves `dist/`)
- `GEMINI_API_KEY` (optional; not currently called by runtime code)
- `APP_URL` (referenced in `.env.example`)

## Feature Matrix (Baseline vs Remaining Work)

| Feature | Verified implementation | Remaining work | Relevant files |
|---|---|---|---|
| Home & Paper-plane storytelling | Complete editorial home, flight paths, sequential torn-paper posters, mosaic finale | Preserve as-is; verify in browser | `src/pages/HomePage.tsx`, `src/components/paperPlanes/*`, `src/components/posters/*` |
| Explore / Opportunities / Matches / Profile | Live API-backed explorer, swipe matching, pass/undo, saved, onboarding, recommendations | Preserve as-is | `src/pages/ExploreHub.tsx`, `OpportunitiesPage.tsx`, `MatchesPage.tsx`, `ProfilePage.tsx`, `src/services/userData.ts` |
| Partner & Admin Marketplace | Org profile, drafts, submissions, review queue, edit/publish/unpublish/archive, audit log | Preserve as-is | `server/app.ts`, `src/pages/Marketplace.tsx` |
| National Core Committee | Public directory, enrolled members, tasks (create/claim/submit/approve/return), appreciation, private records, policy table | Add member profile/privileges, task history audit trail, peer reviews with strict privacy, accountability record metadata, admin member listing & policy UI | `server/committee.ts`, `src/pages/MemberPortal.tsx` |
| Streak Arena | Provisional leaderboard/block holders from admin `entries` (`kind='arena'`) | Add versioned rules engine (`draft`/`active`/`archived`), players/blocks/events/challenges/certificates tables, certificate verification endpoint, dedicated UI marking unconfigured mechanics | `server/sections.ts`, `src/pages/Sections.tsx` |
| Speak Booth | 30s recording, countdown, live waveform, pause/resume/stop, playback, download, mic cleanup | Add real Web Speech API transcription (no fake transcripts), real computed WPM/pace/filler/fluency/relevance metrics, consent-gated session storage & deletion, optional Gemini feedback adapter | `src/pages/SpeakBooth.tsx` |
| Startup Launch | Idea submit (pending review), published list, collab requests, founder accept/decline | Add founder profiles, startup stage/MVP/skills details, milestones, weekly check-ins, notifications, reply message & collaboration history | `server/sections.ts`, `src/pages/Sections.tsx` |
| Account Security & Recovery | Register/login/logout, bcryptjs 12, HttpOnly cookie, IP rate limit, CSRF JSON check | Add email verification, password reset with hashed expiring one-time tokens, change password + session invalidation, email provider abstraction | `server/app.ts`, `src/pages/AccountPage.tsx` |
| Immersion / Mind Nutrients / Impact | Working backend entries & requests; Mind Nutrients gates `private` field behind acceptance | Preserve and verify UX | `server/sections.ts`, `src/pages/Sections.tsx` |
| Announcements / Event Gallery | Admin CRUD, publish/unpublish, expiry archive separation, image uploads | Preserve and verify UX | `server/announcements.ts`, `server/events.ts`, `src/pages/Announcements.tsx`, `Events.tsx` |
| Field Lab & Circle Matches | Fictional retail audit sim + PDF export; distinct Circle Matches swipe deck on Home | Preserve clear simulation disclaimer and separation from Opportunity Matches | `src/pages/FieldLabPage.tsx`, `src/components/circle/*` |
| Students / Colleges / Companies / Community | Editorial pathway pages + ₹3,000/student/day immersion estimator | Preserve as-is | `src/pages/StudentsPage.tsx`, `CollegesPage.tsx`, `CompaniesPage.tsx`, `CommunityPage.tsx` |

## Known Gaps & Priorities

1. **Priority 1 — Committee Portal**: Missing task history log, assigned peer reviews, member profile self-edit, career privileges display, admin member list and configurable policy editor.
2. **Priority 2 — Streak Arena**: Missing versioned rules engine, dedicated relational tables (players, blocks, events, challenges, certificates), real certificate verification, and safe unconfigured states.
3. **Priority 3 — Speak Booth**: Missing real transcription, objective speaking metrics, consent-gated persistence/deletion, and honest backend AI adapter.
4. **Priority 4 — Startup Launch**: Missing founder profiles, MVP/skills details, milestones, weekly check-ins, notifications, and founder reply history.
5. **Priority 5 — Account Security**: Missing email verification, password reset, password change, session invalidation, and email provider abstraction.
6. **Scalability note**: `node:sqlite` is synchronous and single-process; suitable for initial deployment with regular backups (stop server or use `VACUUM INTO`). Future multi-instance scaling will require PostgreSQL/managed SQL and object storage (`diskStorage` is already abstracted in `server/uploads.ts`).
7. **Vite config warning**: `vite.config.ts` uses `__dirname`; keep untouched unless needed.

## Implementation Log

Completed in this continuation session (all existing Stage 4 features preserved):

1. **Priority 1 — National Core Committee (`server/committee.ts`, `src/pages/MemberPortal.tsx`, Migration 8)**:
   - Added `member_profiles` (self-editable bio/skills/availability + admin-controlled `privileges_note`).
   - Added `task_history` audit log recorded on create/assign/claim/submit/approve/return.
   - Added `peer_reviews` with conservative default privacy (`show_reviewer_identity=0`, `subject_reads_peer_review=0`, `managers_read_peer_reviews=0`).
   - Added `GET /api/admin/members` and `GET/PUT /api/admin/committee/policy` with admin UI inside `AdminPage`.
   - Upgraded `MemberPortal.tsx` with tabbed layout (Profile & Privileges, Tasks & History, Appreciation & Reviews, Private Records).

2. **Priority 2 — Streak Arena (`server/arena.ts`, `src/pages/StreakArenaPage.tsx`, Migration 9)**:
   - Added versioned `arena_rules` (`draft`/`active`/`archived`) starting at v0 `"Awaiting owner configuration"` with no invented game rules.
   - Added `arena_players`, `arena_blocks`, `arena_events` (pinned to `rules_version`), `arena_challenges` (foundation), `arena_certificates`.
   - Added real certificate verification (`GET /api/arena/certificates/:code`), version-pinned history, legacy provisional entry display, and `ArenaAdmin` inside `AdminPage`.

3. **Priority 3 — Speak Booth (`src/utils/speakMetrics.ts`, `server/speak.ts`, `src/pages/SpeakBooth.tsx`, Migration 10)**:
   - Preserved 30s recording, countdown, live waveform, pause/resume/stop, playback, download, and mic cleanup on unmount.
   - Added real Web Speech API transcription with honest unsupported-browser fallback (never invents transcripts).
   - Added deterministic `analyzeTranscript` metrics (WPM, pace, fillers, ratio, avg words/sentence, lexical topic overlap) with unit tests (`src/utils/speakMetrics.test.ts`).
   - Added consent-gated `speak_sessions` storage and deletion controls, plus honest `503` AI feedback adapter check for `GEMINI_API_KEY`.

4. **Priority 4 — Startup Launch (`server/startup.ts`, `src/pages/StartupLaunchPage.tsx`, Migration 11)**:
   - Added `founder_profiles`, `startup_details` (stage/MVP URL/skills/interests), `startup_milestones`, `startup_checkins`, `startup_notifications`, and `startup_request_replies`.
   - Preserved existing `entries` (`kind='startup'`) admin approval and `requests` collaboration flow, kept separate from opportunity Match/Pass.
   - Added tabbed `StartupLaunchPage.tsx` (Discover, Founder Profile & Progress, Requests & Notifications, Submit Idea).

5. **Priority 5 — Account Security & Recovery (`server/security.ts`, `src/pages/AccountPage.tsx`, Migration 12)**:
   - Added `email_verified`, `password_changed_at`, and `auth_tokens` (SHA-256 hashed, expiring, one-time use).
   - Added `EmailProvider` abstraction (`RESEND_API_KEY` + `EMAIL_FROM`); honestly returns `503` when unconfigured and never leaks tokens in API responses.
   - Added email verification, forgot/reset password (invalidates all sessions), and change password (invalidates other sessions).

6. **Streak Arena V1 Official Rules Engine (`server/arenaV1.ts`, Migration 13)**:
   - 28-day seasons (`draft`, `scheduled`, `active`, `finalizing`, `completed`, `archived`), immutable once finalized.
   - Official scoring table & server-side weekly caps: `approved_task` (+10, 3/wk), `verified_event` (+5, 2/wk), `speak_booth` (+3, 2/wk), `mind_nutrients` (+5, 2/wk), `volunteering` (+10, 2/wk), `challenge_win`/`draw`/`loss` (+10/+5/+2, shared 2/wk cap).
   - Unique `source_ref` idempotency, immutable original transactions with auditable `arena_score_corrections`.
   - Daily streaks using IANA timezone (30-day change cooldown) + admin outage credits.
   - Per-season block selection (locked after first earned point) and tie-breaking: points → active days → 1v1 wins → shared Block Champion.
   - 1v1 challenges (48h invite expiry, 72h submit window, 100-pt rubric enforcement, independent judging, 48h appeal window).
   - Season finalization certificates (`Arena Participant`: 5 days & 40 pts; `Arena Finisher`: 12 days & 80 pts; `Block Champion`: final holder(s)) with public verification endpoint exposing no private info.

7. **National Core Committee Portal V1 (`server/committeeV1.ts`, Migration 14)**:
   - Roles (`member`, `team_lead`, `committee_admin`) strictly separated from Platform Admin privileges; assigning `committee_admin` syncs `members.can_manage=1`.
   - Public directory (`/api/committee/v1/directory`) exposing only approved public fields + opt-in aggregate appreciation count.
   - Private peer appreciation (recipient sees sender + message; sender sees sent; others & Platform Admin denied with `403` + audit).
   - Task reviews separating member-facing `feedback` from confidential `internal_notes`.
   - Accountability records scoped to self, direct Team Lead, or authorized Committee Admin.
   - Private concern reports restricted strictly to `committee_admin` with `can_read_concerns=1`; reporter identity omitted from list.
   - Append-only `committee_sensitive_audit` logging both allowed and denied sensitive access.

## Verification Results

- `npm test`: **34 passed, 0 failed** (`3.66s`, includes `server/v1.test.ts`, `server/stage5.test.ts`, `server/api.test.ts`, and `src/utils/*.test.ts`).
- `npm run lint` (`tsc --noEmit`): **passed (0 errors)**.
- `npm run build` (`vite build`): **passed** (`242ms`).
- **Backup & Restore test**: Verified isolated `VACUUM INTO` snapshot at `user_version=14` with `PRAGMA integrity_check = ok` and matching user count.
- **Note**: Headless/interactive browser E2E checks across the new V1 APIs and real physical touchscreen testing were **not** executed in this session. New V1 backend routes are live and tested; dedicated React admin/player UI views for the newly added V1 endpoints (season/rubric/appeal/concern/team management panels) can be wired directly onto these endpoints as the next UI step. External email delivery (`RESEND_API_KEY`, `EMAIL_FROM`) and Speak Booth AI feedback (`GEMINI_API_KEY`) remain unconfigured.
