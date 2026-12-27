/**
 * A "chat" in Kephi is one conversation per parent + entertainer pair, no
 * matter how many separate bookings they have made. These helpers group a
 * list of booking requests (newest first) into one entry per other person.
 */
export type ThreadGroup<T extends { id: string }> = {
  /** The other person's id (parent_id or entertainer_id). */
  counterpartId: string;
  /** The most recent booking — the one the list row links to. */
  latest: T;
  /** Every booking between the pair, newest first. */
  bookings: T[];
};

export function groupByCounterpart<T extends { id: string }>(
  bookingsNewestFirst: T[],
  counterpartKey: keyof T
): ThreadGroup<T>[] {
  const groups = new Map<string, ThreadGroup<T>>();

  for (const b of bookingsNewestFirst) {
    const key = String(b[counterpartKey]);
    const existing = groups.get(key);
    if (existing) {
      existing.bookings.push(b);
    } else {
      groups.set(key, { counterpartId: key, latest: b, bookings: [b] });
    }
  }

  // Map keeps insertion order, and bookings came in newest first, so the
  // groups are already ordered by most recent activity.
  return Array.from(groups.values());
}
