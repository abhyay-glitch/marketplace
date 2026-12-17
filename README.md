# Plaza marketplace

Front end: `public/` (HTML, CSS, JS). Back end: `functions/` (Cloudflare Pages Functions).
Stack: Cloudflare Pages (hosting, HTTPS, DDoS), Neon (Postgres), Clerk (sign-in), Resend (email), Cloudflare R2 (images).
Open `public/index.html` to preview in demo mode (sample listings, no sign-in).

## Launch
1. **Neon**: create a project, run `schema.sql` in the SQL editor, copy the connection string.
2. **Clerk**: create an app, copy the publishable key into `public/config.js` and the secret key for step 5.
3. **Resend**: verify your domain, create an API key.
4. **R2**: `npx wrangler r2 bucket create plaza-images`
5. **Cloudflare Pages** (not a Worker): push the *contents* of this folder to GitHub so `public/`, `functions/` and `package.json` are at the repo root.
   Dashboard: Workers & Pages > Create > **Pages** tab > Connect to Git (if you only see Workers, click "Looking to deploy Pages? Get started").
   Framework: None. Build command: `npm install` (this installs the Neon and Clerk packages). Build output directory: `public`. Root directory: empty.
   Add variables: `DATABASE_URL`, `CLERK_SECRET_KEY`, `RESEND_API_KEY`, `MAIL_FROM`, `ADMIN_EMAILS` (your email, comma-separated for more admins).
   After the first deploy: Settings > Bindings > add R2 bucket, name `BUCKET`, bucket `plaza-images`, then redeploy.
   Do not use `npx wrangler deploy` (that is for Workers). For CLI deploys use `npm run deploy`.
5b. **Auto-moderation (Workers AI)**: Settings > Bindings > Add > Workers AI, variable name `AI`, then redeploy. Without it, only the word, privacy and spam filters run (no AI text or photo check).
6. In Clerk, add your `*.pages.dev` (or custom) domain to allowed origins.

Local test: `npm install`, copy `.dev.vars.example` to `.dev.vars`, then `npm run dev`.

## Security notes
Prices are read from the database at checkout, input is validated and HTML-escaped, tokens are verified server-side, and `_headers` adds standard security headers.
Payments are not included. Add PayMongo or Stripe before taking real money.

## Who can list products
Only emails in `ADMIN_EMAILS` can add listings or upload photos (checked on the server). Everyone else can browse, sign in and order. If `ADMIN_EMAILS` is empty, nobody can add listings.
