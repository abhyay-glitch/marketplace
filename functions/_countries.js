export const COUNTRIES = { PH:"PHP",US:"USD",CA:"CAD",GB:"GBP",AU:"AUD",NZ:"NZD",SG:"SGD",MY:"MYR",ID:"IDR",TH:"THB",VN:"VND",JP:"JPY",KR:"KRW",HK:"HKD",TW:"TWD",CN:"CNY",IN:"INR",AE:"AED",SA:"SAR",DE:"EUR",FR:"EUR",ES:"EUR",IT:"EUR",NL:"EUR",IE:"EUR",PT:"EUR",BE:"EUR",AT:"EUR",CH:"CHF",SE:"SEK",NO:"NOK",DK:"DKK",BR:"BRL",MX:"MXN",ZA:"ZAR" };
export const minorDigits = (cur) => new Intl.NumberFormat("en", { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits;
const place = /^[\p{L}\p{M}\s.'’-]{2,60}$/u;
export function cleanAddress(country, a) {
  const v = (k, max = 80) => String(a?.[k] || "").trim().slice(0, max), ph = country === "PH";
  const o = ph ? { line1: v("line1"), barangay: v("barangay"), city: v("city", 60), province: v("province", 60), zip: v("zip", 10) }
               : { line1: v("line1"), city: v("city", 60), region: v("region", 60), zip: v("zip", 12) };
  if (!o.line1 || !place.test(o.city)) return { error: ph ? "Check your address: house no. and street, barangay, city, province and a 4-digit ZIP code are required." : "Check your address: add your address line and city." };
  if (ph && (!o.barangay || !place.test(o.province) || !/^\d{4}$/.test(o.zip))) return { error: "Check your address: house no. and street, barangay, city, province and a 4-digit ZIP code are required." };
  return { address: o };
}
