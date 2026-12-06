import { t } from "elysia";
import { badRequest } from "./errors";

export const MAX_RANGE_DAYS = 92;
const day = t.Optional(t.String({ pattern: "^\\d{4}-\\d{2}-\\d{2}$" }));

// Query fields shared by the lists filtered by day (inclusive, store TZ).
export const dayRangeQuery = { from: day, to: day };

export type DayRange = { from: string; to: string };

// Fills a missing end with the other one (or today) and rejects inverted or
// over-long ranges, so a list is never silently cut short.
export function dayRange(
  query: { from?: string; to?: string },
  fallbackToToday: boolean,
): DayRange | undefined {
  if (!query.from && !query.to && !fallbackToToday) return undefined;
  const today = new Date().toLocaleDateString("en-CA");
  const from = query.from ?? query.to ?? today;
  const to = query.to ?? query.from ?? today;
  if (from > to) throw badRequest("La fecha inicial es posterior a la final");
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  if (days > MAX_RANGE_DAYS)
    throw badRequest(`Elige un rango de hasta ${MAX_RANGE_DAYS} días`);
  return { from, to };
}
