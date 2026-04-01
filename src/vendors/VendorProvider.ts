import type { HotelOffer, SearchQuery } from "../domain/search.js";

export type VendorSearchInput = {
  /**
   * Original user query (requested group size).
   * Providers should NOT mutate this object.
   */
  baseQuery: SearchQuery;
  /**
   * Capacity to query upstream for (requested..10).
   */
  capacity: number;
};

export type VendorSearchResult = {
  vendorId: string;
  input: VendorSearchInput;
  offers: HotelOffer[];
};

export interface VendorProvider {
  readonly id: string;
  searchOffers(
    input: VendorSearchInput,
    signal?: AbortSignal
  ): Promise<VendorSearchResult>;
}

