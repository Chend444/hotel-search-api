import pLimit from "p-limit";
import type { HotelOffer, SearchQuery } from "../domain/search.js";
import type { VendorProvider } from "../vendors/VendorProvider.js";
import type { VendorSearchInput, VendorSearchResult } from "../vendors/VendorProvider.js";

export type SearchPartial = {
  vendorId: string;
  requestedCapacity: number;
  capacity: number;
  offers: HotelOffer[];
};

export type SearchFinal = {
  offers: HotelOffer[];
  errors: Array<{
    vendorId: string;
    capacity: number;
    message: string;
  }>;
};

function dedupeOffers(offers: HotelOffer[]): HotelOffer[] {
  const seen = new Set<string>();
  const out: HotelOffer[] = [];

  for (const o of offers) {
    const key = `${o.vendorId}|${o.hotelId}|${o.roomId}|${o.capacity}|${o.price.currency}|${o.price.amount}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(o);
  }

  return out;
}

function sortOffersByPriceAsc(offers: HotelOffer[]): HotelOffer[] {
  return offers.slice().sort((a, b) => a.price.amount - b.price.amount);
}

export class SearchService {
  private readonly providers: VendorProvider[];
  private readonly limit: ReturnType<typeof pLimit>;

  constructor(opts: { providers: VendorProvider[]; concurrency?: number }) {
    this.providers = opts.providers;
    this.limit = pLimit(opts.concurrency ?? 6);
  }

  async searchAll(query: SearchQuery, signal?: AbortSignal): Promise<SearchFinal> {
    const partials: SearchPartial[] = [];
    const errors: SearchFinal["errors"] = [];

    const capacities: number[] = [];
    for (let c = query.group_size; c <= 10; c += 1) capacities.push(c);

    const tasks = this.providers.flatMap((provider) =>
      capacities.map((capacity) =>
        this.limit(async () => {
          const input: VendorSearchInput = { baseQuery: query, capacity };
          try {
            const result: VendorSearchResult = await provider.searchOffers(input, signal);
            partials.push({
              vendorId: result.vendorId,
              requestedCapacity: result.input.baseQuery.group_size,
              capacity: result.input.capacity,
              offers: result.offers
            });
          } catch (e) {
            const message = e instanceof Error ? e.message : "Unknown error";
            errors.push({ vendorId: provider.id, capacity, message });
          }
        })
      )
    );

    await Promise.allSettled(tasks);

    const offers = sortOffersByPriceAsc(dedupeOffers(partials.flatMap((p) => p.offers)));

    return { offers, errors };
  }

  /**
   * Streams partial results as soon as each provider+capacity call returns.
   */
  streamSearch(
    query: SearchQuery,
    signal: AbortSignal | undefined,
    onPartial: (partial: SearchPartial) => void,
    onError: (err: SearchFinal["errors"][number]) => void
  ): Promise<SearchFinal> {
    if (signal?.aborted) {
      return Promise.resolve({ offers: [], errors: [] });
    }
    const errors: SearchFinal["errors"] = [];
    const capacities: number[] = [];
    for (let c = query.group_size; c <= 10; c += 1) capacities.push(c);

    const tasks = this.providers.flatMap((provider) =>
      capacities.map((capacity) =>
        this.limit(async () => {
          const input: VendorSearchInput = { baseQuery: query, capacity };
          try {
            const result: VendorSearchResult = await provider.searchOffers(input, signal);
            onPartial({
              vendorId: result.vendorId,
              requestedCapacity: result.input.baseQuery.group_size,
              capacity: result.input.capacity,
              offers: result.offers
            });
          } catch (e) {
            const message = e instanceof Error ? e.message : "Unknown error";
            const err = { vendorId: provider.id, capacity, message };
            errors.push(err);
            onError(err);
          }
        })
      )
    );

    return Promise.allSettled(tasks).then(() => {
      // The caller is responsible for accumulating offers from partials.
      return { offers: [], errors };
    });
  }

  static finalizeOffers(offers: HotelOffer[]): HotelOffer[] {
    return sortOffersByPriceAsc(dedupeOffers(offers));
  }
}

