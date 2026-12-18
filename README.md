# Plaza marketplace

Front end: `public/` (HTML, CSS, JS). Back end: `functions/` (Cloudflare Pages Functions).
Stack (all free tiers, no R2, no Clerk, no Neon): **Cloudflare Pages** (hosting, HTTPS, DDoS), **Supabase** (database, sign-in, photo storage), **Resend** (order emails).
Open `public/index.html` to preview in demo mode (sample listings, no sign-in).

## Launch
1. **Supabase**: create a project. SQL Editor > paste `schema.sql` > Run. (If you already created the tables earlier, run `migration-listings.sql` and `migration-payments-messages.sql` instead.) (Creates tables, locks them with Row Level Security, and creates the `photos` bucket.)
2. **Supabase keys**: Project Settings > API Keys. Put the Project URL and the *publishable* (anon) key in `public/config.js`. Keep the *secret* (service_role) key for step 4.
3. **Emails (sign-up confirmation and forgot password)**: Supabase's built-in sender only allows a few emails per hour, so connect Resend:
   Resend: verify your domain, create an API key. Supabase: Project Settings > Authentication > SMTP Settings > Enable custom SMTP.
   Host `smtp.resend.com`, port `465`, username `resend`, password = your Resend API key, sender email = an address on your verified domain.
   Then Authentication > URL Configuration: Site URL = your `...pages.dev` address, and add the same address (with `/**` at the end) to Redirect URLs. This is required for the reset-password link to work.
   Optional: edit the wording in Authentication > Email Templates (Confirm signup, Reset password).
4. **Cloudflare Pages** (Pages, not Worker): push the *contents* of this folder to GitHub (`public/`, `functions/`, `package.json` at the root). Framework: None. Build command: `npm install`. Build output directory: `public`.
   Secrets (Settings > Variables and Secrets): `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (the secret key), `RESEND_API_KEY`, `MAIL_FROM`, `ADMIN_EMAILS` (your email).
   Bindings: add Workers AI, variable name `AI` (for the automatic content check). Redeploy.

Local test: `npm install`, copy `.dev.vars.example` to `.dev.vars`, then `npm run dev`.

## Who can list products
Only emails in `ADMIN_EMAILS` (verified) can add listings or upload photos, checked on the server. Everyone else can browse, sign in and order.

## Security notes
The secret key lives only in Cloudflare secrets. Tables have Row Level Security on with no public policies. Prices are read from the database at checkout. Listings and photos are checked automatically. Payments are not included.

## Emails
Sign-up confirmation and forgot-password emails come from Supabase (sent through your Resend SMTP). Order confirmations go to the buyer and a "New order" alert goes to the first email in `ADMIN_EMAILS` (sent by the server through Resend).

## Listings
Each listing has a category and sub-category, optional brand, color, size(s) and condition (the fields shown depend on the category), a country and optional city, and up to 10 photos. If you type several sizes separated by commas (for example `S, M, L`), the buyer must choose one before adding to the cart.

## If the AI check is down
If Workers AI errors out, listings and photos still go through the word, privacy and spam filters. To block uploads whenever the AI check cannot run, add the variable `AI_STRICT` = `1`.

## Payments (GCash and bank) and messages
Customers pay you directly. Add your details ONLY as Cloudflare **Secrets** (Settings > Variables and Secrets), never in GitHub, `config.js` or the database:
`PAY_GCASH_NAME`, `PAY_GCASH_NUMBER`, `PAY_BANK_NAME`, `PAY_BANK_ACCOUNT_NAME`, `PAY_BANK_ACCOUNT_NUMBER` (add only the ones you use), then redeploy.
Flow: the customer places an order, sees the payment details only on their own screen and in their own confirmation email, pays, and enters the reference number. You get an email, check your GCash or bank app, then open Admin > Orders and tap Mark paid (the customer is emailed). Orders outside the Philippines get a message instead of GCash/bank details.
Customers can write to you with the Messages button (or Message seller on a product). You are emailed, and replies are sent from Admin > Messages.
