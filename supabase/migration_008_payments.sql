-- Migration: payments (hold-and-pay-out-yourself model, no Stripe Connect)
-- Run this in your Supabase project's SQL Editor.

alter table booking_requests
  add column if not exists payment_amount numeric,
  add column if not exists payment_status text not null default 'unpaid',
  -- 'unpaid' | 'pending' | 'paid' | 'paid_out'
  add column if not exists stripe_checkout_session_id text,
  add column if not exists stripe_payment_intent_id text;

-- No new RLS policies needed: entertainers already have update rights on
-- their own bookings (for setting payment_amount), and parents already
-- have update rights on their own bookings (for initiating checkout). The
-- webhook that confirms payment, and the admin "mark as paid out" action,
-- both use the service-role key server-side, which bypasses RLS entirely.
