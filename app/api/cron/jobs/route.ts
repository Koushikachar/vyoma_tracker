import { cronAuthorized } from "@/lib/http/request";
import { NextRequest, NextResponse } from "next/server";
import { makeInvoices } from "@/lib/seller/invoice";
import { processJobs, scheduleRefreshes } from "@/lib/seller/jobs";
export const maxDuration = 60;
export async function GET(req: NextRequest) {
  if (!cronAuthorized(req)) return new NextResponse(null, { status: 401 });
  const invoices = await makeInvoices().catch(e => { console.error("[invoices]", (e as Error).message); return null; }); // does nothing until a month has ended
  const scheduled = await scheduleRefreshes(); return NextResponse.json({ invoices, scheduled, ...(await processJobs(40, 45_000)) });
}
