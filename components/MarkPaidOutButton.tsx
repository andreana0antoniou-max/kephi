"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MarkPaidOutButton({ bookingRequestId }: { bookingRequestId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    await fetch("/api/admin/mark-paid-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingRequestId }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className="rounded-full px-4 py-2 bg-ink text-cream text-sm font-semibold hover:bg-tangerine transition-colors disabled:opacity-60"
    >
      {loading ? "Marking..." : "Mark as paid out"}
    </button>
  );
}
