/** Integer VND only. A fractional quote needs an explicit rounding policy from the server. */
export const bookingDurations: readonly number[] = [60, 90, 120, 150];

export function bookingQuote(rate: number, minutes: number) {
  if (!Number.isSafeInteger(rate) || rate <= 0 || !bookingDurations.includes(minutes)) return;
  const total = rate * (minutes / 60);
  return Number.isSafeInteger(total) ? total : undefined;
}
