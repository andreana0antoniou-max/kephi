import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import MarkPaidOutButton from "@/components/MarkPaidOutButton";

export default async function AdminPaymentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    redirect("/");
  }

  const { data: bookings } = await supabase
    .from("booking_requests")
    .select("*, entertainers(business_name, contact_email)")
    .in("payment_status", ["paid", "paid_out"])
    .order("created_at", { ascending: false });

  return (
    <div className="max-w-3xl mx-auto px-5 py-12">
      <h1 className="font-heading font-semibold text-2xl text-ink mb-1">
        Payments
      </h1>
      <p className="text-ink/60 mb-8">
        Bookings that have been paid. Once you've sent the entertainer their
        share by bank transfer, mark it as paid out — this doesn't move any
        money itself, it's just your record.
      </p>

      {bookings && bookings.length > 0 ? (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.id} className="bg-white rounded-kephi card-shadow p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-heading font-semibold text-ink">
                    {b.entertainers?.business_name ?? "Entertainer"}
                  </p>
                  <p className="text-sm text-ink/60">
                    Parent: {b.parent_name} ({b.parent_email})
                  </p>
                  {b.entertainers?.contact_email && (
                    <p className="text-sm text-ink/60">
                      Pay to: {b.entertainers.contact_email}
                    </p>
                  )}
                  <p className="text-sm text-ink/60 mt-1">
                    Event date: {b.event_date ?? "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-heading font-semibold text-lg text-ink">
                    £{b.payment_amount}
                  </p>
                  {b.payment_status === "paid" ? (
                    <div className="mt-2">
                      <MarkPaidOutButton bookingRequestId={b.id} />
                    </div>
                  ) : (
                    <span className="inline-block mt-2 text-xs font-bold px-2.5 py-1 rounded-full bg-teal/10 text-teal">
                      Paid out
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-ink/60">No paid bookings yet.</p>
      )}
    </div>
  );
}
