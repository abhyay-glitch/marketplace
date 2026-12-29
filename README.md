# Marketplace Plaza marketplace

Front end: `public/` (HTML, CSS, JS). Back end: `functions/` (Cloudflare Pages Functions). Database, sign-in and photos: Supabase. Email: Resend.

**Start here: `GO-LIVE.md`** (update, test, publish, and run the store).

Quick facts:
- Run `schema.sql` in Supabase SQL Editor (safe to run again).
- Build command `npm install`, output directory `public`.
- Secrets in Cloudflare: SUPABASE_URL, SUPABASE_SERVICE_KEY, RESEND_API_KEY, MAIL_FROM, ADMIN_EMAILS, PAY_* (GCash and bank details). Binding: Workers AI as `AI`.
- Put your Supabase Project URL and publishable key in `public/config.js`. Never put the secret key there.
- Local test: `npm install`, copy `.dev.vars.example` to `.dev.vars`, `npm run dev`.

Brand files (logo, profile picture, cover) are in `brand/` and are not deployed.

## Payments, delivery and receipts
Customers choose Pickup, Meetup, Digital delivery or Courier (arranged in chat). They pay by GCash, Maya or bank transfer and can upload a screenshot of the receipt (kept in a private bucket; you open it from Admin > Orders through a link that expires in 5 minutes) or type the reference number.
Secrets: PAY_GCASH_NAME, PAY_GCASH_NUMBER, PAY_MAYA_NAME, PAY_MAYA_NUMBER, PAY_BANK_NAME, PAY_BANK_ACCOUNT_NAME, PAY_BANK_ACCOUNT_NUMBER (add only what you use).

## Search engines
Every product has a real page at /p/ID with its own title, description, photo and structured data. /sitemap.xml and /robots.txt are generated automatically. Legal pages: privacy.html, terms.html, returns.html (templates: fill in the [brackets]).

## Selling and buying (v2)
Anyone with an account can open a shop (My shop > Shop profile), add listings, manage them (edit, mark sold, hide, delete) and handle their sales. Each order belongs to one seller, so a cart with items from several sellers becomes one order per seller, each paid directly to that seller. Chats are private between a buyer and a seller. The admin (see `admins` table or ADMIN_EMAILS) can remove listings and reviews and suspend shops. Open Admin > Setup check any time something does not work.
