type TestCase = {
  name: string;
  concurrency: number;
  durationMs: number;
  url: string;
  method: "POST" | "GET";
  body?: unknown;
  headers?: Record<string, string>;
};

type Result = {
  name: string;
  total: number;
  ok: number;
  non2xx: number;
  errors: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
};

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return sorted[idx]!;
}

async function worker(
  endAt: number,
  test: TestCase,
  latencies: number[],
  counters: { total: number; ok: number; non2xx: number; errors: number }
): Promise<void> {
  while (Date.now() < endAt) {
    const start = performance.now();
    try {
      const res = await fetch(test.url, {
        method: test.method,
        headers: test.headers,
        body: test.body ? JSON.stringify(test.body) : undefined
      });
      const ms = performance.now() - start;
      latencies.push(ms);
      counters.total += 1;
      if (res.ok) counters.ok += 1;
      else counters.non2xx += 1;
      // drain body to reuse connection
      await res.arrayBuffer().catch(() => undefined);
    } catch {
      const ms = performance.now() - start;
      latencies.push(ms);
      counters.total += 1;
      counters.errors += 1;
    }
  }
}

async function run(test: TestCase): Promise<Result> {
  const latencies: number[] = [];
  const counters = { total: 0, ok: 0, non2xx: 0, errors: 0 };
  const endAt = Date.now() + test.durationMs;

  await Promise.all(
    Array.from({ length: test.concurrency }, () => worker(endAt, test, latencies, counters))
  );

  return {
    name: test.name,
    total: counters.total,
    ok: counters.ok,
    non2xx: counters.non2xx,
    errors: counters.errors,
    p50: percentile(latencies, 0.5),
    p95: percentile(latencies, 0.95),
    p99: percentile(latencies, 0.99),
    max: Math.max(0, ...latencies)
  };
}

function humanMs(ms: number): string {
  return `${ms.toFixed(1)}ms`;
}

async function main() {
  const baseUrl = process.env.BASE_URL ?? "http://localhost:3001";

  const query = {
    ski_site: 1,
    from_date: "03/04/2025",
    to_date: "03/11/2025",
    group_size: 4
  };

  const tests: TestCase[] = [
    {
      name: "POST_search_identical_c20_20s",
      concurrency: 20,
      durationMs: 20_000,
      url: `${baseUrl}/api/search`,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: { query }
    },
    {
      name: "POST_search_identical_c5_20s",
      concurrency: 5,
      durationMs: 20_000,
      url: `${baseUrl}/api/search`,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: { query }
    },
    {
      name: "GET_health_c50_10s",
      concurrency: 50,
      durationMs: 10_000,
      url: `${baseUrl}/health`,
      method: "GET"
    }
  ];

  // eslint-disable-next-line no-console
  console.log(`Running load tests against ${baseUrl}`);
  for (const t of tests) {
    const r = await run(t);
    // eslint-disable-next-line no-console
    console.log(
      [
        r.name,
        `total=${r.total}`,
        `ok=${r.ok}`,
        `non2xx=${r.non2xx}`,
        `errors=${r.errors}`,
        `p50=${humanMs(r.p50)}`,
        `p95=${humanMs(r.p95)}`,
        `p99=${humanMs(r.p99)}`,
        `max=${humanMs(r.max)}`
      ].join(" | ")
    );
  }
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exitCode = 1;
});

