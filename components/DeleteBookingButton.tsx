"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Deletes a booking for THIS person only, after asking them to confirm.
 * The other person still sees the booking, and the chat messages stay.
 */
export default function DeleteBookingButton({
  bookingId,
  otherName,
  afterHref,
  variant = "button",
}: {
  bookingId: string;
  otherName: string;
  /** Where to go afterwards (used when deleting the booking you're viewing). */
  afterHref?: string;
  variant?: "button" | "icon";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/bookings/hide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingRequestId: bookingId }),
    });
    setBusy(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong. Please try again.");
      return;
    }

    setOpen(false);
    if (afterHref) router.push(afterHref);
    router.refresh();
  }

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Delete this booking"
          title="Delete this booking"
          className="w-8 h-8 rounded-full text-ink/40 hover:text-red-600 hover:bg-red-50 transition-colors flex items-center justify-center"
        >
          ✕
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-sm font-semibold text-red-600 hover:underline"
        >
          Delete this booking
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-5"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            className="bg-white rounded-kephi card-shadow p-6 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-heading font-semibold text-xl text-ink">
              Delete this booking?
            </h3>
            <p className="text-ink/70 mt-2 text-sm">
              It will disappear from your list. {otherName} will still see it,
              and your chat messages stay. This can&apos;t be undone.
            </p>
            {error && <p className="text-sm text-red-600 mt-3">{error}</p>}
            <div className="flex justify-end gap-3 mt-5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={busy}
                className="rounded-full px-5 py-2.5 font-bold text-ink border border-ink/10 hover:border-ink/30 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={busy}
                className="rounded-full px-5 py-2.5 font-bold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? "Deleting..." : "Yes, delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
