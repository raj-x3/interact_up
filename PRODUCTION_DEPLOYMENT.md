# InteractUp — Render Docker Deployment & Readiness Guide

## 1. Architecture & Single-Instance Limitation
- **Platform**: One Render Web Service (`runtime: docker`, `region: singapore`, `plan: starter`, `numInstances: 1`).
- **Runtime**: Node.js 22 (`node:22-alpine`, supports built-in `node:sqlite`).
- **Serving**: Express serves both `/api/*` and the built React frontend (`dist/`), listening on `process.env.PORT`.
- **Persistence**: Single Render Persistent Disk mounted at `/var/lib/interactup` (`sizeGB: 1`):
  - SQLite DB: `DATABASE_PATH=/var/lib/interactup/interactup.db`
  - Uploads: `UPLOAD_DIR=/var/lib/interactup/uploads`
- **Critical constraints**:
  - SQLite is **single-process / single-writer**. Never run more than 1 instance against the same database.
  - **Persistent disks prevent zero-downtime deploys** on Render. Expect brief downtime during redeploys while the disk detaches from the old instance and attaches to the new one.
  - Render persistent disks are **not** mounted during Docker build or pre-deploy steps; all migrations run safely at **runtime** inside `openDb()` (`server/db.ts`) after startup.

## 2. Environment Variables (Set in Render Encrypted Secrets — Never Commit `.env`)
| Variable | Source | Purpose |
|---|---|---|
| `NODE_ENV` | `render.yaml` (`production`) | Enables `Secure` cookies and serves `dist/` |
| `DATABASE_PATH` | `render.yaml` (`/var/lib/interactup/interactup.db`) | SQLite path on persistent disk |
| `UPLOAD_DIR` | `render.yaml` (`/var/lib/interactup/uploads`) | Upload directory on persistent disk |
| `PORT` | Injected by Render | HTTP listen port (`process.env.PORT ?? 3001`) |
| `APP_URL` | `sync: false` | Public HTTPS URL of your Render service |
| `RESEND_API_KEY` | `sync: false` | **Rotated** Resend API key |
| `EMAIL_FROM` | `sync: false` | Resend-verified sender address/domain |
| `GEMINI_API_KEY` | `sync: false` | **Rotated** Gemini API key |
| `GEMINI_MODEL` | `render.yaml` (`gemini-2.5-flash`) | Gemini model for Speak Booth V1 |

## 3. Manual Steps to Deploy on Render (No Automatic Deploy Performed)
1. **Review & push to your private GitHub repo** (`https://github.com/raj-x3/interact_up.git`):
   - Confirm the repository is **Private** on GitHub.
   - Verify no `.env`, `*.db`, `*.bak`, or `data/` files are staged (`git status`).
   - Run `git push -u origin main` only when you are ready.
2. **Connect Render**:
   - In Render Dashboard → **New** → **Blueprint**.
   - Select `raj-x3/interact_up` (Render reads `render.yaml` automatically).
   - Confirm **Region: Singapore**, **Plan: Starter**, **Instances: 1**, **Persistent Disk: 1 GB at `/var/lib/interactup`**.
3. **Enter secrets in Render**:
   - Supply `APP_URL`, **rotated** `RESEND_API_KEY`, verified `EMAIL_FROM`, and **rotated** `GEMINI_API_KEY`.
4. **Deploy & verify health**:
   - Approve the deploy in Render.
   - Check `GET https://<your-service>.onrender.com/api/health` → expect HTTP `200` `{"ok":true,"schemaVersion":14}`.
5. **Bootstrap admin role (one-time via Render Shell)**:
   - Register your account normally in the browser.
   - Open Render Shell and run:
     ```bash
     npm run role -- your-email@domain.com admin
     ```

## 4. Database Migrations, Backups & Recovery
- **Runtime migrations**: Tracked via `PRAGMA user_version` (currently `14`). Before upgrading an existing DB, `server/backup.ts` writes `<DATABASE_PATH>.v<from>.bak` using `VACUUM INTO` and verifies `PRAGMA integrity_check = ok` and matching user count.
- **Scheduled backups (via Render Shell / cron)**:
  1. Snapshot `/var/lib/interactup/interactup.db` safely (e.g., `sqlite3` / `VACUUM INTO` or during a brief maintenance window).
  2. Archive `/var/lib/interactup/uploads/`.
  3. Store encrypted backups off-server (e.g., S3/R2/local encrypted archive).
- **Restore**:
  1. Suspend/stop writes on the Render service.
  2. Replace `/var/lib/interactup/interactup.db` with the verified backup and remove stale `-wal`/`-shm` files.
  3. Restore matching uploads into `/var/lib/interactup/uploads/`.
  4. Restart and verify `GET /api/health` returns `200`.

## 5. Redeployment Precautions & Rollback
- Take a database snapshot before deploying any schema migration.
- Because persistent disks disable zero-downtime deploys, schedule schema-changing deploys during low-traffic windows.
- **Rollback**: Redeploy the previous healthy commit/image from Render Events. If a migration ran and needs reversal, restore the pre-migration `.v<N>.bak` snapshot created automatically by `server/backup.ts`.

## 6. External Service Verification
- **Resend email**: After setting `EMAIL_FROM` and rotated `RESEND_API_KEY`, register a test account, click **Send verification email** on `/account`, confirm delivery, and test **Forgot password?** (verifying old sessions are invalidated).
- **Speak Booth Gemini**: After setting rotated `GEMINI_API_KEY`, log in, open `/speak-booth`, speak ≥8 words, tick consent, and click **Request automated rubric feedback** (expect 6 scored criteria summing to `100` with automated disclaimer).

## 7. Security Audit Summary
- `bcryptjs` (cost 12); password reset invalidates all sessions; password change invalidates other sessions.
- Opaque 64-hex tokens hashed with SHA-256 in DB; cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- CSRF JSON check, auth rate limiting (`20 req / 15 min`), magic-byte upload validation (PNG/JPEG/WebP, max 2 MB) with `X-Content-Type-Options: nosniff`.
- Committee privacy and Streak Arena V1 official rules/caps enforced strictly server-side.
- `.env` is `0600` locally and git-ignored; zero actual secret values exist in `dist/`.
