# Code Quest Academy

Learn to code by saving the universe. Code Quest turns programming education into a game — interactive missions, boss battles, real in-browser Python, and a personal AI mentor named **Cipher** that adapts to you.

Built on **TanStack Start** (React 19 + SSR) with **Lovable Cloud** (Supabase) for auth, database, and server functions, and the **Lovable AI Gateway** (Gemini) for the mentor.

---

## Features

- **8-world progression** — Logic Land and Python Kingdom shipped; Bug Hunter City, Data Structure Arena, Algorithm Warzone, Web Realm, AI Dimension, and Placement Universe scaffolded.
- **Mission engine** — 6-step loop per mission: Intro → Concept → Practice → Code → Boss → Mastery.
- **Real Python in the browser** — Pyodide + Monaco editor with stdout capture and automated test grading.
- **Cipher AI mentor** — context-aware (mission, code, last error), defaults to hints over answers, persistent chat history.
- **Gamification** — XP, levels, coins, badges, streaks, leaderboard.
- **Guest mode** — play World 1 without signing up; progress syncs to your account on sign-up.
- **Auth** — email/password + Google OAuth via Supabase.
- **Dark cyberpunk neon theme** — fully tokenized design system.

## Tech stack

- **Frontend:** React 19, TanStack Start v1, TanStack Router, TanStack Query, Tailwind CSS v4, shadcn/ui
- **Backend:** Supabase (Postgres + RLS + Auth), TanStack `createServerFn` server functions
- **AI:** Lovable AI Gateway (Gemini 3 Flash) via the Vercel AI SDK
- **Code execution:** Pyodide (CPython in WebAssembly), Monaco editor
- **Runtime / hosting:** Nitro (Vercel preset when `VERCEL=1`; the Lovable config defaults to Cloudflare for other builds)

---

## Local development (Windows 11 + VS Code)

### Prerequisites

- **Node.js** 22.12+ (tested target: v24.11.0) and **npm** 10+ (tested target: 11.6.1)
- A Supabase project (this app uses `https://etkmedwqcjkxnfxwjyfd.supabase.co`) and its **publishable (anon) key**

### First-time setup (PowerShell, from the project folder)

```powershell
# 1. Clean install. This also regenerates package-lock.json so it contains the
#    Windows AND Linux native binaries (fixes "Cannot find module @rolldown/binding-win32-x64-msvc").
powershell -ExecutionPolicy Bypass -File .\scripts\windows-clean-install.ps1

# 2. Environment variables (placeholders only in .env.example - paste your own values)
Copy-Item .env.example .env
code .env

# 3. Start the dev server (open the URL printed in the terminal)
npm run dev
```

If you only ever use `npm install` with the lockfile shipped in this repo and it fails with a missing
`win32-x64-msvc` binding, run step 1 - it is the fix. `npm run check:lock` tells you whether the lockfile is healthy.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | ESLint over the project |
| `npm run check:lock` | Verifies package-lock.json has Windows + Linux native binaries |

### Applying database migrations

Run the SQL files in `supabase/migrations/` in order (Supabase SQL editor or `supabase db push`).
The newest file, `20260622000000_leaderboard_public_read.sql`, is **additive only** (two read-only functions) and is
what makes the global leaderboard show every player. Review it before applying; rollback instructions are in its header.

---

## Environment variables

Names only - never commit real values. `.env` is git-ignored.

| Variable | Where it must be set | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env`, Vercel | Public. Browser. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env`, Vercel | Public (anon) key. RLS protects data. |
| `VITE_SUPABASE_PROJECT_ID` | `.env`, Vercel | Public project ref (`etkmedwqcjkxnfxwjyfd`). |
| `SUPABASE_URL` | `.env`, Vercel | Server-side rendering mirror of the URL. |
| `SUPABASE_PUBLISHABLE_KEY` | `.env`, Vercel | Server-side mirror of the publishable key. |
| `SUPABASE_PROJECT_ID` | `.env`, Vercel | Server-side mirror. |
| `LOVABLE_API_KEY` | `.env`, Vercel (server only) | Powers the Cipher AI mentor. Never prefix with `VITE_`. |
| `VITE_SOCKET_URL` | optional | Only if you deploy `socket-server/`. |

`SUPABASE_SERVICE_ROLE_KEY` is **not required**: the generated admin client (`client.server.ts`) is not imported anywhere.
Do not add the service-role key to Vercel or to any `VITE_*` variable.

---

## Project structure

```
src/
  routes/              # File-based routes (TanStack Router)
    __root.tsx         # Root layout + head/meta
    index.tsx          # World map / landing
    play.$world.$mission.tsx
    auth.tsx, profile.tsx
  components/
    mission/           # Step renderers (Intro/Concept/Practice/Code/Boss/Mastery)
    hud/PlayerHUD.tsx  # XP/Level/Coins HUD with realtime updates
    MentorPanel.tsx    # Cipher chat UI
    ui/                # shadcn primitives
  lib/
    missions/          # Mission content (logic-land, python-kingdom)
    mentor.functions.ts# AI mentor server function
    pyodide.ts         # Python runtime client (talks to the Web Worker below)
    progress.ts        # Guest-mode localStorage progression
  integrations/supabase/  # Auto-generated client + auth middleware
supabase/
  migrations/          # SQL migrations (profiles, progress, XP, mentor, etc.)
  config.toml
```

---

## Deployment (Vercel)

`vite.config.ts` pins the Nitro **Vercel** preset when the `VERCEL` environment variable is set (Vercel sets it
automatically), producing the `.vercel/output` Build Output with the SSR function. `vercel.json` sets the framework
to `tanstack-start` and the install command to `npm install` (so the presence of `bun.lock` cannot switch Vercel to Bun).

1. Push the repaired code to a **branch** (not `main`) - Vercel builds a Preview Deployment automatically.
2. In Vercel -> Project -> Settings -> Environment Variables, add every variable in the table above for **Preview and Production**.
3. Open the Preview URL and test: direct links (`/leaderboard`, `/forum`, `/play/<world>/<mission>`), refresh on each,
   login, a Python mission (run + an infinite loop `while True: pass`), leaderboard, Cipher.
4. Only after the preview passes, merge to `main` to update `https://cyber-warrior-academy-xo95.vercel.app`.

**Google sign-in:** this app signs in with Google through Lovable Cloud's OAuth broker (`@lovable.dev/cloud-auth-js`,
`/~oauth/*`). That broker is served by Lovable hosting, so it is expected NOT to work on a plain Vercel domain. See
`REPAIR_NOTES.md` -> "Open risks" for the options. Email/password login does not depend on it.

---

## Contributing

Adding a new mission:
1. Create the content in `src/lib/missions/<your-world>.ts` following the `Mission` type in `src/lib/missions/types.ts`.
2. Add the mission to the array in `src/lib/missions/index.ts`.
3. Flip the world's `status` to `"available"` once enough missions exist.

The 6-step `MissionStep` union (`intro | concept | practice | code | boss | mastery`) lets you plug any future world (Bug Hunter, DSA, Algorithms, Web, AI, Placement) into the existing engine with no refactor.

---

## License

MIT — go build the universe.

---

## Repair notes

See `REPAIR_NOTES.md` for what changed in the technical repair pass, what was verified and what still needs local verification.
Original copies of every modified file are in `.repair-backup/`.
