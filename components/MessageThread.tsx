"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Message } from "@/lib/types";
import { ThreadBooking } from "@/lib/threads";

type TimelineItem =
  | { kind: "message"; at: string; message: Message }
  | { kind: "booking"; at: string; booking: ThreadBooking };

function formatEventDate(date: string) {
  const d = new Date(`${date}T00:00:00`);
  if (isNaN(d.getTime())) return date;
  return d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

/**
 * One chat for every booking between the same parent and entertainer. Each
 * booking you can still see shows as a card at the point it was sent. Messages
 * from bookings you've deleted stay in the chat (only the card goes).
 */
export default function MessageThread({
  currentBookingId,
  bookings,
  allBookingIds,
}: {
  currentBookingId: string;
  /** Bookings this person can see (cards are drawn for these). */
  bookings: ThreadBooking[];
  /** Every booking between the pair, including ones this person deleted, so the chat stays complete. */
  allBookingIds: string[];
}) {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const jumpedRef = useRef(false);

  // A stable key for "which bookings are in this chat", so the effect below
  // only re-runs when the set of bookings actually changes.
  const idsKey = allBookingIds.join(",");

  useEffect(() => {
    const ids = idsKey.split(",");

    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id ?? null);
      if (user) {
        // Opening the chat marks every booking in it as read.
        const now = new Date().toISOString();
        supabase
          .from("message_reads")
          .upsert(
            ids.map((id) => ({
              booking_request_id: id,
              user_id: user.id,
              last_read_at: now,
            })),
            { onConflict: "booking_request_id,user_id" }
          )
          .then(() => {});
      }
    });

    supabase
      .from("messages")
      .select("*")
      .in("booking_request_id", ids)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data);
        setLoaded(true);
      });

    const channel = supabase
      .channel(`thread:${currentBookingId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `booking_request_id=in.(${ids.join(",")})`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, idsKey, currentBookingId]);

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...messages.map((m) => ({ kind: "message" as const, at: m.created_at, message: m })),
      ...bookings.map((b) => ({ kind: "booking" as const, at: b.created_at, booking: b })),
    ];
    return items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  }, [messages, bookings]);

  useEffect(() => {
    if (!loaded) return;

    // Arrived by clicking a booking at the top: take them to that booking's
    // card in the chat (once), instead of the bottom.
    if (!jumpedRef.current && window.location.hash === `#booking-${currentBookingId}`) {
      jumpedRef.current = true;
      const el = document.getElementById(`booking-card-${currentBookingId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setFlashId(currentBookingId);
        setTimeout(() => setFlashId(null), 2200);
        return;
      }
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [timeline, loaded, currentBookingId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || !userId) return;
    setSending(true);

    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingRequestId: currentBookingId, body: body.trim() }),
    });

    if (res.ok) setBody("");
    setSending(false);
  }

  return (
    <div className="flex flex-col h-[60vh] bg-white rounded-kephi card-shadow overflow-hidden">
      <div className="flex-1 overflow-y-auto p-5 space-y-3">
        {timeline.map((item) => {
          if (item.kind === "booking") {
            const b = item.booking;
            const isCurrent = b.id === currentBookingId;
            const fromMe = b.parent_id === userId;

            let box = isCurrent ? "border-tangerine/50 bg-cream/60" : "border-ink/10 bg-cream/60";
            if (b.isPast) box = "border-ink/10 bg-ink/5 opacity-60";
            if (b.proposedDate) box = "border-red-300 bg-red-50";
            const flash = flashId === b.id ? "ring-4 ring-tangerine/40" : "";

            return (
              <div key={`booking-${b.id}`} className="flex justify-center">
                <div
                  id={`booking-card-${b.id}`}
                  className={`w-full max-w-[85%] rounded-2xl border px-4 py-3 text-sm transition-shadow ${box} ${flash}`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink/50">
                    {fromMe ? "You sent a booking request" : `${b.parent_name} sent a booking request`}
                    {b.isPast ? " · past" : ""}
                  </p>
                  <p className="font-semibold text-ink mt-1">
                    {b.event_date
                      ? `Event date: ${formatEventDate(b.event_date)}`
                      : "No event date yet"}
                  </p>
                  {b.message && (
                    <p className="text-ink/80 mt-1 whitespace-pre-line">{b.message}</p>
                  )}
                  {b.proposedDate && (
                    <p className="mt-2 font-bold text-red-700">
                      New date proposed: {formatEventDate(b.proposedDate)} — waiting for your reply
                    </p>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal/10 text-teal capitalize">
                      {b.status}
                    </span>
                    {isCurrent ? (
                      <span className="text-xs text-tangerine font-semibold">This booking</span>
                    ) : (
                      <Link
                        href={`/bookings/${b.id}#booking-${b.id}`}
                        className="text-xs text-tangerine font-semibold hover:underline"
                      >
                        Open this booking &rarr;
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          }

          const m = item.message;
          const mine = m.sender_id === userId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                  mine ? "bg-tangerine text-white" : "bg-ink/5 text-ink"
                }`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
                <p
                  className={`text-[11px] mt-1 ${
                    mine ? "text-white/70" : "text-ink/40"
                  }`}
                >
                  {new Date(m.created_at).toLocaleString([], {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          );
        })}
        {messages.length === 0 && loaded && (
          <p className="text-ink/50 text-sm text-center mt-4">
            No messages yet — say hello!
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="flex gap-2 p-3 border-t border-ink/10">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 rounded-full border border-ink/10 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-tangerine"
        />
        <button
          type="submit"
          disabled={sending || !body.trim()}
          className="rounded-full px-5 py-2.5 bg-tangerine text-white font-bold hover:bg-ink transition-colors disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
