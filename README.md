# STEM QUEST – The Educational Treasure Hunt (v2.0.0)

**RNCOE Exhibition Edition** — A mobile-first, interactive educational STEM arcade platform for Grade 6–11 students across **Science, Technology, Engineering, and Mathematics**, featuring 10 hands-on activity engines, per-student accessibility & special-needs quiz controls, multi-role staff administration, and hybrid Supabase / zero-config demo mode.

---

## What's New in v2.0.0

- **Multi-Role Staff Authentication (`superadmin`, `coordinator`, `reviewer`) + Supabase Auth**:
  - Built-in exhibition staff accounts stored in `admin_staff` (with server-side `scrypt` password hashing and `HttpOnly; SameSite=Lax; Path=/api/admin` HMAC-SHA256 session cookies).
  - Guided **First-Run Super Admin Setup** when no staff accounts exist yet, plus optional `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD` environment bootstrap.
  - Full compatibility with **Supabase Auth** JWT logins when configured.
- **Per-Student & Special-Needs Quiz Management (`/admin/students`)**:
  - Restrict or customize allowed **activity types** per student using quick accommodation presets or 10 individual activity toggles.
  - Override target **question difficulty (1–5)** or **grade band (6–11)** per student.
  - Grant **extra timer seconds** or enable **Untimed mode (`∞ Untimed`)** and add **extra hearts**.
  - Add coordinator notes, grant/revoke **special-access stream/level unlocks**, abandon active sessions, and perform scoped attempt/progress resets.
- **10 Active Interactive Activity Types (No Traditional MCQs)**:
  - **Drag & Drop**, **Matching**, **Ordering**, **Sorting**, **Fill / Complete**, **Pattern**, **Memory**, **Scenario Challenge**, **Number / Logic Challenge**, and **Find the Word** (pointer swipe-drag + tap-first/tap-last selection).
  - Automatic countdown expiry submission (`timedOut: true`) with **post-submit `correctAnswerSummary`** explanations displayed only after server scoring.
- **Expanded Curriculum & Answer Bank**:
  - Populated across all **4 streams × 5 levels × 10 active activity types** with built-in demo fallback pools and `scripts/content-bank` curriculum packs.
- **Supabase Free-Plan Guardrails**:
  - **Zero background polling** (`refetchInterval: false`) and **zero admin Realtime subscriptions**.
  - Server-side paginated student/question queries (`limit` + `offset` + `search`) and 15-second TTL caching on dashboard overview metrics.
  - **Hybrid Demo Fallback** runs completely in memory when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are omitted.
- **Mobile-First Cosmic STEM Arcade UI**:
  - Responsive 360px phone, tablet, laptop, and kiosk display layouts (`>=44px` touch targets, `prefers-reduced-motion` aware Motion transitions, no horizontal page overflow).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 (Vite 8), React Router 7, Zustand 5, TanStack Query 5, Tailwind CSS v4, Motion |
| Backend API | Hono on Node.js (`dev-server.js` / `production-server.js`) |
| Database & Auth | Supabase PostgreSQL + Supabase Auth + Storage (optional; Hybrid Demo fallback built in) |
| Validation | AJV JSON Schema validation (`schemas/activities/*`) + Oxlint |

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables (Optional for Demo Mode)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

- **Hybrid Demo Mode (Zero Setup):** Leave `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` blank. Everything runs cleanly with an in-memory store seeded with all 4 streams, 5 levels, and all 10 activity types.
- **Production / Exhibition Supabase Mode:** Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and a strong random `ADMIN_SESSION_SECRET`. Run all SQL migrations in `supabase/migrations/` (`0001` through `0013_v2_student_quiz_profile_and_find_word.sql`) on your Supabase project.

### 3. Run in development

Start both the API server and Vite frontend (or use two terminals):

```bash
# Terminal 1: API server on port 4100
npm run api

# Terminal 2: Vite frontend on port 3000 (proxies /api -> :4100)
npm run dev
```

Or run the Supabase-backed production server:

```bash
npm run build
npm run api:production
```

### 4. Verify tests, lint & build

```bash
npm test                     # Node test runner
npm run lint                 # Oxlint static checks
npm run build                # Production Vite bundle
python3 schemas/validate.py  # JSON Schema validation
```

---

## Application Routes

### Student & Exhibition Display Routes
- `/student/register` — Student onboarding (name, initials, school, grade 6–11, optional photo) + **Kiosk Code Login** (`SQ-XXXXXX`)
- `/student/mission` — Stream portal selection & winding 5-level quest map
- `/student/game` — 3-question round session with server-authoritative scoring, countdown/untimed HUD, hearts, hints, and post-submit answer summaries
- `/student/profile` — Profile editor, stream progress cards, and session statistics
- `/student/achievements` — Stream badges, PDF certificate generator, and public certificate code verification
- `/leaderboards` — 4-quadrant live exhibition leaderboard arena

### Admin & Staff Console Routes (`/admin`)
- `/admin/login` — First-Run Super Admin Setup, Staff Role Login (`superadmin` / `coordinator` / `reviewer`), and Supabase Auth sign-in
- `/admin` — Overview dashboard, stream statistics, and free-plan status
- `/admin/students` — Student search, per-student quiz accommodations drawer, special-access grants, and attempt resets
- `/admin/questions` & `/admin/review` — Question builder, visual authoring, live activity preview modal, and review/publish workflow
- `/admin/progress`, `/admin/leaderboards`, `/admin/achievements`, `/admin/settings` — Progress oversight, leaderboard moderation, badge/certificate audit, live gameplay settings, and Super Admin staff account management

---

## Environment Variables (`.env.example`)

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL (server) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (never exposed to browser) |
| `VITE_SUPABASE_URL` | Supabase project URL (browser auth & leaderboard channel) |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key (browser) |
| `ADMIN_SESSION_SECRET` | Secret used to HMAC-sign `HttpOnly` staff session cookies (auto-generated ephemeral secret in dev if omitted) |
| `ADMIN_BOOTSTRAP_EMAIL` | Optional initial Super Admin email created on server startup |
| `ADMIN_BOOTSTRAP_PASSWORD` | Optional initial Super Admin password (minimum 8 characters) |
| `ADMIN_BOOTSTRAP_NAME` | Display name for the bootstrapped Super Admin |
| `APP_TIMEZONE` | Display/server timezone (default `UTC`) |

---

## Exhibition Operations & Role Permissions

| Role | View Metrics & Questions | Manage Students, Quiz Profiles & Leaderboards | Review / Publish Questions | Edit Global Settings & Manage Staff |
| --- | --- | --- | --- | --- |
| `superadmin` | Yes | Yes | Yes | Yes |
| `coordinator` | Yes | Yes | Yes | No |
| `reviewer` | Yes | Read-only | Yes | No |

Additional project architecture notes and developer guidelines live in `DEVELOPMENT_RULES.md` and `reports/`.
