import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getUnreadBookingIds } from "@/lib/unread";
import { BookingRequest } from "@/lib/types";
import { groupByCounterpart } from "@/lib/threads";
import { getHiddenBookingIds } from "@/lib/bookingRules";

export default async function RequestsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: requests } = await supabase
    .from("booking_requests")
    .select("*")
    .eq("entertainer_id", user.id)
    .order("created_at", { ascending: false });

  // Requests this entertainer deleted for themselves don't show up here.
  const hidden = await getHiddenBookingIds(supabase, user.id);
  const visibleRequests = (requests ?? []).filter((r) => !hidden.has(r.id));

  const unread = await getUnreadBookingIds(
    supabase,
    user.id,
    visibleRequests.map((r) => r.id)
  );

  // One row per parent, however many requests they have sent you.
  const groups = groupByCounterpart(visibleRequests as BookingRequest[], "parent_id");

  return (
    <div className="max-w-2xl mx-auto px-5 py-12">
      <h1 className="font-heading font-semibold text-2xl text-ink mb-1">
        Booking requests
      </h1>
      <p className="text-ink/60 mb-8">
        Parents and organisers who've reached out about your act. Reply to
        them right here — keeping it in Kephi means there's always a record
        of the conversation.
      </p>

      {groups.length > 0 ? (
        <div className="space-y-4">
          {groups.map((g) => {
            const r = g.latest;
            const hasUnread = g.bookings.some((b) => unread.has(b.id));
            return (
            <Link
              key={g.counterpartId}
              href={`/bookings/${r.id}`}
              className="block bg-white rounded-kephi card-shadow p-5 hover:-translate-y-0.5 transition-transform"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-ink flex items-center gap-2">
                  {r.parent_name}
                  {hasUnread && (
                    <span className="w-2 h-2 rounded-full bg-tangerine" />
                  )}
                </h3>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-teal/10 text-teal capitalize">
                  {r.status}
                </span>
              </div>
              {r.event_date && (
                <p className="text-sm text-ink/60 mt-1">
                  Latest event date: {r.event_date}
                </p>
              )}
              {r.message && (
                <p className="text-ink/80 mt-3 whitespace-pre-line line-clamp-2">
                  {r.message}
                </p>
              )}
              <p className="text-tangerine text-sm font-semibold mt-3">
                Open conversation
                {g.bookings.length > 1 ? ` · ${g.bookings.length} requests` : ""} &rarr;
              </p>
            </Link>
            );
          })}
        </div>
      ) : (
        <p className="text-ink/60">No booking requests yet.</p>
      )}
    </div>
  );
}
