import { SupabaseClient } from "@supabase/supabase-js";
import type { ThreadBooking } from "@/lib/threads";

/** Today's date in the UK as YYYY-MM-DD, so "the day has passed" means UK time. */
export function todayInLondon(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
}

/** An event is "past" once its whole day is over (today itself is not past). */
export function isPastDate(eventDate: string | null, today: string = todayInLondon()): boolean {
  return !!eventDate && eventDate < today;
}

/**
 * Who may delete a booking (just for themselves):
 *  - nothing while money is held or being paid (pending / paid) — only once
 *    it's unpaid again or fully paid out;
 *  - otherwise: the event date has passed, or it never had a date, or it was declined.
 */
export function canDeleteBooking(
  b: { event_date: string | null; status: string; payment_status?: string | null },
  today: string = todayInLondon()
): boolean {
  if (b.payment_status === "pending" || b.payment_status === "paid") return false;
  if (b.status === "declined") return true;
  if (!b.event_date) return true;
  return isPastDate(b.event_date, today);
}

/** The booking ids this user has deleted for themselves. */
export async function getHiddenBookingIds(
  supabase: SupabaseClient,
  userId: string
): Promise<Set<string>> {
  const { data } = await supabase
    .from("booking_hidden")
    .select("booking_request_id")
    .eq("user_id", userId);
  return new Set((data ?? []).map((r) => r.booking_request_id as string));
}

/**
 * Order for the bookings bar: upcoming dates soonest first, then requests with
 * no date yet (newest first), then past ones (most recently passed first).
 */
export function sortForSwitcher(bookings: ThreadBooking[]): ThreadBooking[] {
  const upcoming = bookings
    .filter((b) => b.event_date && !b.isPast)
    .sort((a, b) => (a.event_date! < b.event_date! ? -1 : 1));
  const undated = bookings
    .filter((b) => !b.event_date)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const past = bookings
    .filter((b) => b.event_date && b.isPast)
    .sort((a, b) => (a.event_date! < b.event_date! ? 1 : -1));
  return [...upcoming, ...undated, ...past];
}

/** The one booking the collapsed bar shows: first of the sorted list. */
export function pickFeatured(bookings: ThreadBooking[]): ThreadBooking | null {
  return sortForSwitcher(bookings)[0] ?? null;
}
