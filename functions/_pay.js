import { esc } from "./_lib.js";
// Payment details live ONLY in Cloudflare Secrets (never in GitHub, the database or public pages).
export function payInfo(env) {
  const o = {};
  if (env.PAY_GCASH_NUMBER) o.gcash = { name: env.PAY_GCASH_NAME || "", number: env.PAY_GCASH_NUMBER };
  if (env.PAY_MAYA_NUMBER) o.maya = { name: env.PAY_MAYA_NAME || "", number: env.PAY_MAYA_NUMBER };
  if (env.PAY_BANK_ACCOUNT_NUMBER) o.bank = { bank: env.PAY_BANK_NAME || "", name: env.PAY_BANK_ACCOUNT_NAME || "", number: env.PAY_BANK_ACCOUNT_NUMBER };
  return o;
}
export function payHtml(pay, amount) {
  if (!pay.gcash && !pay.maya && !pay.bank) return "<p>The store will message you with payment options.</p>";
  const wallet = (n, x) => `<p><strong>${n}</strong><br>Name: ${esc(x.name)}<br>Number: ${esc(x.number)}</p>`;
  return `<h3>How to pay (${esc(amount)})</h3>`
    + (pay.gcash ? wallet("GCash", pay.gcash) : "") + (pay.maya ? wallet("Maya", pay.maya) : "")
    + (pay.bank ? `<p><strong>Bank transfer</strong><br>Bank: ${esc(pay.bank.bank)}<br>Account name: ${esc(pay.bank.name)}<br>Account number: ${esc(pay.bank.number)}</p>` : "")
    + "<p>After paying, open Marketplace Plaza, tap My orders, and upload your receipt screenshot or enter the reference number. Never share your OTP, MPIN or password with anyone.</p>";
}
