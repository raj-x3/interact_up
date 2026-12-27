# InteractUp Backend

Requires **Node 22.13+** (uses built-in `node:sqlite`).

## Running
- Development: `npm run server` (API on port `3001`) and `npm run dev` (Vite dev server on `3000`, proxying `/api`)
- Production: `npm run build && npm start` behind HTTPS (`NODE_ENV=production` marks session cookies `Secure` and serves `dist/`)
- Roles: register the user normally, then run `npm run role -- <email> <user|partner|admin>` on the server.
- Demo opportunities (development only): `npm run demo`

## Environment Variables
- `DATABASE_PATH` (default `data/interactup.db`)
- `UPLOAD_DIR` (default `data/uploads`)
- `PORT` (default `3001`)
- `NODE_ENV` (`production` for HTTPS `Secure` cookies and static serving)
- `APP_URL` (used for email verification and password reset links)
- `RESEND_API_KEY`, `EMAIL_FROM` (optional; enables verification and password-reset emails; otherwise endpoints return HTTP `503` without claiming an email was sent)
- `GEMINI_API_KEY` (optional; enables server-side Speak Booth AI feedback adapter status)

## Database Migrations & Backups
- Schema migrations run automatically on startup tracked by `PRAGMA user_version` (currently migrations `1`–`12`).
- Before applying any pending migration on an existing database, `server/backup.ts` creates `<DATABASE_PATH>.v<from>.bak` using `VACUUM INTO` and runs `PRAGMA integrity_check`.
- Manual backup: stop the server and copy `data/interactup.db` (plus `-wal` / `-shm` if present) and `data/uploads/`.
- Restore: stop the server, replace the DB file with the backup, remove stale `-wal`/`-shm` files, and restart.

## API Overview (JSON)
- **Auth & Security**: `POST /api/auth/register|login|logout`, `GET /api/auth/me`, `GET /api/auth/config`, `POST /api/auth/request-verification`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/change-password`
- **Opportunities & Me**: `GET /api/opportunities`, `/api/me/*`
- **Partner & Admin**: `GET/PUT /api/partner/organization`, `/api/partner/submissions`, `/api/admin/overview`, `/api/admin/submissions/:id/review`, `PUT/PATCH /api/admin/opportunities/:id`, `POST /api/uploads`
- **Announcements & Events**: `/api/announcements`, `/api/admin/announcements`, `/api/events`, `/api/admin/events`
- **Sections**: `/api/sections/:kind`, `/api/sections/:kind/mine`, `/api/sections/:kind/requests`, `/api/admin/sections/:kind`, `/api/admin/requests/:id`, `/api/founder/requests`
- **Committee**: `GET/POST /api/admin/members`, `GET/PUT /api/admin/committee/policy`, `GET /api/committee/me`, `PUT /api/committee/profile`, `POST /api/committee/tasks`, `POST /api/committee/tasks/:id/:action`, `POST /api/committee/peer-reviews`, `POST /api/committee/peer-reviews/:id/submit`, `POST /api/committee/:kind`
- **Streak Arena**: `GET /api/arena/overview`, `GET /api/arena/certificates/:code`, `GET /api/admin/arena`, `POST /api/admin/arena/rules|rules/:v/activate|players|blocks|events|certificates`
- **Speak Booth**: `GET /api/speak/status`, `GET/POST/DELETE /api/speak/sessions`, `DELETE /api/speak/sessions/:id`, `POST /api/speak/analyze`
- **Startup Launch**: `GET /api/startup/discovery`, `GET/PUT /api/startup/profile`, `GET /api/startup/mine`, `PUT /api/startup/:id/details`, `POST /api/startup/:id/milestones|checkins`, `PATCH /api/startup/milestones/:id`, `GET /api/startup/notifications`, `POST /api/startup/notifications/:id/read`, `GET /api/startup/requests/history`, `POST /api/startup/requests/:id/respond`

## Scalability Note
`node:sqlite` is synchronous and single-process, which is appropriate for single-node deployments. Multi-instance horizontal scaling will require moving to PostgreSQL and replacing `diskStorage` in `server/uploads.ts` with object storage.
