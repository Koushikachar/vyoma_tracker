import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { activateFromLink, fetchLink } from "@/lib/seller/billing";
// Razorpay -> us. Trusted only after the HMAC signature of the RAW body matches. Idempotent: a repeated delivery changes nothing.
// The message only names the link. The amount and status are read back from Razorpay with the current key, so a test-mode payment can never count as real money after going live.
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET; if (!secret) return NextResponse.json({ ok: false }, { status: 503 });
  const raw = await req.text(); const a = Buffer.from(req.headers.get("x-razorpay-signature") ?? ""), b = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ ok: false }, { status: 401 });
  let ev: any; try { ev = JSON.parse(raw); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (ev.event !== "payment_link.paid") return NextResponse.json({ ok: true });
  try { const link = await fetchLink(String(ev.payload?.payment_link?.entity?.id ?? "")); if (!link) return NextResponse.json({ ok: true }); if (link.status !== "paid") throw new Error("link is not paid yet"); await activateFromLink(link); } catch (e) { console.error("[billing] webhook", (e as Error).message); return NextResponse.json({ ok: false }, { status: 500 }); } // 500 makes Razorpay retry
  return NextResponse.json({ ok: true });
}
