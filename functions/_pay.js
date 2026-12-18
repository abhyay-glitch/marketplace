import { esc } from "./_lib.js";
// Payment details live ONLY in Cloudflare Secrets (never in GitHub, the database or public pages).
export function payInfo(env) {
  const o = {};
  if (env.PAY_GCASH_NUMBER) o.gcash = { name: env.PAY_GCASH_NAME || "", number: env.PAY_GCASH_NUMBER };
  if (env.PAY_BANK_ACCOUNT_NUMBER) o.bank = { bank: env.PAY_BANK_NAME || "", name: env.PAY_BANK_ACCOUNT_NAME || "", number: env.PAY_BANK_ACCOUNT_NUMBER };
  return o;
}
export function payHtml(pay, amount) {
  if (!pay.gcash && !pay.bank) return "<p>The store will message you with payment options.</p>";
  return `<h3>How to pay (${esc(amount)})</h3>`
    + (pay.gcash ? `<p><strong>GCash</strong><br>Name: ${esc(pay.gcash.name)}<br>Number: ${esc(pay.gcash.number)}</p>` : "")
    + (pay.bank ? `<p><strong>Bank transfer</strong><br>Bank: ${esc(pay.bank.bank)}<br>Account name: ${esc(pay.bank.name)}<br>Account number: ${esc(pay.bank.number)}</p>` : "")
    + "<p>After paying, open Plaza, tap My orders, and enter your payment reference number. Never share your OTP, MPIN or password with anyone.</p>";
}
