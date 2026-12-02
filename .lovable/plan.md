# Code Quest Academy repair and redesign

## Goal
Repair the existing Code Quest application in place, keep its learning and account behavior intact, and prepare a verified Vercel build. The supplied ZIP is not mounted; the workspace already contains the full app source, so work will use that checked-out project without replacing it.

## Plan
1. **Stabilize dependencies and deployment.** Preserve compatible TanStack/Vite versions and the Vercel SSR preset. Repair the npm lock so Windows x64 Rolldown/OXC optional binaries are present; resolve the confirmed critical dependency findings without broad, unnecessary upgrades. Verify clean install, native package resolution, and the Vercel Build Output API.
2. **Make routing explicit.** Keep the current world-map dashboard and all eight world records, move the map to a protected `/dashboard`, make `/` a distinctive public academy homepage, and route authenticated visitors to the dashboard. Keep `/auth` as the existing login/signup interface. Preserve the existing dynamic mission route and guest behavior; test all 50 mission links, direct URLs, refreshes, and post-login/sign-out navigation.
3. **Redesign the existing experience.** Use the requested midnight/cyan/violet direction and semantic tokens. Create a custom academy visual asset for the homepage, then refresh the landing, dashboard/world map, auth, mission/editor, leaderboard, profile, and Cipher surfaces while retaining existing data calls, actions, rewards, and progression.
4. **Protect Python execution and SSR routing.** Keep Pyodide as the real runtime, move execution off the UI thread with a cancellable timeout, and verify repeated runs and mission tests. Remove PWA navigation caching/fallbacks that can substitute an SSR page for a nested route; retain static asset caching and verify the generated service worker.
5. **Repair confirmed backend visibility.** The leaderboard views are marked `security_invoker` while profile rows are visible only to their owners, so global rankings cannot be read. Add a narrowly scoped, non-destructive database change exposing only the existing public leaderboard fields; do not alter user records or reward rules.
6. **Verify and report accurately.** Run clean npm installation, TypeScript, lint, project tests, production and Vercel-mode builds, then browser-check responsive pages, all worlds and representative mission/editor flows. Use a test session for auth where available. Report environment-variable names, external blockers, and whether the live Vercel deployment could actually be completed; do not claim a deployment without live verification.

## Technical details
- Keep `@tanstack/react-start` at or above 1.169.4 and verify the resolved server core remains at or above 1.169.39.
- Preserve the existing TanStack Start file-routing model and Vercel framework configuration; do not use a static SPA output or alter existing mission/reward semantics.
- Any database change is additive/view-scoped only; the existing migrations and user data remain untouched.
- Vercel deployment access is not currently available through the project tools; prepare and verify deployment output, then state any required dashboard action.
