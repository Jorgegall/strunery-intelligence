// CoinGecko attribution: the component's text and link, and a static check that every page under
// src/app that shows CoinGecko data imports the Attribution component (directly or through the
// components it renders).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Attribution, COINGECKO_ATTRIBUTION_URL } from "../src/components/Attribution";

const text = (html: string) => html.replace(/<[^>]+>/g, "");

test("Attribution renders 'Data provided by CoinGecko' with the required link", () => {
  for (const props of [{}, { compact: true }]) {
    const html = renderToStaticMarkup(createElement(Attribution, props));
    assert.equal(text(html), "Data provided by CoinGecko");
    assert.equal(COINGECKO_ATTRIBUTION_URL, "https://www.coingecko.com/en/api");
    assert.match(html, /<a [^>]*href="https:\/\/www\.coingecko\.com\/en\/api"/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, />CoinGecko<\/a>/);
  }
});

test("derived variant reads 'Derived from data provided by CoinGecko'", () => {
  const html = renderToStaticMarkup(createElement(Attribution, { derived: true }));
  assert.equal(text(html), "Derived from data provided by CoinGecko");
  assert.match(html, /href="https:\/\/www\.coingecko\.com\/en\/api"/);
});

test("attribution never implies a partnership or endorsement", () => {
  const src = readFileSync("src/components/Attribution.tsx", "utf8").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(src, /partner|official|endorse|powered by/i);
});

/* ------------------------------------------------------------------ */
/* Static check: data pages must import Attribution                    */
/* ------------------------------------------------------------------ */

const ROOT = resolve(".");
const SRC = join(ROOT, "src");
const ATTRIBUTION = join(SRC, "components", "Attribution.tsx");

/** Modules whose presence in a page's import graph means the page shows CoinGecko data. */
// Fetchers and the components that display their results. Pure helpers (address checks, error
// types, normalizers) are not listed: importing them alone does not put CoinGecko data on screen.
const DATA_MODULES = [
  "src/lib/coingecko/server.ts", "src/lib/coingecko/client.ts", "src/lib/coingecko/endpoints.ts",
  "src/lib/discover.ts", "src/lib/analyze.ts", "src/lib/connection.ts", "src/lib/prices.ts",
  "src/components/discover/", "src/components/analyze/", "src/components/decide/",
];

// Group 1 = "type " for type-only imports, which are erased at build time and render nothing.
const IMPORT_RE = /(?:import|export)\s+(type\s+)?(?:[^"';]*?\s+from\s+)?["']([^"']+)["']/g;

function resolveImport(spec: string, fromFile: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(fromFile), spec) : null;
  if (!base) return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(c) && /\.tsx?$/.test(c)) return c;
  }
  return null;
}

/** Local files reachable from `entry` through value or type imports. */
function importGraph(entry: string, read: (f: string) => string = (f) => readFileSync(f, "utf8")): Set<string> {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const f = stack.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    for (const m of read(f).matchAll(IMPORT_RE)) {
      if (m[1]) continue;
      const r = resolveImport(m[2]!, f);
      if (r && !seen.has(r)) stack.push(r);
    }
  }
  return seen;
}

function pageFiles(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) pageFiles(p, out);
    else if (/^page\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const rel = (f: string) => relative(ROOT, f).split("\\").join("/");
const showsData = (graph: Set<string>) => [...graph].some((f) => DATA_MODULES.some((m) => rel(f).startsWith(m)));

test("every page under src/app that shows CoinGecko data imports Attribution", () => {
  const pages = pageFiles(join(SRC, "app"));
  assert.ok(pages.length >= 4);
  const dataPages = pages.filter((p) => showsData(importGraph(p)));
  // These pages are known to show CoinGecko data; guard against the detector silently matching nothing.
  for (const expected of ["src/app/page.tsx", "src/app/discover/page.tsx", "src/app/analyze/[address]/page.tsx", "src/app/decision-log/page.tsx"]) {
    assert.ok(dataPages.map(rel).includes(expected), `${expected} should be detected as a data page`);
  }
  const missing = dataPages.filter((p) => !importGraph(p).has(ATTRIBUTION)).map(rel);
  assert.deepEqual(missing, [], `Pages showing CoinGecko data without Attribution: ${missing.join(", ")}`);
});

test("the root layout renders Attribution on every page", () => {
  assert.ok(importGraph(join(SRC, "app", "layout.tsx")).has(ATTRIBUTION));
});

test("the static check catches a data page without Attribution", () => {
  const fake = join(SRC, "app", "__fake__", "page.tsx");
  const files: Record<string, string> = { [fake]: 'import { coingecko } from "@/lib/coingecko/server";\nexport default function P() { return null; }' };
  const read = (f: string) => files[f] ?? readFileSync(f, "utf8");
  const g = importGraph(fake, read);
  assert.ok(showsData(g));
  assert.ok(!g.has(ATTRIBUTION));
});
