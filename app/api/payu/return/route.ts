import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { settle } from "@/lib/seller/billing";
// PayU sends the seller's browser back here (a POST from PayU's page, so no cookies). Nothing it posts is trusted: settle() asks PayU itself.
async function back(req: NextRequest) {
  const f = req.method === "POST" ? await req.formData().catch(() => null) : null, txnid = String(f?.get("txnid") ?? req.nextUrl.searchParams.get("txnid") ?? "");
  if (/^VR[0-9a-f]{20}$/.test(txnid)) await settle(txnid).catch(e => console.error("[billing] return", (e as Error).message)); // the seller page checks again, so a slow answer here is fine
  const plan = !!txnid && (await prisma.payuTxn.findUnique({ where: { txnid }, select: { kind: true } }).catch(() => null))?.kind === "PLAN";
  return NextResponse.redirect(new URL(plan ? "/seller?paid=1#plans" : "/seller?paid=1&wallet=1", process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin), 303);
}
export { back as GET, back as POST };
