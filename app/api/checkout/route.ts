import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";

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
    return NextResponse.json({ error: "Missing bookingRequestId" }, { status: 400 });
  }

  const { data: booking } = await supabase
    .from("booking_requests")
    .select("*, entertainers(business_name)")
    .eq("id", bookingRequestId)
    .single();

  if (!booking || booking.parent_id !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!booking.payment_amount || booking.payment_amount <= 0) {
    return NextResponse.json({ error: "No price set yet" }, { status: 400 });
  }

  if (booking.payment_status === "paid" || booking.payment_status === "paid_out") {
    return NextResponse.json({ error: "Already paid" }, { status: 400 });
  }

  const entertainerName =
    (booking.entertainers as unknown as { business_name: string } | null)?.business_name ??
    "your entertainer";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "gbp",
          unit_amount: Math.round(Number(booking.payment_amount) * 100),
          product_data: {
            name: `Kephi booking — ${entertainerName}`,
            description: booking.event_date ? `Event date: ${booking.event_date}` : undefined,
          },
        },
        quantity: 1,
      },
    ],
    customer_email: booking.parent_email,
    metadata: { booking_request_id: bookingRequestId },
    success_url: `https://kephi.uk/bookings/${bookingRequestId}?payment=success`,
    cancel_url: `https://kephi.uk/bookings/${bookingRequestId}?payment=cancelled`,
  });

  await supabase
    .from("booking_requests")
    .update({
      payment_status: "pending",
      stripe_checkout_session_id: session.id,
    })
    .eq("id", bookingRequestId);

  return NextResponse.json({ url: session.url });
}
