/** Derive minimum round table radius (in metres) from seat count so chairs do not overlap. */
export function getRoundTableRadius(seats: number): number {
  const safeSeats = Math.max(1, seats);
  const derived = Math.round(((safeSeats * 0.75) / (2 * Math.PI)) * 10) / 10;
  return Math.max(0.9, derived);
}
