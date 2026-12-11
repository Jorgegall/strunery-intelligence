#!/usr/bin/env node
// Scans the FULL git history (every ref, every commit, every file version) for secrets.
// It never prints a secret value: only pattern names, commit hashes, file paths and counts.
// Exits 1 on any hit (or if the scan itself fails), 0 when clean.
import { existsSync, writeFileSync, unlinkSync, mkdtempSync, rmdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";

const git = (...a) => spawnSync("git", a, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

if (git("rev-parse", "--is-inside-work-tree").stdout?.trim() !== "true") {
  console.error("Not a git repository; nothing to scan.");
  process.exit(1);
}

const revs = git("rev-list", "--all").stdout.split("\n").filter(Boolean);
const hits = []; // { check, commit, path }
const notes = [];

// Runs `git grep -l` over every commit, in chunks, and returns { commit, path } pairs.
// -l prints only "<commit>:<path>", never matching content.
function grepHistory(args) {
  const out = [];
  for (let i = 0; i < revs.length; i += 200) {
    const r = git("grep", "-I", "-l", ...args, ...revs.slice(i, i + 200), "--");
    if (r.status > 1) throw new Error(`git grep failed (status ${r.status})`);
    for (const line of r.stdout.split("\n").filter(Boolean)) {
      const sep = line.indexOf(":");
      out.push({ commit: line.slice(0, sep).slice(0, 12), path: line.slice(sep + 1) });
    }
  }
  return out;
}

// 1. Env files ever added to history (anything named .env* except .env.example / .env.sample)
const added = git("log", "--all", "--diff-filter=A", "--name-only", "--format=@%h");
let commit = "";
for (const line of added.stdout.split("\n")) {
  if (line.startsWith("@")) { commit = line.slice(1); continue; }
  const base = line.split("/").pop();
  if (base && /^\.env/.test(base) && !/^\.env\.(example|sample)$/.test(base)) {
    hits.push({ check: "env-file-committed", commit, path: line });
  }
}

// 2. The real key from .env.local, held in memory only and passed to git via a 0600 temp file.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const varName = process.env.COINGECKO_API_KEY_VAR || "COINGECKO_API_KEY";
const key = process.env[varName]?.trim();
if (key && key.length >= 10) {
  const dir = mkdtempSync(join(tmpdir(), "cghist-"));
  const pat = join(dir, "pat");
  writeFileSync(pat, key + "\n", { mode: 0o600 });
  try {
    for (const h of grepHistory(["-F", "-f", pat])) hits.push({ check: "real-api-key", ...h });
    // Also check commit messages (git grep does not cover them). Compared in memory, never echoed.
    const log = git("log", "--all", "--format=%h%x00%B%x01").stdout.split("\u0001");
    for (const entry of log) {
      const [h, body = ""] = entry.replace(/^\n/, "").split("\u0000");
      if (h && body.includes(key)) hits.push({ check: "real-api-key-in-commit-message", commit: h, path: "(commit message)" });
    }
  } finally {
    unlinkSync(pat);
    rmdirSync(dirname(pat));
  }
} else {
  notes.push(`${varName} not available locally: real-key scan skipped (generic patterns still run)`);
}

// 3. Generic secret patterns (POSIX ERE). Placeholders such as "test-key" are too short to match.
const S = "[[:space:]]*";
const PATTERNS = [
  { name: "coingecko-style-key", args: ["-E", "-e", "CG-[A-Za-z0-9]{16,}"] },
  { name: "x-cg-api-key-value", args: ["-i", "-P", "-e", String.raw`x-cg-(pro|demo)-api-key["']?\s*[:=]\s*["'](?!x-cg-)[A-Za-z0-9_-]{16,}["']`] }, // value must not be the other header name
  { name: "api_key-assignment", args: ["-i", "-E", "-e", `api_?key${S}=${S}["']?[A-Za-z0-9_-]{16,}`] },
  { name: "bearer-token", args: ["-E", "-e", "Bearer [A-Za-z0-9._~+/=-]{20,}"] },
  { name: "private-key-block", args: ["-E", "-e", "-----BEGIN ([A-Z]+ )?PRIVATE KEY-----"] },
  {
    name: "long-secret-assignment",
    args: ["-i", "-E", "-e", `(key|secret|token)[A-Za-z0-9_]*["']?${S}[:=]${S}["']([0-9a-f]{32,}|[1-9A-HJ-NP-Za-km-z]{32,})["']`],
  },
];
for (const p of PATTERNS) for (const h of grepHistory(p.args)) hits.push({ check: p.name, ...h });

// Report: one line per (check, path), listing the commits where that file version matches.
const grouped = new Map();
for (const h of hits) {
  const k = `${h.check}\u0000${h.path}`;
  if (!grouped.has(k)) grouped.set(k, new Set());
  grouped.get(k).add(h.commit);
}

console.log("\nSecurity history scan");
console.log(`  scanned ${revs.length} commits across all refs`);
notes.forEach((n) => console.log("  ! " + n));
const checks = ["env-file-committed", "real-api-key", "real-api-key-in-commit-message", ...PATTERNS.map((p) => p.name)];
for (const c of checks) {
  const n = hits.filter((h) => h.check === c).length;
  if (c === "real-api-key" || c === "real-api-key-in-commit-message") {
    if (!key) continue;
    console.log(`  ${n ? "✗" : "✓"} ${c}: ${n ? `found (${n} file versions)` : "not found"}`);
  } else {
    console.log(`  ${n ? "✗" : "✓"} ${c}: ${n} hit(s)`);
  }
}
for (const [k, commits] of grouped) {
  const [check, path] = k.split("\u0000");
  console.log(`    - [${check}] ${path} in ${[...commits].join(", ")}`);
}
process.exit(hits.length ? 1 : 0);
