# Saanjh Dry Fruit Hub

A premium dry fruits storefront built with Next.js, TypeScript, Tailwind CSS, PostgreSQL, and Prisma.

## Current milestone

The repository includes a database-backed product catalogue, responsive storefront, product details with per-pack pricing, browser-persisted cart, a protected admin catalogue, account-required checkout, Razorpay Standard Checkout integration, guest order lookup, admin fulfillment and inventory management, customer accounts with order history, and in-account, email, and SMS order notifications. Saved addresses, refunds, WhatsApp notifications, and automatic cleanup of abandoned payment reservations remain follow-on work.

## Local setup

1. Install Node.js 18.18 or newer and PostgreSQL 14 or newer.
2. Create a PostgreSQL database named `dry_fruit_hub`.
3. Copy `.env.example` to `.env` and set `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a random `SESSION_SECRET` of at least 32 characters.
4. Install packages with `npm install`.
5. Create the schema and Prisma client: `npm run db:push` (this also generates the client).
6. Add development categories/products: `npm run db:seed`.
7. Start the site with `npm run dev`, then visit `http://localhost:3000`.

The sample seed is intentionally blocked when `NODE_ENV=production`. Replace the sample catalogue with the business's own product data before launch. Seeded product photos are bundled under `public/products`; the admin form accepts externally hosted image URLs for additional catalogue items.

The supplied product-list seed is development catalogue data: it creates the 16 listed products in the six supported sizes (100g, 250g, 500g, 1kg, 2kg, and 5kg). The image provides prices per kilogram, so each size price is calculated proportionally from that rate. Retail is shown to shoppers and both retail and wholesale prices are stored on each variant. Seed stock is set to 10 units per variant because the image did not include inventory; replace it with real stock before selling.

## Checkout and Razorpay

Add your Razorpay **test-mode** Key ID, Key Secret, and a webhook secret to `.env` using the `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` names shown in `.env.example`, then restart the app. The server creates the payment order, recalculates prices from PostgreSQL, validates stock, and reserves stock before opening Checkout. A verified checkout response is checked with Razorpay; payment-captured webhooks are separately verified against the raw request body and deduplicated. Never commit actual `.env` values.

Configure a Razorpay webhook to the public HTTPS URL ending in `/api/payments/webhook`. Subscribe to `payment.captured`, `payment.failed`, `payment.authorized`, and `order.paid`. A local `localhost` URL cannot receive Razorpay webhooks directly; use a public HTTPS tunnel for local webhook testing. Keep all three Razorpay values secret. Delivery is currently free, and the checkout stores a delivery-address snapshot on the order.

## Admin

Open `/admin` and sign in with the single configured `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Admin access is not granted through customer accounts or customer email addresses; there is no admin registration flow. Customer and admin sessions are separate and mutually exclusive in a browser. The admin session is an HTTP-only, same-site cookie signed with `SESSION_SECRET`, expires after 12 hours, and is checked on server-side admin routes. Keep these values private and set a unique session secret in every environment.

Open `/admin/inventory` to update stock by product pack size. Each manual adjustment requires a reason and is recorded in the inventory movement ledger. Checkout reservations are recorded as negative movements; stock is returned if Razorpay order creation fails.

## Order notifications

Customers see order placement, payment, fulfillment, and delivery estimate updates in their account. To send matching emails, configure `RESEND_API_KEY` and a verified sender in `NOTIFICATION_FROM_EMAIL`. To send transactional SMS, configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and either `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID`. Email and SMS are attempted when a notification is created. If delivery is temporarily unavailable, pending messages can be retried with `POST /api/notifications/process` using `Authorization: Bearer $NOTIFICATION_CRON_SECRET`. For Vercel's scheduled request, set `CRON_SECRET`; Twilio trial accounts can only send to verified recipient numbers.

## Customer accounts and orders

Open `/account` to register with an email and a password of at least 10 characters, sign in to an existing customer account, or continue with Google. Google sign-in requires an OAuth client ID and secret. Add `http://localhost:3000/api/auth/google/callback` as an authorized redirect URI for local development, and set `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, and `AUTH_GOOGLE_REDIRECT_URI` in `.env`. For deployment, register the production callback URL separately and set that URL in the production environment.

Passwords are stored as scrypt hashes and customer sessions use a signed, HTTP-only cookie. Checkout requires an authenticated account, and the checkout email must match the signed-in account. Signed-in orders appear at `/account`; guest order lookup remains available from `/orders` for orders placed before this requirement.

## Data model

`Product` belongs to a `Category`; each product has `Variant` rows with a weight in grams, independent INR price, and stock count. The database stores prices as PostgreSQL decimals. The browser cart stores only a shopping convenience snapshot; checkout reloads variants and prices from PostgreSQL and calculates the payable amount on the server.

See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel environment setup, migration rollout, and release smoke checks. GitHub Actions runs the unit tests, lint, type check, and production build on pushes and pull requests to `main`.
