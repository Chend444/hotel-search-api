export type AppConfig = {
  port: number;
  vendorConcurrency: number;
  vendorTimeoutMs: number;
  searchDeadlineMs: number;
};

function toInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    port: toInt(env.PORT, 3001),
    vendorConcurrency: Math.max(1, toInt(env.VENDOR_CONCURRENCY, 6)),
    vendorTimeoutMs: Math.max(250, toInt(env.VENDOR_TIMEOUT_MS, 5000)),
    searchDeadlineMs: Math.max(500, toInt(env.SEARCH_DEADLINE_MS, 12000))
  };
}

