import { createHash, randomBytes } from "crypto";
// "Sign in with Google" for sellers through Supabase Auth (PKCE flow over its REST API, no extra dependency).
// Supabase only proves who the person is; the seller session itself stays our own (lib/seller/auth.ts).
// Setup: Supabase > Authentication > Providers > Google (paste Google client ID/secret), and add
// <site>/api/seller/google/callback under Authentication > URL Configuration > Redirect URLs.
export const VERIFIER_COOKIE = "vr_sb_pkce";
const sb = () => (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const anon = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
export const googleEnabled = () => !!(sb() && anon());
export const siteUrl = (origin: string) => process.env.NEXT_PUBLIC_SITE_URL || origin;
export const redirectUri = (origin: string) => `${siteUrl(origin)}/api/seller/google/callback`;
// Returns the Supabase URL to send the browser to, plus the PKCE verifier to keep in an httpOnly cookie until the callback.
export function googleAuthorizeUrl(origin: string) {
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = new URL(`${sb()}/auth/v1/authorize`);
  url.search = new URLSearchParams({ provider: "google", redirect_to: redirectUri(origin), code_challenge: challenge, code_challenge_method: "s256" }).toString();
  return { url, verifier };
}
export type GoogleProfile = { email: string; name: string };
// Code + verifier -> Supabase session -> verified profile. Only our server holds the verifier, so a stolen code alone is useless.
export async function googleProfile(code: string, verifier: string): Promise<GoogleProfile | null> {
  const r = await fetch(`${sb()}/auth/v1/token?grant_type=pkce`, { method: "POST", signal: AbortSignal.timeout(10_000),
    headers: { apikey: anon(), "content-type": "application/json" }, body: JSON.stringify({ auth_code: code, code_verifier: verifier }) })
    .then(x => (x.ok ? x.json() : null)).catch(() => null);
  const u = r?.user;
  if (!u?.email || !u.email_confirmed_at) return null; // only provider-confirmed addresses may claim an account
  const meta = u.user_metadata ?? {};
  return { email: String(u.email).trim().toLowerCase(), name: String(meta.full_name || meta.name || u.email.split("@")[0]).slice(0, 80) };
}
