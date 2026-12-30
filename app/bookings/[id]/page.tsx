import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import MessageThread from "@/components/MessageThread";
import BookingSwitcher from "@/components/BookingSwitcher";
import DeleteBookingButton from "@/components/DeleteBookingButton";
import { ThreadBooking } from "@/lib/threads";
import {
  canDeleteBooking,
  getHiddenBookingIds,
  isPastDate,
  pickFeatured,
  sortForSwitcher,
  todayInLondon,
} from "@/lib/bookingRules";
import ParentNoteForm from "@/components/ParentNoteForm";
import BookingOfferPanel from "@/components/BookingOfferPanel";
import ReviewForm from "@/components/ReviewForm";
import SetPriceForm from "@/components/SetPriceForm";
import PaymentPanel from "@/components/PaymentPanel";


function formatDate(date: string | null) {
  if (!date) return "No date yet";
  const d = new Date(`${date}T00:00:00`);
  if (isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

const statusStyles: Record<string, string> = {
  new: "bg-tangerine/10 text-tangerine",
  replied: "bg-plum/10 text-plum",
  booked: "bg-teal/10 text-teal",
  declined: "bg-ink/10 text-ink/60",
};

export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/bookings/${id}`)}`);

  const { data: booking } = await supabase
    .from("booking_requests")
    .select("*, entertainers(business_name, town, photo_url)")
    .eq("id", id)
    .single();

  if (!booking) notFound();

  const isParent = booking.parent_id === user.id;
  const isEntertainer = booking.entertainer_id === user.id;
  if (!isParent && !isEntertainer) notFound();

  const isBooked = booking.status === "booked";

  const { data: unavailable } = await supabase
    .from("unavailable_dates")
    .select("date")
    .eq("entertainer_id", booking.entertainer_id);

  const { data: existingReview } = await supabase
    .from("entertainer_reviews")
    .select("*")
    .eq("booking_request_id", booking.id)
    .maybeSingle();

  // Every booking between this same parent and entertainer shares one chat.
  const { data: pairBookings } = await supabase
    .from("booking_requests")
    .select(
      "id, created_at, event_date, message, status, parent_id, parent_name, payment_status"
    )
    .eq("parent_id", booking.parent_id)
    .eq("entertainer_id", booking.entertainer_id)
    .order("created_at", { ascending: true });

  const allPairBookings = pairBookings ?? [];
  const allBookingIds = allPairBookings.map((b) => b.id);

  // Bookings this person has deleted for themselves are hidden from them only.
  const hiddenIds = await getHiddenBookingIds(supabase, user.id);
  const visibleRows = allPairBookings.filter((b) => !hiddenIds.has(b.id));

  // A date the other person proposed that is still waiting for a reply.
  const { data: pendingOffers } = await supabase
    .from("booking_offers")
    .select("booking_request_id, proposed_date, proposed_by, created_at")
    .in("booking_request_id", allBookingIds)
    .eq("status", "pending")
    .neq("proposed_by", user.id)
    .order("created_at", { ascending: false });

  const proposalByBooking = new Map<string, string>();
  (pendingOffers ?? []).forEach((o) => {
    if (!proposalByBooking.has(o.booking_request_id)) {
      proposalByBooking.set(o.booking_request_id, o.proposed_date);
    }
  });

  const today = todayInLondon();
  const threadBookings: ThreadBooking[] = visibleRows.map((b) => ({
    ...b,
    isPast: isPastDate(b.event_date, today),
    deletable: canDeleteBooking(b, today),
    proposedDate: proposalByBooking.get(b.id) ?? null,
  }));

  // If they deleted this booking, send them to one they can still see.
  if (hiddenIds.has(booking.id)) {
    const fallback = pickFeatured(threadBookings);
    redirect(fallback ? `/bookings/${fallback.id}` : isParent ? "/my-bookings" : "/dashboard/requests");
  }

  const sortedBookings = sortForSwitcher(threadBookings);
  const featured = pickFeatured(threadBookings);
  const currentBooking = threadBookings.find((b) => b.id === booking.id)!;

  const otherPartyName = isParent
    ? booking.entertainers?.business_name ?? "the entertainer"
    : booking.parent_name;

  return (
    <div className="max-w-2xl mx-auto px-5 py-10">
      <Link href={isParent ? "/my-bookings" : "/dashboard/requests"} className="text-sm text-ink/60 hover:text-tangerine">
        &larr; Back
      </Link>

      <div className="mt-4 mb-6 flex items-center gap-4">
        {isParent && (
          <div className="relative w-14 h-14 rounded-full overflow-hidden bg-ink/5 flex-shrink-0">
            {booking.entertainers?.photo_url ? (
              <Image
                src={booking.entertainers.photo_url}
                alt=""
                fill
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-ink/30 font-heading text-xl">
                {otherPartyName.charAt(0)}
              </div>
            )}
          </div>
        )}
        <div>
          <h1 className="font-heading font-semibold text-2xl text-ink">
            {otherPartyName}
          </h1>
        </div>
      </div>

      {threadBookings.length > 1 && (
        <BookingSwitcher
          bookings={sortedBookings}
          currentId={booking.id}
          featuredId={featured?.id ?? null}
          otherName={otherPartyName}
        />
      )}

      <div
        className={`rounded-kephi card-shadow p-5 mb-4 border-l-4 ${
          currentBooking.proposedDate
            ? "bg-red-50 border-red-500"
            : currentBooking.isPast
            ? "bg-ink/5 border-ink/20 opacity-80"
            : "bg-white border-tangerine"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wide text-ink/50">This booking</p>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-full capitalize ${
              statusStyles[booking.status] ?? "bg-ink/10 text-ink/60"
            }`}
          >
            {currentBooking.isPast ? "Past" : booking.status}
          </span>
        </div>
        <p className="font-heading font-semibold text-xl text-ink mt-1">
          {formatDate(booking.event_date)}
        </p>
        {booking.message && (
          <p className="text-ink/70 mt-2 whitespace-pre-line">{booking.message}</p>
        )}
        <p className="text-xs text-ink/40 mt-3">
          Requested{" "}
          {new Date(booking.created_at).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
          {booking.payment_amount ? ` · £${booking.payment_amount} · ${booking.payment_status}` : ""}
        </p>
        {currentBooking.proposedDate && (
          <p className="mt-3 font-bold text-red-700 text-sm">
            New date proposed: {formatDate(currentBooking.proposedDate)} — see below to accept or decline.
          </p>
        )}
        {currentBooking.deletable && (
          <div className="mt-4 pt-3 border-t border-ink/10">
            <DeleteBookingButton
              bookingId={booking.id}
              otherName={otherPartyName}
              afterHref={(() => {
                const next = sortedBookings.find((x) => x.id !== booking.id);
                return next ? `/bookings/${next.id}` : isParent ? "/my-bookings" : "/dashboard/requests";
              })()}
            />
          </div>
        )}
      </div>

      <BookingOfferPanel
        bookingRequestId={booking.id}
        currentUserId={user.id}
        bookingStatus={booking.status}
        bookingEventDate={booking.event_date}
        unavailableDates={(unavailable ?? []).map((u) => u.date)}
      />

      {isBooked && isEntertainer && (
        <>
          <SetPriceForm bookingRequestId={booking.id} currentAmount={booking.payment_amount} />
          {booking.payment_status === "paid" && (
            <p className="text-sm text-teal font-semibold mb-4">
              ✓ Parent has paid £{booking.payment_amount}. You'll be paid out
              after the event.
            </p>
          )}
          {booking.payment_status === "paid_out" && (
            <p className="text-sm text-teal font-semibold mb-4">
              ✓ Paid out — this booking is fully settled.
            </p>
          )}
        </>
      )}

      {isBooked && isParent && booking.payment_amount && (
        <PaymentPanel
          bookingRequestId={booking.id}
          paymentAmount={booking.payment_amount}
          paymentStatus={booking.payment_status}
        />
      )}

      {isBooked && isParent && !booking.payment_amount && (
        <div className="bg-white rounded-kephi card-shadow p-5 mb-4">
          <p className="text-sm text-ink/60">
            Waiting for the entertainer to confirm the price for this
            booking — you'll be able to pay here once they have.
          </p>
        </div>
      )}

      <MessageThread
        currentBookingId={booking.id}
        bookings={threadBookings}
        allBookingIds={allBookingIds}
      />

      {/* Notes and reviews only unlock once a date's actually confirmed —
          stops anyone leaving feedback without a real booking behind it. */}
      {isEntertainer && isBooked && (
        <div className="mt-4">
          <ParentNoteForm parentId={booking.parent_id} parentName={booking.parent_name} />
        </div>
      )}

      {isParent && isBooked && (
        <div className="mt-4">
          {existingReview ? (
            <div className="bg-white rounded-kephi card-shadow p-5">
              <p className="font-semibold text-ink mb-1">
                {"★".repeat(existingReview.rating)}
                {"☆".repeat(5 - existingReview.rating)}
              </p>
              {existingReview.body && (
                <p className="text-ink/70 whitespace-pre-line">{existingReview.body}</p>
              )}
              <p className="text-xs text-ink/40 mt-2">Your review — thanks!</p>
            </div>
          ) : (
            <ReviewForm
              bookingRequestId={booking.id}
              entertainerId={booking.entertainer_id}
              parentId={user.id}
              entertainerName={otherPartyName}
            />
          )}
        </div>
      )}
    </div>
  );
}
