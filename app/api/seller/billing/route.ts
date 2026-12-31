import { sameOrigin } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getMerchant } from "@/lib/seller/auth";
import { canDo } from "@/lib/seller/roles";
import { SUBSCRIPTIONS } from "@/lib/seller/plans";
import { TOPUP_MAX, TOPUP_MIN } from "@/lib/seller/ship-rules";
import { audit } from "@/lib/seller/audit";
import { PayError, startPayment, syncPayments } from "@/lib/seller/billing";
import { rateLimit } from "@/lib/tracking/rate-limit";
const fail = (message: string, status = 400) => NextResponse.json({ success: false, error: { message } }, { status });
const body = z.union([z.object({ action: z.literal("sync") }), z.object({ action: z.literal("recharge"), amount: z.number().int().min(TOPUP_MIN).max(TOPUP_MAX) }), z.object({ plan: z.enum(["GROWTH", "SCALE"]), interval: z.enum(["MONTHLY", "YEARLY"]).default("MONTHLY") })]);
// Starts a PayU payment (wallet top-up or plan) and returns the form for PayU's page. Money is added only after PayU confirms it (lib/seller/billing.ts), never by this request.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 }); // CSRF defence in depth (cookies are also SameSite=Lax)
  const m = await getMerchant(); if (!m) return fail("Please sign in.", 401); if (!m.verified) return fail("Please verify your email first.", 403);
  const p = body.safeParse(await req.json().catch(() => null)); if (!p.success) return fail("Choose an amount from ₹500 to ₹50,000."); const d = p.data;
  if ("action" in d && d.action === "sync") { // "Paid, but not shown?" button
    if (!(await rateLimit(`billing-sync:${m.id}`, 20, 10 * 60_000))) return fail("Too many checks. Please wait a few minutes.", 429);
    return NextResponse.json({ success: true, activated: await syncPayments(m.id) });
  }
  if (!SUBSCRIPTIONS && !("action" in d)) return fail("There is nothing to buy: every feature is already included.", 410);
  if (!canDo(m.role, "billing")) return fail("Only the workspace owner can pay.", 403);
  if (!(await rateLimit(`billing:${m.id}`, 10, 60 * 60_000))) return fail("Too many attempts. Please try again later.", 429);
  try { const form = await startPayment(m, "action" in d ? { kind: "WALLET", paise: d.amount * 100 } : { kind: "PLAN", plan: d.plan, interval: d.interval }, process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin);
    await audit(m.id, "billing.start", "payment", form.fields.txnid, "action" in d ? `wallet ${d.amount}` : `${d.plan} ${d.interval.toLowerCase()}`); return NextResponse.json({ success: true, ...form }); }
  catch (e) { if (e instanceof PayError) return fail(e.message, 503); throw e; }
}
