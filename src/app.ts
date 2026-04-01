import cors from "cors";
import express from "express";
import type { VendorProvider } from "./vendors/VendorProvider.js";
import { SearchService } from "./services/SearchService.js";
import { createSearchRouter } from "./routes/createSearchRouter.js";
import type { AppConfig } from "./config.js";

export function createApp(opts: { providers: VendorProvider[]; config: AppConfig }) {
  const { providers, config } = opts;

  const app = express();
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  const searchService = new SearchService({
    providers,
    concurrency: config.vendorConcurrency
  });

  app.use(
    "/api",
    createSearchRouter({
      searchService,
      config,
      vendorCount: providers.length
    })
  );

  return { app };
}

