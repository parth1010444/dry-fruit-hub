# Deployment readiness

This app runs as a Node.js Next.js server on Node.js 22 and uses PostgreSQL. Vercel detects the Next.js app; `vercel.json` runs Prisma migrations before the production build and schedules a daily retry for pending notification delivery. Keep all secrets in Vercel's server environment, never in client-prefixed variables.

## Production setup

1. Install the Neon PostgreSQL integration from the Vercel Marketplace and connect it to the project. The integration provides pooled `DATABASE_URL` for application traffic and direct `DATABASE_URL_UNPOOLED` for migrations. Enable Preview branching if you want each preview deployment to use an isolated database branch.
2. Set `ADMIN_EMAIL`, a strong `ADMIN_PASSWORD`, and a unique `SESSION_SECRET` with at least 32 characters.
3. Add the Razorpay production key ID, key secret, and webhook secret. Configure the Razorpay webhook to the deployed HTTPS URL `/api/payments/webhook` and subscribe to the events listed in the README.
4. Add the Google OAuth production client settings if Google sign-in will be offered.
5. Add Resend sender credentials and/or Twilio credentials to enable transactional notifications. Set Vercel's `CRON_SECRET` to a unique value of at least 32 characters; Vercel sends it as the bearer token for the scheduled request. The Hobby schedule runs once daily; configure a separate scheduler if you need faster retries.
6. Vercel installs dependencies, regenerates Prisma Client, applies migrations using `DATABASE_URL_UNPOOLED`, then runs `npm run build` according to `vercel.json`. Confirm the integration connected the right Neon branch to Production and Preview before deploying.
7. Run a production smoke check for storefront browsing, customer sign-in, checkout in Razorpay test mode, webhook confirmation, admin authorization, order status updates, and notification delivery before switching Razorpay to live mode.

## Database migrations

The committed Prisma migration is the schema baseline for a new production database. Use `npm run db:migrate:deploy` for production. `npm run db:push` remains convenient for local development; do not use it as the production schema rollout process.

For an existing production database created with `db:push`, take a backup and baseline its existing schema with Prisma's migration resolution workflow before applying future migrations. Do not run the initial migration against tables that already exist.

## Environment variables

Copy the names from `.env.example` into the host's environment settings. Use distinct secrets for development and production. Google OAuth, email, SMS, and payment features require their respective provider credentials; the app can build without those optional providers, but their live flows cannot be fully verified until configured.
