"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SetPriceForm({
  bookingRequestId,
  currentAmount,
}: {
  bookingRequestId: string;
  currentAmount: number | null;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [amount, setAmount] = useState(currentAmount?.toString() ?? "");
  const [editing, setEditing] = useState(!currentAmount);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) return;
    setSaving(true);

    await supabase
      .from("booking_requests")
      .update({ payment_amount: value })
      .eq("id", bookingRequestId);

    setSaving(false);
    setEditing(false);
    router.refresh();
  }

  if (!editing && currentAmount) {
    return (
      <div className="bg-white rounded-kephi card-shadow p-5 mb-4 flex items-center justify-between">
        <p className="text-ink">
          Price set at <span className="font-semibold">£{currentAmount}</span>
        </p>
        <button
          onClick={() => setEditing(true)}
          className="text-sm font-semibold text-tangerine hover:text-ink"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-kephi card-shadow p-5 mb-4 space-y-3">
      <p className="font-semibold text-ink">Set the price for this booking</p>
      <p className="text-sm text-ink/60">
        Once you set this, the parent can pay through Kephi to lock the
        booking in. Kephi holds the payment and it's paid out to you once
        the event's done.
      </p>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/50">£</span>
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="150"
            className="w-full rounded-full border border-ink/10 pl-8 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-tangerine"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-full px-5 py-2.5 bg-tangerine text-white font-bold hover:bg-ink transition-colors disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save price"}
        </button>
      </div>
    </form>
  );
}
