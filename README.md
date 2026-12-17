# Plaza marketplace

Front end: `public/` (HTML, CSS, JS). Back end: `functions/` (Cloudflare Pages Functions).
Stack: Cloudflare Pages (hosting, HTTPS, DDoS), Neon (Postgres), Clerk (sign-in), Resend (email), Cloudflare R2 (images).
Open `public/index.html` to preview in demo mode (sample listings, no sign-in).

## Launch
1. **Neon**: create a project, run `schema.sql` in the SQL editor, copy the connection string.
2. **Clerk**: create an app, copy the publishable key into `public/config.js` and the secret key for step 5.
3. **Resend**: verify your domain, create an API key.
4. **R2**: `npx wrangler r2 bucket create plaza-images`
5. **Cloudflare Pages**: push this folder to GitHub, then Workers & Pages > Create > Pages > connect repo.
   Build command: (none). Output directory: `public`. Add variables: `DATABASE_URL`, `CLERK_SECRET_KEY`, `RESEND_API_KEY`, `MAIL_FROM`.
   Settings > Functions > R2 bucket binding: name `BUCKET`, bucket `plaza-images`.
6. In Clerk, add your `*.pages.dev` (or custom) domain to allowed origins.

Local test: `npm install`, copy `.dev.vars.example` to `.dev.vars`, then `npm run dev`.

## Security notes
Prices are read from the database at checkout, input is validated and HTML-escaped, tokens are verified server-side, and `_headers` adds standard security headers.
Payments are not included. Add PayMongo or Stripe before taking real money.
