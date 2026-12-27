# InteractUp — Beyond Potential

A youth community, public speaking, leadership, and real-world opportunity platform built with React, TypeScript, Express, and Node.js 22.

Live deployment: https://interactup-acih.onrender.com

## Key Features
- **Home & Storytelling**: Paper-plane scroll journey, sequential torn-paper posters, and Circle Matches discovery.
- **Opportunities Marketplace**: Explore, search, filter, save, swipe Match/Pass with undo, partner submission dashboard, and admin review/publish console.
- **Streak Arena V1**: 28-day seasons, official server-enforced scoring & weekly caps, IANA timezone daily streaks, block ownership with lock-after-first-point, 1v1 challenges with 100-point rubrics & appeals, and verifiable certificates.
- **National Core Committee V1**: Public directory (with opt-in aggregate appreciation badge), authenticated Member Portal, scoped roles (`member`, `team_lead`, `committee_admin`), private peer appreciation, separated task review internal notes, accountability records, confidential concern reports, and append-only sensitive access audit logs.
- **Speak Booth V1**: 30-second microphone recording, live waveform, Web Speech API transcription, deterministic WPM/filler/topic-overlap metrics, and consent-gated 100-point automated rubric feedback via Gemini (backend only).
- **Startup Launch**: Founder profiles, idea/MVP submissions, milestones, weekly check-ins, notifications, and collaboration request replies.
- **Community Ecosystem**: Mind Nutrients (invite-only private materials), Immersion, Impact & Brand, Announcements (expiry/archive), Event Gallery, Field Lab (interactive Mystery Audit simulation + PDF report), and pathway pages for Students, Colleges, and Companies.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Framer Motion, GSAP, Three.js, jsPDF
- **Backend**: Express 4, Node.js 22+ (`node:sqlite` + `pg` pool for Supabase PostgreSQL), `bcryptjs`, `@google/genai`
- **Storage**: Supabase Storage adapter (`opportunity-posters`, `organization-assets`, `private-member-evidence`, `private-committee-docs`) with local disk fallback for development
- **Email**: Resend transactional email abstraction (returns `503` honestly when unconfigured)

## Local Setup
```bash
npm ci
cp .env.example .env   # add your own keys locally — never commit .env
npm run server         # Express API on http://localhost:3001
npm run dev            # Vite dev server on http://localhost:3000
```

## Verification
```bash
npm test               # 36 unit & integration tests
npm run lint           # TypeScript check (tsc --noEmit)
npm run build          # Production Vite build
```

## Deployment ($0 Free Tier Architecture)
- **Render Free Web Service** (`render.yaml`, Docker, `node:22-alpine`, single instance, health check at `/api/health`)
- **Supabase Free** (PostgreSQL schema in `server/pg/schema.sql`, RLS enabled on all 52 tables, 4 Storage buckets)
- See [ZERO_COST_DEPLOYMENT.md](ZERO_COST_DEPLOYMENT.md) and [PRODUCTION_DEPLOYMENT.md](PRODUCTION_DEPLOYMENT.md) for full details, backups, and free-tier limitations.

## Important Runtime Note
- `GET /api/health` checks **both** local SQLite and live Supabase PostgreSQL (`DATABASE_URL`) connectivity, and `/api/uploads` writes directly to **Supabase Storage** when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured.
- The route-level query layer in `server/*.ts` is being incrementally migrated from synchronous `node:sqlite` to async `pg` (`server/pg/db.ts`); do not treat Render Free's ephemeral container filesystem as durable storage for production user data until that route cutover completes.
