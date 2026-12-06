import { CgError, type CgErrorKind } from "./errors";
import { DEFAULT_RPM, HOSTS, loadConfig, type CgConfig, type Plan } from "./config";

export type QueryValue = string | number | boolean | undefined | null;
export interface RequestOpts {
  query?: Record<string, QueryValue>;
  /** Fresh-cache lifetime. 0/undefined = always hit the network. */
  ttlMs?: number;
  /** If the network fails, serve a cached copy up to this old (default 10 min). */
  staleIfErrorMs?: number;
  force?: boolean;
  signal?: AbortSignal;
}
export interface CgMeta {
  source: "live" | "cache" | "stale";
  fetchedAt: number;
  ageMs: number;
  status: number;
  path: string;
  plan: Plan;
}
export interface CgResult<T> { data: T; meta: CgMeta }

/** Token bucket + global cooldown (set on 429). */
class RateLimiter {
  private tokens: number;
  private last = Date.now();
  private queue: Array<() => void> = [];
  private timer?: ReturnType<typeof setTimeout>;
  private cooldownUntil = 0;
  constructor(private rpm: number, private burst = 5) { this.tokens = burst; }
  setRpm(rpm: number) { this.rpm = Math.max(1, rpm); }
  getRpm() { return this.rpm; }
  cooldown(ms: number) { this.cooldownUntil = Math.max(this.cooldownUntil, Date.now() + ms); }
  take(): Promise<void> { return new Promise((res) => { this.queue.push(res); this.drain(); }); }
  private drain() {
    const now = Date.now();
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) * this.rpm) / 60_000);
    this.last = now;
    if (now < this.cooldownUntil) return this.schedule(this.cooldownUntil - now);
    while (this.queue.length && this.tokens >= 1) { this.tokens -= 1; this.queue.shift()!(); }
    if (this.queue.length) this.schedule(Math.ceil(((1 - this.tokens) * 60_000) / this.rpm));
  }
  private schedule(ms: number) {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = undefined; this.drain(); }, Math.max(5, ms));
  }
}

interface CacheEntry { data: unknown; fetchedAt: number; status: number }
const MAX_CACHE = 600;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HEADER_RE = /ratelimit|rate-limit|retry-after|credit|x-cache|^age$/i;

export class CoinGeckoClient {
  readonly cfg: CgConfig;
  private limiter: RateLimiter;
  private cache = new Map<string, CacheEntry>();
  private inflight = new Map<string, Promise<CgResult<unknown>>>();
  private resolvedPlan?: Plan;
  private resolving?: Promise<Plan>;
  readonly stats = { network: 0, cacheHits: 0, staleServed: 0, retries: 0, rateLimited: 0, errors: 0 };
  /** Last-seen rate-limit-related response headers (names/values only, never request headers). */
  lastRateHeaders: Record<string, string> = {};

  constructor(cfg: CgConfig = loadConfig()) {
    this.cfg = cfg;
    const initial: Plan = cfg.planMode === "demo" ? "demo" : "pro";
    this.limiter = new RateLimiter(cfg.rpm ?? DEFAULT_RPM[initial]);
    if (cfg.planMode !== "auto") this.resolvedPlan = cfg.planMode;
  }

  /** Never returns or logs the key; used to scrub any text before it leaves this module. */
  redact(s: string): string { return s.split(this.cfg.apiKey).join("[REDACTED]"); }
  private log(msg: string) { if (this.cfg.debug) console.debug(`[coingecko] ${this.redact(msg)}`); }

  setRpm(rpm: number) { this.limiter.setRpm(rpm); }
  getRpm() { return this.limiter.getRpm(); }

  private baseUrl(plan: Plan) { return this.cfg.baseUrlOverride ?? HOSTS[plan].baseUrl; }

  /** Resolve Demo vs Pro by sending the key to the Pro host first, then Demo, using a cheap authenticated call. */
  async getPlan(): Promise<Plan> {
    if (this.resolvedPlan) return this.resolvedPlan;
    this.resolving ??= (async () => {
      const failures: CgError[] = [];
      for (const plan of ["pro", "demo"] as Plan[]) {
        try {
          await this.fetchOnce(plan, "/simple/price", { ids: "bitcoin", vs_currencies: "usd" });
          this.resolvedPlan = plan;
          this.limiter.setRpm(this.cfg.rpm ?? DEFAULT_RPM[plan]);
          return plan;
        } catch (e) {
          if (e instanceof CgError) {
            failures.push(e);
            if (e.kind === "rate_limited" || e.kind === "network" || e.kind === "timeout" || e.kind === "server") throw e;
          } else throw e;
        }
      }
      throw new CgError("auth", `API key was rejected by both the Pro and Demo hosts (${failures.map((f) => f.status).join("/")}).`);
    })().finally(() => { this.resolving = undefined; });
    return this.resolving;
  }

  async get<T>(path: string, opts: RequestOpts = {}): Promise<CgResult<T>> {
    const plan = await this.getPlan();
    const url = this.buildUrl(plan, path, opts.query);
    const key = `${plan}:${url}`;
    const ttl = opts.ttlMs ?? 0;
    const hit = this.cache.get(key);
    if (hit && ttl > 0 && !opts.force && Date.now() - hit.fetchedAt < ttl) {
      this.stats.cacheHits++;
      return { data: hit.data as T, meta: { source: "cache", fetchedAt: hit.fetchedAt, ageMs: Date.now() - hit.fetchedAt, status: hit.status, path, plan } };
    }
    const pending = this.inflight.get(key);
    if (pending) return pending as Promise<CgResult<T>>;

    const run = (async (): Promise<CgResult<T>> => {
      try {
        const { data, status } = await this.fetchWithRetry(plan, path, opts);
        const entry = { data, fetchedAt: Date.now(), status };
        this.cache.delete(key);
        this.cache.set(key, entry);
        while (this.cache.size > MAX_CACHE) this.cache.delete(this.cache.keys().next().value as string);
        return { data: data as T, meta: { source: "live", fetchedAt: entry.fetchedAt, ageMs: 0, status, path, plan } };
      } catch (e) {
        this.stats.errors++;
        const stale = this.cache.get(key);
        const maxStale = opts.staleIfErrorMs ?? 10 * 60_000;
        if (stale && Date.now() - stale.fetchedAt < maxStale && e instanceof CgError && !["auth", "config", "plan", "bad_request"].includes(e.kind)) {
          this.stats.staleServed++;
          return { data: stale.data as T, meta: { source: "stale", fetchedAt: stale.fetchedAt, ageMs: Date.now() - stale.fetchedAt, status: stale.status, path, plan } };
        }
        throw e;
      } finally { this.inflight.delete(key); }
    })();
    this.inflight.set(key, run as Promise<CgResult<unknown>>);
    return run;
  }

  private buildUrl(plan: Plan, path: string, query?: Record<string, QueryValue>) {
    const u = new URL(this.baseUrl(plan).replace(/\/$/, "") + path);
    if (query) for (const k of Object.keys(query).sort()) { const v = query[k]; if (v !== undefined && v !== null) u.searchParams.set(k, String(v)); }
    return u.toString(); // auth is header-only, so URLs are safe to cache-key and log
  }

  private async fetchWithRetry(plan: Plan, path: string, opts: RequestOpts) {
    let lastErr: CgError | undefined;
    for (let attempt = 0; attempt <= this.cfg.maxRetries; attempt++) {
      try {
        return await this.fetchOnce(plan, path, opts.query, opts.signal);
      } catch (e) {
        if (!(e instanceof CgError)) throw e;
        lastErr = e;
        const retryable = e.kind === "rate_limited" || e.kind === "server" || e.kind === "network" || e.kind === "timeout";
        if (!retryable || attempt === this.cfg.maxRetries) throw e;
        this.stats.retries++;
        const backoff = e.retryAfterMs ?? Math.min(1000 * 2 ** attempt, 15_000);
        const wait = backoff + Math.floor(Math.random() * 250);
        this.log(`retry ${attempt + 1} for ${path} (${e.kind}) in ${wait}ms`);
        await sleep(wait);
      }
    }
    throw lastErr!;
  }

  private async fetchOnce(plan: Plan, path: string, query?: Record<string, QueryValue>, signal?: AbortSignal) {
    await this.limiter.take();
    const url = this.buildUrl(plan, path, query);
    const timeout = AbortSignal.timeout(this.cfg.timeoutMs);
    const t0 = Date.now();
    this.stats.network++;
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { accept: "application/json", [HOSTS[plan].header]: this.cfg.apiKey },
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        cache: "no-store",
      });
    } catch (e) {
      const timedOut = timeout.aborted;
      throw new CgError(timedOut ? "timeout" : "network", timedOut ? `Request timed out after ${this.cfg.timeoutMs}ms` : "Network error contacting CoinGecko", { path });
    }
    const hdrs: Record<string, string> = {};
    res.headers.forEach((v, k) => { if (HEADER_RE.test(k)) hdrs[k] = v; });
    if (Object.keys(hdrs).length) this.lastRateHeaders = hdrs;
    this.log(`${res.status} ${path} ${Date.now() - t0}ms`);

    if (res.ok) {
      try { return { data: (await res.json()) as unknown, status: res.status }; }
      catch { throw new CgError("unknown", "CoinGecko returned a non-JSON success response", { status: res.status, path }); }
    }
    const raw = await res.text().catch(() => "");
    let msg = raw.slice(0, 300);
    try {
      const j = JSON.parse(raw);
      msg = j?.status?.error_message ?? j?.error?.message ?? (typeof j?.error === "string" ? j.error : msg);
    } catch { /* keep raw snippet */ }
    msg = this.redact(String(msg));
    const retryAfterHdr = Number(res.headers.get("retry-after"));
    const retryAfterMs = Number.isFinite(retryAfterHdr) && retryAfterHdr > 0 ? retryAfterHdr * 1000 : undefined;
    const kind = classify(res.status, msg);
    if (kind === "rate_limited") { this.stats.rateLimited++; this.limiter.cooldown(retryAfterMs ?? 2000); }
    throw new CgError(kind, `CoinGecko ${res.status}: ${msg}`, { status: res.status, path, retryAfterMs });
  }
}

/** Heuristic: CoinGecko's exact error codes for plan gating aren't consistently documented, so we also read the message. */
function classify(status: number, msg: string): CgErrorKind {
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  if (/plan|subscri|upgrade|exclusive|paid|pro api|enterprise|analyst/i.test(msg) && (status === 401 || status === 403)) return "plan";
  if (status === 401) return "auth";
  if (status === 403) return "plan";
  if (status === 404) return "not_found";
  if (status === 400 || status === 422) return "bad_request";
  return "unknown";
}

declare global { var __strunery_cg: CoinGeckoClient | undefined }
/** Process-wide singleton (survives Next.js dev hot reloads so cache and limiter state persist). */
export function getClient(): CoinGeckoClient {
  return (globalThis.__strunery_cg ??= new CoinGeckoClient());
}
