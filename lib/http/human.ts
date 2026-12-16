// Cloudflare Turnstile: tells people from bots on the forms an attacker would script. On only when BOTH keys are set, so half a set-up can never lock everyone out.
export const humanCheckOn = () => !!(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
export async function isHuman(token: string | undefined, ip: string): Promise<boolean> {
  if (!humanCheckOn()) return true; if (!token) return false;
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", signal: AbortSignal.timeout(8000), body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token, ...(ip === "unknown" ? {} : { remoteip: ip }) }) }).then(x => x.json()).catch(() => null);
  if (r && !r.success) console.warn("[turnstile]", (r["error-codes"] ?? []).join(",")); return r?.success === true; // each token works once, and Cloudflare being down counts as "no"
}
export const NOT_HUMAN = "Please complete the security check and try again.";
