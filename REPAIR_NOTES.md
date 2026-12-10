# Technical repair pass - notes (frontend redesign NOT started)

Original copies of every modified file are in `.repair-backup/` (same relative paths). Nothing was deleted.

## Verification status - read this first

This repair was done in a sandbox with **no internet**: `npm install`, `npm run build`, `npm run dev`, project-wide
TypeScript, ESLint, a browser, Supabase and Vercel were NOT available. Nothing below is labelled "tested" unless evidence is listed.

| Check | Result | Evidence |
|---|---|---|
| Worker client + worker protocol (timeout, terminate, restart, repeated runs, queueing, output cap, eval) | PASSED (10/10) | Node `worker_threads` harness with a *fake* Pyodide. Proves the new control flow, **not** real Python. |
| `src/lib/pyodide.ts` type-check | PASSED | `tsc --strict` on that file alone |
| Syntax of all edited .ts/.tsx/config files | PASSED | TypeScript syntax diagnostics only (no type resolution) |
| `public/pyodide-worker.js` syntax | PASSED | `node --check` |
| All 8 worlds / 50 missions resolve via `getMission`/`getWorld`; no duplicate or orphan slugs | PASSED (data layer only) | tsx script against `src/lib/missions` |
| Lockfile lacks Windows native binaries | CONFIRMED defect | `node scripts/check-lockfile.mjs` -> 4 missing win32-x64 entries; Linux OK |
| `npm install` on Windows / corrected `package-lock.json` | **NOT DONE - needs your machine** | needs npm registry |
| `npm run dev`, `npm run build`, Vercel-mode build | **NOT RUN** | needs installed deps |
| Project-wide `tsc`, `npm run lint` | **NOT RUN** | needs installed deps/types |
| Real Pyodide execution in a browser | **NOT RUN** | needs browser + CDN |
| Service-worker output / nested-route refresh | **NOT RUN** | needs a build and browser |
| Supabase migration SQL | **NOT EXECUTED** (reviewed by hand only) | no Postgres available |
| Auth, Google OAuth, XP/coin persistence, Cipher, production URL | **NOT TESTED** | need credentials/network |

## What changed

### 1. Python execution -> Web Worker
- `public/pyodide-worker.js` (new): classic worker that loads Pyodide and runs code; streams stdout/stderr.
- `src/lib/pyodide.ts` (rewritten): same exports (`loadPyodideOnce`, `runPython`, `evalPythonExpr`, `RunResult`), now talking to the worker.
  - 10 s timeout per run/eval (`PYTHON_TIMEOUT_MS`, starts after the runtime has loaded). On timeout the worker is **terminated** and a fresh one starts on the next run; the UI shows `Execution timed out after 10 seconds...` plus any output printed before the hang.
  - Calls are serialized; output capped at 100k chars (print-flood loops); worker crash/failed load is recoverable (next call retries).
  - Output format, `RunResult` shape, test evaluation and reward logic are untouched.
- `src/components/mission/StepCode.tsx`: only fix is reading stdout/errors from local variables instead of stale React state when saving a submission and building mentor context (`persistSubmission(allPassed, output)` previously saved the *previous* run's output).
- **Behaviour preserved on purpose:** Python globals persist between runs in the same worker (as before). They reset when a run times out. Resetting per run would be safer for learners but could change mission behaviour - tell me if you want it.
- `battle.tsx` needed no change (uses `runPython`).
- Known limitation: Python `input()` is unavailable in a worker (no mission uses it - verified by grep).

### 2. Routing and PWA
- `vite.config.ts`: removed `navigateFallback: "/"`, the `navigateFallbackDenylist` and the `html-nav` NetworkFirst rule; precache globs no longer include `html`. The service worker now never answers page navigations (nested routes, refresh, OAuth callbacks go to the server); it only caches static assets. Added `skipWaiting`/`clientsClaim` so existing users get the new worker.
- `src/lib/pwa-register.ts`: deletes the old `html-nav` cache.
- **Real routing bug fixed:** `/forum/$threadId` is a child of `/forum`, but `forum.tsx` had no `<Outlet/>`, so every `/forum/<id>` URL showed the thread *list*. `forum.tsx` now renders the child route when matched (no route-tree change needed).
- Reviewed: 13 routes in `routeTree.gen.ts`; every internal `to=`/`href=` target exists; `/` -> `/dashboard` and `/auth`/protected-page redirects unchanged.

### 3. Supabase / leaderboard
- **Cause:** `leaderboard_alltime`/`leaderboard_weekly` were set to `security_invoker = true` (migration `...045142`) while `profiles` and `user_xp_events` RLS only allow a user to read their own rows, so each player saw a board containing only themselves.
- **Fix (additive):** `supabase/migrations/20260622000000_leaderboard_public_read.sql` adds `get_leaderboard_alltime(_limit)` and `get_leaderboard_weekly(_limit)` - `SECURITY DEFINER`, `search_path = public`, returning only user_id, username, avatar_url, level, xp/weekly_xp, rank, limit capped at 500. No table, row, policy or view is changed; rollback = `DROP FUNCTION` x2 (in the file header).
- `leaderboard.tsx` calls the functions and **falls back to the old views** if they don't exist yet, so deploying code before the migration does not break the page. `types.ts` gained the two function signatures.
- **Review before applying:** (a) usernames are publicly readable via this function (default username = the part of the email before `@`, set by `handle_new_user`); (b) EXECUTE is granted to `anon` like the old view grants - remove `anon` to require login; (c) Supabase's linter will flag SECURITY DEFINER functions callable by anon.

### 4. Dependencies / Vercel
- **Root cause (confirmed):** `package-lock.json` was generated on Linux. It has `@rolldown/binding-linux-*` and `@oxc-parser/binding-linux-*` but none of the `win32-x64-msvc` packages (missing: `@rolldown/binding-win32-x64-msvc` 1.1.0, the nested copy 1.0.3 under Vite, `@oxc-parser/binding-win32-x64-msvc` 0.120.0 and `@tailwindcss/oxide-win32-x64-msvc` 4.2.4). Two Rolldown versions are present because Vite 8.0.16 pins 1.0.3 exactly while Nitro/unplugin hoist 1.1.0; that is valid as long as each has its own binding.
- **Not fixed offline:** I did not hand-forge lock entries (no registry, no integrity hashes). `package-lock.json` is shipped **unchanged**. The fix is to regenerate it: `scripts/windows-clean-install.ps1` (backs up the old lock, deletes `node_modules` + lock, `npm install`, then verifies bindings and runs the checker). `npm run check:lock` re-verifies any time. Commit the regenerated lock.
- No package was upgraded, downgraded or removed. Packages the import scan could not find (several are implicit: Vite/Tailwind/Capacitor tooling) were left alone; real candidates to review later: `@hookform/resolvers`, `date-fns`.
- `vercel.json`: added `"installCommand": "npm install"` because the repo also contains `bun.lock`/`bunfig.toml`, which can make Vercel choose Bun.
- `.gitignore` now ignores every `.env.*` except `.env.example`; `.env.example` documents the optional `VITE_SOCKET_URL` (placeholders only).

## Open risks (not changed in this pass)
1. **Google OAuth on Vercel.** `auth.tsx` uses `@lovable.dev/cloud-auth-js`, which relies on `/~oauth/*` endpoints served by Lovable hosting. On a plain Vercel domain this is expected to fail. Options: (a) enable Google in your Supabase dashboard with your own Google client ID/secret and switch the call to `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: <origin>/auth } })` when not on a Lovable host; (b) keep hosting on Lovable for OAuth. Needs a decision from you and access to the Supabase dashboard; not changed.
2. **Cipher mentor** needs `LOVABLE_API_KEY` (Lovable AI Gateway). It may not be usable outside Lovable; the alternative is another OpenAI-compatible provider (`@ai-sdk/openai-compatible` is already a dependency).
3. **Pyodide is loaded from jsDelivr** (v0.26.4) inside the worker; offline/blocked CDN means no Python.
4. `README` claims for Cloudflare were updated, but `.vercel/output` generation was never run here.
