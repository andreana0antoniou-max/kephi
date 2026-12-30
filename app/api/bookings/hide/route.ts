import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { canDeleteBooking } from "@/lib/bookingRules";

/**
 * "Delete" a booking for the logged-in person only. Nothing is removed from
 * the database: it is just hidden for them. The other person still sees it,
 * and the chat messages stay.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }

  const { bookingRequestId } = await request.json();
  if (!bookingRequestId) {
    return NextResponse.json({ error: "Missing booking" }, { status: 400 });
  }

  // RLS only lets participants read their own bookings.
  const { data: booking } = await supabase
    .from("booking_requests")
    .select("id, parent_id, entertainer_id, event_date, status, payment_status")
    .eq("id", bookingRequestId)
    .maybeSingle();

  if (!booking || (booking.parent_id !== user.id && booking.entertainer_id !== user.id)) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  if (!canDeleteBooking(booking)) {
    return NextResponse.json(
      { error: "This booking can't be deleted yet." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("booking_hidden")
    .upsert(
      { booking_request_id: booking.id, user_id: user.id },
      { onConflict: "booking_request_id,user_id", ignoreDuplicates: true }
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
