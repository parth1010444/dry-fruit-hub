# Saanjh Dry Fruit Hub

A premium dry fruits storefront built with Next.js, TypeScript, Tailwind CSS, PostgreSQL, and Prisma.

## Current milestone

The repository includes a database-backed product catalogue, responsive storefront, product details with per-pack pricing, browser-persisted cart, and a protected admin catalogue for adding products and adjusting visibility. Checkout, customer accounts, payments, order management, and notifications are planned follow-on phases.

## Local setup

1. Install Node.js 18.18 or newer and PostgreSQL 14 or newer.
2. Create a PostgreSQL database named `dry_fruit_hub`.
3. Copy `.env.example` to `.env` and set `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a random `SESSION_SECRET` of at least 32 characters.
4. Install packages with `npm install`.
5. Create the schema and Prisma client: `npm run db:push` (this also generates the client).
6. Add development categories/products: `npm run db:seed`.
7. Start the site with `npm run dev`, then visit `http://localhost:3000`.

The sample seed is intentionally blocked when `NODE_ENV=production`. Replace the sample catalogue with the business's own product data before launch. Product images use remote image URLs; the admin currently accepts externally hosted image URLs.

## Admin

Open `/admin` and sign in with the configured `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The session is an HTTP-only, same-site cookie signed with `SESSION_SECRET`, expires after 12 hours, and is checked on server-side admin routes. Keep these values private and set a unique session secret in every environment.

## Data model

`Product` belongs to a `Category`; each product has `Variant` rows with a weight in grams, independent INR price, and stock count. The database stores prices as PostgreSQL decimals. The browser cart stores only a shopping convenience snapshot; any future checkout must reload variants and prices from PostgreSQL and calculate the payable amount on the server.
