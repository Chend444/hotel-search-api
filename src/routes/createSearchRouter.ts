import { Router } from "express";
import type { Request, Response } from "express";
import { SearchRequestSchema } from "../domain/search.js";
import type { HotelOffer } from "../domain/search.js";
import { SearchService } from "../services/SearchService.js";
import { ResultStreamer } from "../services/ResultStreamer.js";
import type { AppConfig } from "../config.js";

export function createSearchRouter(opts: {
  searchService: SearchService;
  config: AppConfig;
  vendorCount: number;
}): Router {
  const { searchService, config, vendorCount } = opts;
  const router = Router();

  router.get("/config", (_req, res) => {
    res.status(200).json({
      vendorConcurrency: config.vendorConcurrency,
      vendorTimeoutMs: config.vendorTimeoutMs,
      searchDeadlineMs: config.searchDeadlineMs,
      vendorCount
    });
  });

  function parseSearchBody(req: Request, res: Response) {
    const parsed = SearchRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid request",
        issues: parsed.error.issues
      });
      return null;
    }
    return parsed.data.query;
  }

  router.post("/search", async (req, res) => {
    const query = parseSearchBody(req, res);
    if (!query) return;

    const controller = new AbortController();
    req.on("aborted", () => controller.abort());

    // Overall deadline protects UX: return partials + errors rather than hanging.
    const deadline = setTimeout(() => controller.abort(), config.searchDeadlineMs);
    const result = await searchService.searchAll(query, controller.signal).finally(() =>
      clearTimeout(deadline)
    );
    res.status(200).json(result);
  });

  router.get("/search/stream", async (req, res) => {
    const parsed = SearchRequestSchema.safeParse({
      query: {
        ski_site: Number(req.query.ski_site),
        from_date: String(req.query.from_date ?? ""),
        to_date: String(req.query.to_date ?? ""),
        group_size: Number(req.query.group_size)
      }
    });

    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", issues: parsed.error.issues });
      return;
    }

    const streamer = new ResultStreamer(res);
    streamer.init();

    const controller = new AbortController();
    req.on("close", () => controller.abort());
    const deadline = setTimeout(() => controller.abort(), config.searchDeadlineMs);

    streamer.send({
      event: "meta",
      data: {
        vendorCount,
        requestedGroupSize: parsed.data.query.group_size,
        ski_site: parsed.data.query.ski_site
      }
    });

    const offersAcc: HotelOffer[] = [];
    const final = await searchService
      .streamSearch(
      parsed.data.query,
      controller.signal,
      (partial) => {
        offersAcc.push(...partial.offers);
        streamer.send({ event: "partial", data: partial });
      },
      (err) => {
        streamer.send({ event: "partialError", data: err });
      }
      )
      .finally(() => clearTimeout(deadline));

    streamer.send({
      event: "done",
      data: {
        offers: SearchService.finalizeOffers(offersAcc),
        errors: final.errors
      }
    });
    streamer.close();
  });

  return router;
}

