import { neon } from "@neondatabase/serverless";
import { verifyToken, createClerkClient } from "@clerk/backend";
export const db = (env) => neon(env.DATABASE_URL);
export const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json" } });
export async function user(request, env) {
  const t = (request.headers.get("Authorization") || "").replace("Bearer ", "");
  if (!t) return null;
  try { const p = await verifyToken(t, { secretKey: env.CLERK_SECRET_KEY }); return p.sub; } catch { return null; }
}
export const clerkUser = (env, id) => createClerkClient({ secretKey: env.CLERK_SECRET_KEY }).users.getUser(id);
export async function isAdmin(env, uid) {
  const list = (env.ADMIN_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  if (!uid || !list.length) return false;
  const u = await clerkUser(env, uid);
  return u.emailAddresses.some((e) => e.verification?.status === "verified" && list.includes(e.emailAddress.toLowerCase()));
}
