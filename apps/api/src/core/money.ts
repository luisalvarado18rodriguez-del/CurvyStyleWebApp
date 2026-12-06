// Money is stored as numeric(12,2) and read as a JS number; sums are done in
// integer cents so 0.1 + 0.2 never leaves a stray fraction.
export const toCents = (amount: number): number => Math.round(amount * 100);
export const fromCents = (cents: number): number => cents / 100;
