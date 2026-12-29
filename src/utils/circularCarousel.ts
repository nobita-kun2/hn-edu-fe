/** Return an index in [0, count), including when navigating backwards. */
export function circularIndex(index: number, count: number): number {
  return count > 0 ? ((index % count) + count) % count : 0;
}

/** The start positions visited by repeated forward moves, including odd counts. */
export function circularStops(count: number, step: number): number[] {
  if (count <= 0 || step <= 0) return [];
  const stops: number[] = [];
  let index = 0;
  do {
    stops.push(index);
    index = circularIndex(index + step, count);
  } while (index !== 0);
  return stops;
}

/** Absolute slots keep overlapping cards stable while the track moves and resets. */
export function circularSlots(start: number, count: number, columns: number, step: number): number[] {
  if (count <= columns) return Array.from({ length: count }, (_, index) => index);
  return Array.from({ length: columns + 2 * step }, (_, index) => start - step + index);
}
