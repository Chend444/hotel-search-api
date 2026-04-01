import { z } from "zod";

const mmddyyyyRegex =
  /^(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/\d{4}$/;

function parseMmDdYyyyToUtcDate(value: string): Date {
  // value: MM/DD/YYYY
  const [mm, dd, yyyy] = value.split("/") as [string, string, string];
  const monthIndex = Number(mm) - 1;
  const day = Number(dd);
  const year = Number(yyyy);
  return new Date(Date.UTC(year, monthIndex, day, 0, 0, 0, 0));
}

export const SearchQuerySchema = z
  .object({
    ski_site: z.number().int().positive(),
    from_date: z.string().regex(mmddyyyyRegex, "Expected MM/DD/YYYY"),
    to_date: z.string().regex(mmddyyyyRegex, "Expected MM/DD/YYYY"),
    group_size: z.number().int().min(1).max(10)
  })
  .superRefine((val, ctx) => {
    const from = parseMmDdYyyyToUtcDate(val.from_date);
    const to = parseMmDdYyyyToUtcDate(val.to_date);
    if (!(from.getTime() < to.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to_date"],
        message: "to_date must be after from_date"
      });
    }
  });

export const SearchRequestSchema = z.object({
  query: SearchQuerySchema
});

export type SearchQuery = z.infer<typeof SearchQuerySchema>;
export type SearchRequest = z.infer<typeof SearchRequestSchema>;

export type Money = {
  currency: string;
  amount: number;
};

export type HotelOffer = {
  vendorId: string;
  skiSite: number;

  hotelId: string;
  hotelName: string;
  rating?: number;

  roomId: string;
  roomName?: string;
  capacity: number;

  price: Money;

  images: string[];
};

