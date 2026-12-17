# Plaza marketplace

Front end: `public/` (HTML, CSS, JS). Back end: `functions/` (Cloudflare Pages Functions).
Stack (all free tiers, no R2, no Clerk, no Neon): **Cloudflare Pages** (hosting, HTTPS, DDoS), **Supabase** (database, sign-in, photo storage), **Resend** (order emails).
Open `public/index.html` to preview in demo mode (sample listings, no sign-in).

## Launch
1. **Supabase**: create a project. SQL Editor > paste `schema.sql` > Run. (Creates tables, locks them with Row Level Security, and creates the `photos` bucket.)
2. **Supabase keys**: Project Settings > API Keys. Put the Project URL and the *publishable* (anon) key in `public/config.js`. Keep the *secret* (service_role) key for step 4.
3. **Supabase sign-in emails**: Authentication > Providers > Email. For testing, turn off "Confirm email". For real use, set up custom SMTP (Resend works) because the built-in sender is heavily rate-limited.
4. **Cloudflare Pages** (Pages, not Worker): push the *contents* of this folder to GitHub (`public/`, `functions/`, `package.json` at the root). Framework: None. Build command: `npm install`. Build output directory: `public`.
   Secrets (Settings > Variables and Secrets): `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (the secret key), `RESEND_API_KEY`, `MAIL_FROM`, `ADMIN_EMAILS` (your email).
   Bindings: add Workers AI, variable name `AI` (for the automatic content check). Redeploy.
5. **Supabase URL settings**: Authentication > URL Configuration: set Site URL to your `...pages.dev` address.

Local test: `npm install`, copy `.dev.vars.example` to `.dev.vars`, then `npm run dev`.

## Who can list products
Only emails in `ADMIN_EMAILS` (verified) can add listings or upload photos, checked on the server. Everyone else can browse, sign in and order.

## Security notes
The secret key lives only in Cloudflare secrets. Tables have Row Level Security on with no public policies. Prices are read from the database at checkout. Listings and photos are checked automatically. Payments are not included.
