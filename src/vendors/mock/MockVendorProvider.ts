import type { HotelOffer, SearchQuery } from "../../domain/search.js";
import type {
  VendorProvider,
  VendorSearchInput,
  VendorSearchResult
} from "../VendorProvider.js";
import { createLinkedAbortController } from "../../utils/abort.js";

const MOCK_VENDOR_ENDPOINT =
  "https://gya7b1xubh.execute-api.eu-west-2.amazonaws.com/default/HotelsSimulator";

export type MockVendorApiResponse = {
  statusCode: number;
  body: {
    success: string;
    accommodations: Array<{
      HotelCode: string;
      HotelName: string;
      HotelDescriptiveContent?: {
        Images?: Array<{ URL?: string; MainImage?: string }>;
      };
      HotelInfo?: {
        Rating?: string;
        Beds?: string;
        Position?: {
          Latitude?: string;
          Longitude?: string;
          Distances?: Array<{ type?: string; distance?: string }>;
        };
      };
      PricesInfo?: {
        AmountAfterTax?: string;
        AmountBeforeTax?: string;
      };
    }>;
  };
};

function toNumberOrUndefined(value: string | undefined): number | undefined {
  if (value == null) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export class MockVendorProvider implements VendorProvider {
  public readonly id: string = "mockVendor";
  private readonly timeoutMs: number;

  constructor(opts?: { timeoutMs?: number }) {
    this.timeoutMs = opts?.timeoutMs ?? 5000;
  }

  private async fetchRaw(query: SearchQuery, signal?: AbortSignal): Promise<MockVendorApiResponse> {
    const payload = { query };
    const { controller, cleanup } = createLinkedAbortController(
      signal
        ? {
            signal,
            timeoutMs: this.timeoutMs
          }
        : { timeoutMs: this.timeoutMs }
    );

    const init: RequestInit = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    };

    const res = await fetch(MOCK_VENDOR_ENDPOINT, init).finally(() => cleanup());

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `MockVendor HTTP ${res.status}${text ? `: ${text.slice(0, 500)}` : ""}`
      );
    }

    const data = (await res.json()) as unknown;
    return data as MockVendorApiResponse;
  }

  async searchOffers(
    input: VendorSearchInput,
    signal?: AbortSignal
  ): Promise<VendorSearchResult> {
    const query: SearchQuery = { ...input.baseQuery, group_size: input.capacity };
    const raw = await this.fetchRaw(query, signal);
    const accommodations = raw.body?.accommodations ?? [];

    const offers: HotelOffer[] = accommodations.map((a) => {
      const images =
        a.HotelDescriptiveContent?.Images?.map((img) => img.URL).filter(
          (u): u is string => typeof u === "string" && u.length > 0
        ) ?? [];

      const afterTax = toNumberOrUndefined(a.PricesInfo?.AmountAfterTax);
      const amount = afterTax ?? 0;
      const rating = toNumberOrUndefined(a.HotelInfo?.Rating);

      const offer: HotelOffer = {
        vendorId: this.id,
        skiSite: query.ski_site,
        hotelId: a.HotelCode,
        hotelName: a.HotelName,
        roomId: `${a.HotelCode}:${input.capacity}`,
        capacity: input.capacity,
        price: { currency: "GBP", amount },
        images
      };

      if (rating !== undefined) offer.rating = rating;
      return offer;
    });

    return {
      vendorId: this.id,
      input,
      offers
    };
  }
}

