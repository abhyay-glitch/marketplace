// Automatic checks run on the server before anything is saved.
const norm = (s) => String(s).toLowerCase().replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/[5$]/g, "s")
  .replace(/[^a-z\s]/g, " ").replace(/(.)\1{2,}/g, "$1").replace(/\s+/g, " ");
const PROFANE = /\b(?:fuck\w*|shit\w*|bitch\w*|asshole|ass|bastard|dick|pussy|cunt|slut|whore|putang\w*|puta|gago|gaga|tangina\w*|tang ina|ulol|pakyu|punyeta|leche|kupal|hindot|tarantado|bobo|tanga|shet|pukinang|burat|kantot|puki|titi)\b/;
const STRONG = /fuck|putangina|tangina|pakyu|pukinang|punyeta/;
const BLOCKED_ITEMS = /\b(?:shabu|marijuana|cocaine|meth|weed|firearm|rifle|pistol|shotgun|revolver|ammo|ammunition|explosive|grenade|porn\w*|nudes?|escort|onlyfans|sex|counterfeit|stolen|fake id|hacked)\b/;
const SCAM = /\b(?:get rich|guaranteed income|double your money|pyramid|binary option|investment opportunity|crypto signal)\b/;
const PHONE = /(?:\+?63|0)\s?9\d{2}[\s.-]?\d{3}[\s.-]?\d{4}|\d(?:[\s.-]?\d){8,}/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|ph|net|org|io|me|ly|gl)\b/i;
const CONTACT = /\b(?:viber|whatsapp|telegram|messenger|facebook|instagram|tiktok|text me|call me|dm me|pm me)\b/i;
const gibberish = (s) => { const l = s.replace(/[^a-z]/gi, ""); return l.length >= 6 && (l.match(/[aeiou]/gi) || []).length / l.length < 0.15; };
const no = (reason) => ({ ok: false, reason });

export async function moderateText(env, { title, description, extra = "" }) {
  const raw = `${title}\n${description}`, all = `${raw}\n${extra}`;
  const n = norm(all);
  if (title.replace(/[^a-z]/gi, "").length < 3 || gibberish(title) || gibberish(description) || /(.)\1{7,}/.test(raw)) return no("Please write a clear title and description for your item.");
  if (PROFANE.test(n) || STRONG.test(n.replace(/\s/g, ""))) return no("Your listing has language that isn't allowed here. Please edit it and try again.");
  if (BLOCKED_ITEMS.test(n) || SCAM.test(n)) return no("This type of item or offer can't be listed on Marketplace Plaza.");
  if (PHONE.test(raw) || EMAIL.test(all) || LINK.test(all) || CONTACT.test(all)) return no("Please remove phone numbers, emails, links and social media names. Buyers order through Marketplace Plaza to keep everyone's details private.");
  if (env.AI) {
    try {
      const r = await env.AI.run("@cf/meta/llama-guard-3-8b", { messages: [{ role: "user", content: all }] });
      const o = r.response;
      if ((typeof o === "object" && o?.safe === false) || /^\s*unsafe/i.test(String(o))) return no("Your listing may contain content that isn't allowed. Please edit it and try again.");
    } catch { if (env.AI_STRICT === "1") return no("We couldn't check your listing right now. Please try again in a minute."); }
  }
  return { ok: true };
}

export async function moderateImage(env, file) {
  if (!env.AI) return { ok: true };
  try {
    const bytes = [...new Uint8Array(await file.arrayBuffer())];
    const r = await env.AI.run("@cf/llava-hf/llava-1.5-7b-hf", { image: bytes, max_tokens: 10,
      prompt: "Answer YES or NO only. Does this image show nudity, sexual content, violence, blood, weapons, drugs, hate symbols, a person's ID card, or a screenshot of private chats?" });
    if (/\byes\b/i.test(r.description || r.response || "")) return no("This photo can't be used. Please upload a clear, family-friendly photo of your item.");
    return { ok: true };
  } catch { return env.AI_STRICT === "1" ? no("We couldn't check your photo right now. Please try again in a minute.") : { ok: true }; }
}
export function moderateMessage(text) {
  const n = norm(text);
  if (PROFANE.test(n) || STRONG.test(n.replace(/\s/g, ""))) return no("Please keep messages polite. Remove the language that isn't allowed and try again.");
  if (SCAM.test(n) || LINK.test(text)) return no("Links and offers like that can't be sent here.");
  return { ok: true };
}
