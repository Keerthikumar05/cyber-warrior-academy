// Verifies that package-lock.json contains the native optional binaries for the
// platforms this project is built on: Windows x64 (local dev) and Linux x64 (Vercel).
//
// Background: if the lockfile was generated on one OS only, npm records just that
// OS's optional binaries (npm/cli#4828). Installing on another OS then fails with
// "Cannot find module @rolldown/binding-win32-x64-msvc" and similar.
//
// Usage: node scripts/check-lockfile.mjs      (exit code 1 when entries are missing)
import { readFileSync } from "node:fs";

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const pkgs = lock.packages ?? {};

const PLATFORMS = {
  "win32-x64": /win32-x64/,
  "linux-x64": /linux-x64(-gnu)?$/,
};

// Resolve a dependency the way Node does: nested node_modules first, then walk up.
function resolve(fromPath, dep) {
  let base = fromPath;
  for (;;) {
    const candidate = (base ? base + "/" : "") + "node_modules/" + dep;
    if (pkgs[candidate]) return candidate;
    const idx = base.lastIndexOf("/node_modules/");
    if (idx === -1) {
      if (base) { base = ""; continue; }
      return null;
    }
    base = base.slice(0, idx);
  }
}

const missing = {};
for (const [path, info] of Object.entries(pkgs)) {
  const opt = info.optionalDependencies;
  if (!opt || !path) continue;
  for (const [platform, re] of Object.entries(PLATFORMS)) {
    for (const [dep, spec] of Object.entries(opt)) {
      if (!re.test(dep) || /musl/.test(dep)) continue;
      const found = resolve(path, dep);
      const exact = /^\d/.test(spec) ? spec : null;
      if (!found || (exact && pkgs[found].version !== exact)) {
        (missing[platform] ??= []).push(`${path} -> ${dep}@${spec}${found ? ` (lock has ${pkgs[found].version})` : " (absent)"}`);
      }
    }
  }
}

let bad = false;
for (const platform of Object.keys(PLATFORMS)) {
  const list = missing[platform] ?? [];
  if (list.length === 0) {
    console.log(`OK   ${platform}: all native optional dependencies present in lockfile`);
  } else {
    bad = true;
    console.log(`FAIL ${platform}: ${list.length} missing`);
    for (const l of list) console.log("       " + l);
  }
}
if (bad) {
  console.log("\nRegenerate the lockfile: run scripts/windows-clean-install.ps1 (Windows) or");
  console.log("  rm -rf node_modules package-lock.json && npm install");
  process.exit(1);
}
