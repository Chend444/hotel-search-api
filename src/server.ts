import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { getDefaultProviders } from "./vendors/providerRegistry.js";

const config = loadConfig();
const { app } = createApp({ providers: getDefaultProviders(), config });

const server = app.listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`hotel-search-api listening on http://localhost:${config.port}`);
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  // eslint-disable-next-line no-console
  console.log(`Received ${signal}, shutting down...`);

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    // Hard stop if close hangs (keep short for take-home).
    setTimeout(() => resolve(), 3000).unref?.();
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

