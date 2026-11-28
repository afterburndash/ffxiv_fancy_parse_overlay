/**
 * Append an item while keeping the newest `limit` entries.
 *
 * Returns a new array so Zustand state updates stay immutable. A non-positive
 * limit disables buffering and returns an empty array rather than growing
 * without bound.
 */
export function appendBounded<T>(
  items: readonly T[],
  item: T,
  limit: number,
): T[] {
  if (limit <= 0) return [];

  const retained = items.length >= limit
    ? items.slice(items.length - limit + 1)
    : items.slice();

  retained.push(item);
  return retained;
}
