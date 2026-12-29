# Marketplace Plaza: go-public guide (step by step)

Do the steps in order. Tick each one. Total time: about 2 to 3 hours, plus waiting for DNS and registrations.

## PART A. Update the site (30 minutes)
1. Unzip `plaza-marketplace.zip`.
2. In GitHub, upload and REPLACE: the whole `functions/` folder, the whole `public/` folder, `schema.sql`, `README.md`, `GO-LIVE.md`. Do NOT overwrite `public/config.js`: it holds your Supabase keys. If you did overwrite it, paste your Project URL and publishable key back in.
3. Delete from GitHub (old, no longer used): `migration-listings.sql`, `migration-payments-messages.sql`.
4. Supabase > SQL Editor > paste ALL of `schema.sql` > Run. It is safe to run again. It creates the messages, reviews and feedback tables and speeds up the database.
5. Wait for the Cloudflare deploy to turn green (Deployments).
6. Open your site, sign in with your admin Gmail, then Account > Admin > **Setup check**. Every line should show a tick. Fix any cross: the message says what to do. This also explains any "could not send" problem.

## PART B. Test everything like a customer (30 minutes)
Use a second email (for example another Gmail) in a private browser window.
- [ ] Create account, confirm email, sign in, sign out, "Forgot password".
- [ ] As owner: Add listing with 3+ photos, brand, color, sizes. It appears on the home page.
- [ ] As customer: open the item, tap Message seller, send a message. As owner: Messages shows the chat, reply. Customer receives the reply.
- [ ] Customer: add to cart (choose a size), Place order. GCash and bank details appear. Enter a reference number.
- [ ] Owner: Admin > Orders: you see the reference. Check your REAL GCash or bank app. Tap Mark paid, then Shipped.
- [ ] Customer: My orders shows the progress. Write a review. It shows on the item page.
- [ ] Open the site on a phone. Try Home, Messages, Cart, Account tabs and the back arrow.
- [ ] Send feedback from the footer. Read it in Admin > Feedback.
Delete the test listings, orders and messages afterwards (Supabase > Table Editor).

## PART C. Make it a real, public, trusted store
### 1. Your own domain (about 30 minutes + waiting)
1. Buy a domain (Cloudflare Registrar, Namecheap, or a .ph domain). Short, easy to say, e.g. yourbrand.com.
2. Cloudflare > Workers & Pages > your Pages project > Custom domains > Set up a domain > enter it. Follow the DNS steps (if the domain is on Cloudflare it is automatic).
3. Wait until the status is Active. HTTPS is automatic.
4. Cloudflare > your domain > SSL/TLS > Overview: set "Full (strict)". Edge Certificates: turn on "Always Use HTTPS".
5. Security > Bots: turn on Bot Fight Mode. Security > WAF > Rate limiting rules: add one rule for URI path starting with /api/ (for example 100 requests per minute per IP). This protects sign-in and orders from abuse.

### 2. Supabase for real customers
1. Authentication > Sign In / Providers > Email: turn "Confirm email" back ON.
2. Authentication > URL Configuration: Site URL = https://yourdomain.com. Redirect URLs: add https://yourdomain.com/** (keep your pages.dev one too).
3. Authentication > SMTP Settings: enable custom SMTP with Resend (host smtp.resend.com, port 465, username resend, password = your Resend API key, sender = hello@yourdomain.com). Without this, confirmation and reset emails are limited to a few per hour.
4. Project Settings > Database: note the plan's backup policy. On the free plan, export your tables regularly (Table Editor > Export) or upgrade for daily backups.
5. Free projects can pause after a week of no activity. Once you are public with steady visitors this is not an issue, but check the dashboard weekly at the start.

### 3. Email that reaches customers (Resend)
1. Resend > Domains > Add your domain. Add the SPF, DKIM and DMARC DNS records exactly as shown (in Cloudflare DNS). Wait for "Verified".
2. Cloudflare Pages > Settings > Variables and Secrets: set MAIL_FROM to `Marketplace Plaza <hello@yourdomain.com>` (use your real store name). Redeploy.
3. Test: place an order with a Gmail account and check the inbox AND spam.

### 4. Final Cloudflare settings checklist
Secrets: SUPABASE_URL, SUPABASE_SERVICE_KEY, RESEND_API_KEY, MAIL_FROM, optionally ADMIN_EMAILS (you can use the admins table instead), and optionally your fallback payment secrets (PAY_GCASH_NAME, PAY_GCASH_NUMBER, PAY_BANK_NAME, PAY_BANK_ACCOUNT_NAME, PAY_BANK_ACCOUNT_NUMBER, and optionally PAY_MAYA_NAME and PAY_MAYA_NUMBER). Binding: Workers AI named AI. Never put keys in GitHub.
Turn on free Web Analytics (Cloudflare > Analytics & Logs > Web Analytics) to see visitors without tracking them.

### 5. Content that builds trust
1. Add 10+ real listings with clear photos (natural light, plain background, 3 or more angles), honest descriptions, sizes, and the real condition.
2. Open `public/privacy.html`, `public/terms.html` and `public/returns.html`: replace every [bracket] with your real store name, address, email, retention periods and return rules. Have a lawyer or a trusted adviser review them (Data Privacy Act, Internet Transactions Act).
3. Reply to messages quickly (within a day). Add "usual reply time" to your first message to customers.
4. Ask each happy customer to leave a review after delivery.

### 6. Philippines business basics (check each with the office named, rules change)
- DTI: register your business name (sole proprietor). 
- BIR: register, get your official receipts or invoices, and file taxes as required.
- Your city or municipality (Mayor's permit and barangay clearance) as required for your business.
- Data Privacy Act (NPC): you collect names and emails, so follow the privacy rules; ask the NPC whether you must register.
- Online selling rules (Internet Transactions Act): show your business details and a clear return policy.
- Shipping abroad: check courier rules, customs and restricted items for each country before you accept international orders. State your shipping fees and times in the item descriptions or your first message.
- Payments: GCash personal accounts have limits. Consider a verified or business account if sales grow.

### 7. Soft launch, then go public
1. Soft launch for 1 week: share the link with friends and family only. Fix what they report (use the Send feedback form).
2. Check link previews: paste your site link in Messenger, WhatsApp and Facebook. You should see the burgundy Marketplace Plaza card. If it is old, use Facebook's Sharing Debugger to refresh.
3. Google: open Google Search Console > Add property > your domain. Verify with the DNS record. Then "URL Inspection" > enter https://yourdomain.com/ > Request indexing. Then open Sitemaps and submit `https://yourdomain.com/sitemap.xml`: it lists every product page automatically, and each product has its own address (yourdomain.com/p/123) with its own title, photo, price and star rating for Google. The site icon and name in Google results usually appear after days to a few weeks. Your favicon files are already in place.
4. Go public: post your link on your social pages, put it in your bio, print it on packaging.

### 8. After launch (weekly)
- Daily: check Admin > Orders and Messages. Only tap Mark paid after you SEE the money in your own GCash or bank app. Screenshots can be fake.
- Weekly: read Admin > Feedback and reviews. Open Setup check. Export your orders.
- Monthly: change your Supabase and Resend keys if anyone else ever saw them. Check Cloudflare Analytics.
- Add an uptime alert (UptimeRobot, free) for your domain.
- When you want automatic payments (no manual checking), add PayMongo or Xendit.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Could not send" in Messages | Run schema.sql again. Admin > Setup check shows the exact missing piece. |
| Can't see Add listing or Admin | Your sign-in email must be in ADMIN_EMAILS and confirmed. Redeploy after editing variables. |
| Customers don't get emails | Verify your domain in Resend and update MAIL_FROM. Check spam. |
| Old design still shows | Hard refresh (Ctrl+Shift+R). On phone close the tab and reopen. |
| Icon not showing | Open yourdomain.com/favicon.ico. If it loads, wait: browsers and Google cache icons for days. |
| Receipt upload fails | Run schema.sql again. Setup check must show a tick for the private receipts bucket. |
| Photos not uploading | Photos must be images; the site shrinks them. Check the photos bucket in Setup check. |
