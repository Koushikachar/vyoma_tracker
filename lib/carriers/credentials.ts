import { AsyncLocalStorage } from "async_hooks";
import { prisma } from "@/lib/db/prisma";
import { decrypt } from "@/lib/encryption/aes";
type Cred = { token: string; baseUrl?: string };
const clean = (t?: string) => t?.trim().replace(/^Bearer\s+/i, "") || undefined; // pasted keys often carry spaces/newlines or a "Bearer " prefix
const envToken = (code: string) => clean(envTokenRaw(code));
// One case per line: a comment in the middle of a one-line switch once silently disabled every case after it.
const envTokenRaw = (code: string) => { const e = process.env; const pair = (x?: string, y?: string) => (x && y ? `${x.trim()}:${y}` : undefined);
  switch (code) {
    case "ekart": return e.EKART_CLIENT_ID && e.EKART_USERNAME && e.EKART_PASSWORD ? `${e.EKART_CLIENT_ID.trim()}:${e.EKART_USERNAME.trim()}:${e.EKART_PASSWORD}` : e.EKART_API_KEY; // account login, or a ready-made token
    case "delhivery": return e.DELHIVERY_API_KEY;
    case "delhivery_b2b": return pair(e.DELHIVERY_B2B_USERNAME, e.DELHIVERY_B2B_PASSWORD); // env only: no admin-panel field yet
    case "xpressbees": return pair(e.XPRESSBEES_EMAIL, e.XPRESSBEES_PASSWORD);
    case "shadowfax": return e.SHADOWFAX_API_TOKEN;
    case "ship24": return e.SHIP24_API_KEY;
    case "dhl": return e.DHL_API_KEY;
    case "fedex": return pair(e.FEDEX_API_KEY, e.FEDEX_API_SECRET);
    case "ups": return pair(e.UPS_CLIENT_ID, e.UPS_CLIENT_SECRET);
  } };
let db = new Map<string, Cred>(); let loadedAt = 0;
export const invalidateCredentials = () => { loadedAt = 0; };
export function safeBaseUrl(u: string | null | undefined, domain: string) {
  if (!u) return undefined; try { const x = new URL(u); return x.protocol === "https:" && (x.hostname === domain || x.hostname.endsWith("." + domain)) ? x.origin : undefined; } catch { return undefined; }
}
// Admin-saved (encrypted) keys are loaded into memory server-side, refreshed every 60s. Env vars take precedence.
export async function loadCredentials() {
  if (Date.now() - loadedAt < 60_000 || !process.env.DATABASE_URL || !process.env.CARRIER_CREDENTIAL_ENCRYPTION_KEY) return;
  try { const rows = await prisma.carrierCredential.findMany({ include: { carrier: true } }); const m = new Map<string, Cred>();
    for (const r of rows) { try { m.set(r.carrier.code, { token: clean(decrypt(r.encryptedToken)) ?? "", baseUrl: r.baseUrl ?? undefined }); } catch {} }
    db = m; loadedAt = Date.now(); } catch {}
}
// Runs one lookup with a seller's own login. Scoped to that async call, so parallel requests never see each other's login.
const own = new AsyncLocalStorage<{ code: string; token: string }>();
export const withCred = <T>(cred: { code: string; token: string } | undefined, f: () => T): T => (cred ? own.run(cred, f) : f());
export function getCred(code: string): Cred | undefined { const s = own.getStore(); if (s?.code === code) return { token: s.token }; const t = envToken(code); return t ? { token: t } : db.get(code); }
