# InteractUp — $0/Month Zero-Cost Deployment Guide

## 1. Architecture ($0/month Total)
| Layer | Service | Plan | Key Limit / Behavior |
|---|---|---|---|
| Web App + API | **Render** | Free Web Service | Spins down after 15 min idle (~30–60s cold start); **no persistent disk** |
| Database | **Supabase** | Free PostgreSQL | 500 MB DB, 5 GB egress, pauses after 7 days of inactivity, no auto backups |
| File Storage | **Supabase** | Free Storage | 1 GB storage across public posters & private evidence buckets (signed URLs) |
| Email | **Resend** | Free | 100 emails/day, 3,000/month; requires verified sending identity |
| Speak Booth AI | **Gemini API** | Free tier only | Rate-limited; never enable paid billing; fails gracefully if quota exhausted |

## 2. Important Honest Status
- **Render Blueprint (`render.yaml`)** is already switched to `plan: free` with **no persistent disk** and **$0/month** cost.
- **Supabase Storage adapter (`server/storage.ts`)** is ready and zero-dependency (uses Node `fetch` with backend-only `SUPABASE_SERVICE_ROLE_KEY`).
- **Complete PostgreSQL schema (`server/pg/schema.sql`)** translates all SQLite Migrations `1`–`14`.
- **Dry-run SQLite → PostgreSQL exporter (`server/scripts/export-sqlite-to-pg.ts`)** preserves IDs, timestamps, and password hashes without modifying the source SQLite file.
- **Runtime DB driver status**: The active Express routes in `server/*.ts` still execute synchronous `node:sqlite` queries so all **36 existing tests remain 100% green**. Converting every Express route from synchronous `node:sqlite` to async `pg` requires installing `pg` + `@types/pg` (`npm install pg @types/pg`) and running an integration test pass against your live Supabase Free database.

## 3. Supabase Free Setup Steps
1. Create a free project on [supabase.com](https://supabase.com) (**region: Southeast Asia / Singapore**).
2. In **SQL Editor**, run [server/pg/schema.sql](server/pg/schema.sql) to create all tables and indexes.
3. In **Storage**, create 4 buckets:
   - `opportunity-posters` (**Public**)
   - `organization-assets` (**Public**)
   - `private-member-evidence` (**Private**)
   - `private-committee-docs` (**Private**)
4. Copy `DATABASE_URL` (Transaction/Session Pooler connection string), `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` into Render's encrypted environment settings (**never** commit them).

## 4. Safe SQLite Data Audit & Export
```bash
# Dry-run audit (read-only):
npx tsx server/scripts/export-sqlite-to-pg.ts data/interactup.db

# Generate idempotent SQL import file:
npx tsx server/scripts/export-sqlite-to-pg.ts data/interactup.db --out pg-import.sql
```
Never import synthetic QA test accounts into a public production database.

## 5. Free-Tier Backups & Recovery
Because Supabase Free does **not** include automatic backups:
- Export PostgreSQL regularly using `pg_dump "$DATABASE_URL" > backup-$(date +%F).sql`.
- Test restoration into a separate local/staging Postgres database: `psql "$TEST_DATABASE_URL" < backup-YYYY-MM-DD.sql`.
- If Supabase pauses after 7 days of inactivity, resume it from the Supabase Dashboard before serving traffic.

## 6. Cost-Safety Checklist (Strictly $0)
- [ ] Render plan is **`free`** (no Starter, no persistent disk).
- [ ] Supabase plan is **`free`** (no Pro upgrade, no spend cap overage).
- [ ] Resend plan is **`free`** (overages disabled).
- [ ] Gemini API billing is **disabled** (free tier quota only).
- [ ] No custom domain purchase required (`*.onrender.com` HTTPS URL).
