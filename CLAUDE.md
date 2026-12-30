# Kephi (kephi.uk)

UK marketplace connecting parents and event organisers with local children's entertainers ("Rover, but for entertainers"). Founder: Andreana, no coding background, learning with AI help. Explain things in plain language, one step at a time, and say what each command does before she runs it.

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 3 · Supabase (Auth, Postgres with RLS, Storage, Realtime) · Resend (email from notifications@kephi.uk) · Stripe Checkout + webhook (TEST/sandbox mode only, not Stripe Connect) · Vercel · GitHub · Namecheap (domain).
Notes: `cookies()`, `params` and `searchParams` are async. `proxy.ts` is the Supabase session-refresh middleware.

## Brand
Colours: Tangerine #F26B3A, Teal #1F9E8F, Plum #8E4585, Gold #E0A93B, Ink #262130, Cream #F7F1E7. Fonts: Fredoka (headings), Nunito (body). Logo: 8-ray starburst (public/kephi-mark*.png). Do not change the logo.

## Deploy flow
- Push to `main` on GitHub (andreana0antoniou-max/kephi) -> Vercel auto-deploys the Vercel project named **kephi**.
- Domains kephi.uk and www.kephi.uk are both attached to that project as Production. Do NOT make kephi.uk redirect to www: Stripe webhooks do not follow redirects.
- There was an old, unused Vercel project called kephi-k1ox that used to hold the domain. Ignore it.
- Env vars live in Vercel (Production) and in `.env.local` locally: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, ADMIN_EMAIL. A changed env var only takes effect on a NEW deployment (a git push), not a redeploy of old source.
- Stripe webhook: https://kephi.uk/api/webhooks/stripe, event checkout.session.completed.

## Branches
- Andreana has chosen to work directly on `main` (no branches or pull requests) to keep things simple. Do not create branches unless she asks. She can ask for one later for a big or risky change.
- Because every push to `main` goes live on kephi.uk, always run `npx tsc --noEmit` and `npm run build` first and show her `git status` before she commits.

## Hard rules
- NEVER open, print, quote or commit `.env.local` or any secret. Never paste key values into chat or code. If a secret is needed, name the variable only.
- Do not commit or push unless Andreana asks. Before any commit, show `git status` / the diff summary in plain language.
- Never delete files, run destructive git commands (reset --hard, clean, force push) or change the database without explaining and getting a yes.
- Database changes are SQL migration files in `supabase/` (`migration_00X_*.sql`, 002-008 applied, 009 (per-person booking delete, booking_hidden) added Dec 2026 and must be run in Supabase before its code works; `schema.sql` is the base). Andreana pastes them into the Supabase SQL editor by hand, so write a NEW numbered file, make it safe to re-run, and tell her to run it before the code that needs it is pushed.
- Check work before saying it is done: `npx tsc --noEmit` then `npm run build`.

## How the app works
- Public browsing; booking requires login. Two account types, parent and entertainer (role in Supabase `user_metadata`; entertainers also have a row in `entertainers`). Admin = the account whose email equals ADMIN_EMAIL; admin page is /admin/payments.
- One chat per (parent, entertainer) PAIR across all their bookings. `components/MessageThread.tsx` loads messages with `.in("booking_request_id", <all pair bookings>)` and shows each booking request as a card in the thread. `lib/threads.ts` groups bookings per person for the Booking Requests (entertainer) and My Bookings (parent) lists. `/bookings/[id]` is per booking: switcher, summary card, date offers, price, payment, notes, review.
- Unread dots: `lib/unread.ts` (per booking; a list row is unread if any booking in the pair is). Opening a chat marks all the pair's bookings read (`message_reads`).
- Emails via `lib/email.ts`; throttled via `notification_log` (`lib/notificationThrottle.ts`: 5 min per chat for messages, 30 min per liker for likes). Per-user opt-outs are `notify_*` flags in user_metadata.
- Payments: Stripe Checkout in GBP. Kephi holds the money and pays the entertainer out manually (admin "mark paid out"). Webhook sets `payment_status='paid'` from `session.metadata.booking_request_id`. Test card 4242 4242 4242 4242.
- Bookings bar (`components/BookingSwitcher.tsx`): collapsed shows the soonest upcoming booking (else the most recently passed) plus the one you're on; clicking one opens it and jumps to its card in the chat. Past-date bookings are greyed; a date proposed by the other person shows red on the button and the chat card. Each person can delete a booking just for themselves (after the date passes, or if it has no date / was declined; never while paid/pending) via `/api/bookings/hide` -> `booking_hidden`; the other person still sees it and chat messages stay. A new message from the other person un-hides it.
- Reviews exist for parent -> entertainer after a booked event.

## Test accounts (all test data, delete before launch)
"Esme" = test entertainer. "Sophia" = test parent. Admin = a separate parent-type account. Logins for GitHub, Vercel, Supabase and Stripe are separate from Kephi accounts.

## Open work / known TODO
1. Stripe end-to-end payment test not yet run (Sophia books Esme, Esme sets a price, Sophia pays, check /admin/payments and the Stripe webhook delivery shows 200).
2. Planned feature: after the event BOTH parties confirm it happened and was fine; ratings (stars + comment + optional photos) only unlock after both confirm; payout unlock tied to this. Design questions are still with Andreana, so ask before building.
3. Security: rotate the Resend API key and the Stripe webhook signing secret (both were exposed in screenshots); update Vercel and `.env.local`, then push.
4. Commission model (none taken yet; money passes through in full), cancellation/refund tiers, DBS badge, terms/privacy pages, test-data cleanup, Stripe live mode and country (Cyprus vs UK), email deliverability for hello@kephi.uk (probably missing Google Workspace MX/SPF/DKIM in Namecheap), "site feels empty" design work.
