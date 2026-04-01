export function createLinkedAbortController(opts: {
  signal?: AbortSignal;
  timeoutMs?: number;
}): { controller: AbortController; cleanup: () => void } {
  const controller = new AbortController();
  const { signal, timeoutMs } = opts;

  let timeout: NodeJS.Timeout | undefined;
  const onAbort = () => controller.abort();

  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  if (timeoutMs !== undefined) {
    timeout = setTimeout(() => controller.abort(), timeoutMs);
  }

  return {
    controller,
    cleanup: () => {
      if (timeout) clearTimeout(timeout);
      timeout = undefined;
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  };
}

