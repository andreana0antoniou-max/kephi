"use client";

import { useState } from "react";

export default function PaymentPanel({
  bookingRequestId,
  paymentAmount,
  paymentStatus,
}: {
  bookingRequestId: string;
  paymentAmount: number;
  paymentStatus: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePay() {
    setLoading(true);
    setError(null);

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingRequestId }),
    });
    const data = await res.json();

    if (!res.ok || !data.url) {
      setError(data.error ?? "Something went wrong — please try again.");
      setLoading(false);
      return;
    }

    window.location.href = data.url;
  }

  if (paymentStatus === "paid" || paymentStatus === "paid_out") {
    return (
      <div className="bg-teal/10 rounded-kephi p-5 mb-4">
        <p className="font-semibold text-teal">
          ✓ Paid — £{paymentAmount}
        </p>
        <p className="text-sm text-ink/60 mt-1">
          Kephi is holding this and it'll be paid to the entertainer after
          the event.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-kephi card-shadow p-5 mb-4">
      <p className="font-semibold text-ink mb-1">
        Pay £{paymentAmount} to confirm your booking
      </p>
      <p className="text-sm text-ink/60 mb-3">
        Kephi holds this securely until after your event, then pays the
        entertainer.
      </p>
      <button
        onClick={handlePay}
        disabled={loading}
        className="rounded-full px-6 py-3 bg-tangerine text-white font-bold hover:bg-ink transition-colors disabled:opacity-60"
      >
        {loading ? "Redirecting to payment..." : `Pay £${paymentAmount}`}
      </button>
      {error && <p className="text-plum text-sm font-semibold mt-2">{error}</p>}
    </div>
  );
}
