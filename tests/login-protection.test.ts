import { afterEach, describe, expect, it } from "vitest";
import { clientIp } from "@/lib/http/request";
import { isHuman } from "@/lib/http/human";
import { googleProfile } from "@/lib/seller/google";
const real = globalThis.fetch, env = { ...process.env }; afterEach(() => { globalThis.fetch = real; process.env = { ...env }; });
const reply = (x: unknown) => { globalThis.fetch = (async () => Response.json(x)) as typeof fetch; };
describe("Cloudflare", () => {
  it("believes Cloudflare's visitor address only together with the secret", () => { process.env.CLOUDFLARE_ORIGIN_SECRET = "s3cret"; const ip = (h: Record<string, string>) => clientIp({ headers: new Headers({ "x-vercel-forwarded-for": "172.64.0.1", "cf-connecting-ip": "9.9.9.9", ...h }) }); expect(ip({ "x-origin-secret": "s3cret" })).toBe("9.9.9.9"); expect(ip({ "x-origin-secret": "guess" })).toBe("172.64.0.1"); expect(ip({})).toBe("172.64.0.1"); delete process.env.CLOUDFLARE_ORIGIN_SECRET; expect(ip({ "x-origin-secret": "" })).toBe("172.64.0.1"); });
  it("the bot check needs both keys, a token and Cloudflare's yes", async () => { delete process.env.TURNSTILE_SECRET_KEY; process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAAsiteKey1"; expect(await isHuman(undefined, "1")).toBe(true); process.env.TURNSTILE_SECRET_KEY = "your secret key"; process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "your site key"; expect(await isHuman(undefined, "1")).toBe(true); process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAAsecretKey"; process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAAsiteKey1"; reply({ success: true }); expect(await isHuman(undefined, "1")).toBe(false); expect(await isHuman("t", "1")).toBe(true); reply({ success: false }); expect(await isHuman("t", "1")).toBe(false); globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch; expect(await isHuman("t", "1")).toBe(false); });
});
describe("Google sign-in", () => {
  const user = (email: string, g: object | null) => ({ user: { email, email_confirmed_at: "2026-01-01", user_metadata: { full_name: "Asha" }, identities: g ? [{ provider: "google", identity_data: g }] : [{ provider: "email", identity_data: { email } }] } });
  it("accepts only the address Google itself confirmed", async () => { process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co"; const go = () => googleProfile("c", "v");
    reply(user("A@t.in", { email: "a@t.in", email_verified: true })); expect(await go()).toEqual({ email: "a@t.in", name: "Asha" }); reply(user("victim@t.in", null)); expect(await go()).toBeNull(); reply(user("victim@t.in", { email: "attacker@t.in", email_verified: true })); expect(await go()).toBeNull(); reply(user("a@t.in", { email: "a@t.in", email_verified: false })); expect(await go()).toBeNull(); });
});
