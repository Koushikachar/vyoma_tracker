import { NextRequest, NextResponse } from "next/server";
import { settle } from "@/lib/seller/billing";
// PayU's server notice. It only tells us which payment to look at: settle() asks PayU what happened. Set this URL as the payment webhook in the PayU dashboard.
export async function POST(req: NextRequest) {
  const raw = await req.text(), txnid = new URLSearchParams(raw).get("txnid") ?? (() => { try { return JSON.parse(raw)?.txnid; } catch { return null; } })();
  if (typeof txnid !== "string" || !/^VR[0-9a-f]{20}$/.test(txnid)) return NextResponse.json({ ok: true }); // not one of ours
  try { await settle(txnid); } catch (e) { console.error("[billing] webhook", (e as Error).message); return NextResponse.json({ ok: false }, { status: 500 }); } // 500 makes PayU try again
  return NextResponse.json({ ok: true });
}
