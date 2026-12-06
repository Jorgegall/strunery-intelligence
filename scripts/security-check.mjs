#!/usr/bin/env node
// Verifies the CoinGecko key cannot leak via git, client bundles or NEXT_PUBLIC_ vars. Never prints the key.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, unlinkSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const varName = process.env.COINGECKO_API_KEY_VAR || "COINGECKO_API_KEY";
const key = process.env[varName];
const problems = [], passes = [];
const ok = (m) => passes.push(m), bad = (m) => problems.push(m);
const git = (...a) => spawnSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const inRepo = git("rev-parse", "--is-inside-work-tree").stdout?.trim() === "true";

if (!key) bad(`${varName} not found in env/.env.local`); else ok(`${varName} is set (value not shown)`);

// 1. NEXT_PUBLIC_ vars must not carry the key or be named like a key
for (const [k, v] of Object.entries(process.env)) {
  if (!k.startsWith("NEXT_PUBLIC_")) continue;
  if (key && v === key) bad(`${k} contains the API key (would ship to the browser)`);
  if (/coingecko|gecko/i.test(k) && /key|secret|token/i.test(k)) bad(`${k} is a NEXT_PUBLIC_ var named like a CoinGecko secret`);
}
ok("no NEXT_PUBLIC_ variable exposes the key");

if (inRepo) {
  // 2. .env.local ignored and untracked
  if (existsSync(".env.local")) {
    git("check-ignore", "-q", ".env.local").status === 0 ? ok(".env.local is git-ignored") : bad(".env.local is NOT git-ignored — add `.env*.local` to .gitignore");
  }
  const tracked = git("ls-files").stdout.split("\n").filter(Boolean);
  const envTracked = tracked.filter((f) => /(^|\/)\.env(\..*)?$/.test(f) && !/\.example$|\.sample$/.test(f));
  envTracked.length ? bad(`tracked env files: ${envTracked.join(", ")}`) : ok("no .env files are tracked");

  if (key) {
    const pat = join(mkdtempSync(join(tmpdir(), "cgsec-")), "pat");
    writeFileSync(pat, key + "\n", { mode: 0o600 });
    try {
      // 3. working tree + index
      const wt = git("grep", "-I", "-l", "-F", "-f", pat, "--", ".");
      wt.stdout.trim() ? bad(`key found in tracked files: ${wt.stdout.trim().split("\n").join(", ")}`) : ok("key not present in tracked files");
      // 4. recent history (last 500 commits)
      const revs = git("rev-list", "--max-count=500", "--all").stdout.split("\n").filter(Boolean);
      if (revs.length) {
        const h = git("grep", "-I", "-l", "-F", "-f", pat, ...revs);
        h.stdout.trim() ? bad("key found in git history (rotate the key!) in: " + [...new Set(h.stdout.trim().split("\n").map((l) => l.split(":").slice(1).join(":")))].join(", ")) : ok(`key not present in last ${revs.length} commits`);
      }
    } finally { unlinkSync(pat); }
  }
} else ok("not a git repo here (git checks skipped)");

// 5. Built client bundles
function walk(d, out = []) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); e.isDirectory() ? walk(p, out) : out.push(p); } return out; }
if (key) {
  for (const dir of [".next/static", "out", "dist"]) {
    if (!existsSync(dir)) continue;
    const hits = walk(dir).filter((f) => { try { return statSync(f).size < 5e6 && readFileSync(f, "utf8").includes(key); } catch { return false; } });
    hits.length ? bad(`key found in built client assets (${dir}): ${hits.slice(0, 5).join(", ")}`) : ok(`key not present in ${dir}`);
  }
}

console.log("\nSecurity check");
passes.forEach((m) => console.log("  ✓ " + m));
problems.forEach((m) => console.log("  ✗ " + m));
process.exit(problems.length ? 1 : 0);
