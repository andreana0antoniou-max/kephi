"use client";

import { useState } from "react";
import Link from "next/link";
import { ThreadBooking } from "@/lib/threads";
import DeleteBookingButton from "@/components/DeleteBookingButton";

function formatDate(date: string | null) {
  if (!date) return "No date yet";
  const d = new Date(`${date}T00:00:00`);
  if (isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * The bookings bar at the top of a booking page. Collapsed it shows one
 * booking (the soonest upcoming one, else the most recent past one) plus the
 * one you're on; "Show all" unfolds the rest. Clicking a booking opens it and
 * jumps to where it sits in the chat.
 */
export default function BookingSwitcher({
  bookings,
  currentId,
  featuredId,
  otherName,
}: {
  /** Already sorted: upcoming, then no date, then past. */
  bookings: ThreadBooking[];
  currentId: string;
  featuredId: string | null;
  otherName: string;
}) {
  const [expanded, setExpanded] = useState(false);

  const shown = expanded
    ? bookings
    : bookings.filter((b) => b.id === featuredId || b.id === currentId);
  const hiddenCount = bookings.length - shown.length;
  const hiddenHasProposal = bookings.some(
    (b) => b.proposedDate && !shown.some((s) => s.id === b.id)
  );

  function jumpToCard(id: string) {
    const el = document.getElementById(`booking-card-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // After deleting the booking you're on, go to another one if there is one.
  function afterDeleteHref(deletedId: string) {
    const next = bookings.find((b) => b.id !== deletedId);
    return next ? `/bookings/${next.id}` : "/";
  }

  return (
    <div className="mb-4">
      <p className="text-xs font-bold uppercase tracking-wide text-ink/50 mb-2">
        Your bookings with {otherName}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {shown.map((b) => {
          const isCurrent = b.id === currentId;
          let style = "bg-white text-ink border-ink/10 hover:border-tangerine";
          if (b.proposedDate) {
            style = "bg-red-50 text-red-700 border-red-300 hover:border-red-500";
          }
          if (b.isPast) {
            style = "bg-ink/5 text-ink/40 border-transparent hover:text-ink/60";
          }
          if (isCurrent) {
            style = b.proposedDate
              ? "bg-red-600 text-white border-red-600"
              : b.isPast
              ? "bg-ink/60 text-white border-ink/60"
              : "bg-ink text-cream border-ink";
          }

          return (
            <div key={b.id} className="flex items-center">
              <Link
                href={`/bookings/${b.id}#booking-${b.id}`}
                onClick={(e) => {
                  if (isCurrent) {
                    e.preventDefault();
                    jumpToCard(b.id);
                  }
                }}
                className={`rounded-full px-4 py-2 text-sm font-semibold border transition-colors ${style}`}
              >
                {formatDate(b.event_date)}
                <span className="ml-2 text-xs font-bold capitalize opacity-70">
                  {b.isPast ? "past" : b.status}
                </span>
                {b.proposedDate && (
                  <span className="ml-2 text-xs font-bold">• new date proposed</span>
                )}
              </Link>
              {expanded && b.deletable && (
                <DeleteBookingButton
                  bookingId={b.id}
                  otherName={otherName}
                  variant="icon"
                  afterHref={isCurrent ? afterDeleteHref(b.id) : undefined}
                />
              )}
            </div>
          );
        })}

        {(hiddenCount > 0 || expanded) && bookings.length > 1 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`rounded-full px-4 py-2 text-sm font-semibold border ${
              hiddenHasProposal && !expanded
                ? "border-red-300 text-red-700 bg-red-50"
                : "border-ink/10 text-ink/70 hover:border-tangerine bg-white"
            }`}
          >
            {expanded
              ? "Show fewer"
              : `Show all (${bookings.length})${hiddenHasProposal ? " • new date proposed" : ""}`}
          </button>
        )}
      </div>
    </div>
  );
}
