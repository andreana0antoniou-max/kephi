import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const { bookingRequestId } = await request.json();
  if (!bookingRequestId) {
    return NextResponse.json({ error: "Missing bookingRequestId" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("booking_requests")
    .update({ payment_status: "paid_out" })
    .eq("id", bookingRequestId)
    .eq("payment_status", "paid"); // only ever move forward from paid, never overwrite unpaid

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
