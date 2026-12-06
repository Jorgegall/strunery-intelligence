export type CgErrorKind =
  | "config" | "auth" | "plan" | "not_found" | "bad_request"
  | "rate_limited" | "server" | "network" | "timeout" | "unknown";

export class CgError extends Error {
  readonly kind: CgErrorKind;
  readonly status?: number;
  readonly path?: string;
  readonly retryAfterMs?: number;
  constructor(kind: CgErrorKind, message: string, extra: { status?: number; path?: string; retryAfterMs?: number } = {}) {
    super(message);
    this.name = "CgError";
    this.kind = kind;
    this.status = extra.status;
    this.path = extra.path;
    this.retryAfterMs = extra.retryAfterMs;
  }
  /** Safe, UI-facing shape. Never contains headers or credentials. */
  toJSON() {
    return { kind: this.kind, status: this.status, path: this.path, message: this.message };
  }
}

export type Settled<T> = { ok: true; value: T } | { ok: false; error: CgError };

/** Turns a rejected CoinGecko call into data so one failing panel can't crash a page. */
export async function settle<T>(p: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await p };
  } catch (e) {
    return { ok: false, error: e instanceof CgError ? e : new CgError("unknown", e instanceof Error ? e.message : "unknown error") };
  }
}
