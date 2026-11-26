import { pageGuard } from "@/lib/auth/guard"; import Lab from "@/components/admin/Lab";
import { PageHeader, panel } from "@/components/admin/ui";
export default async function P({ params }: { params: Promise<{ route: string }> }) { await pageGuard((await params).route, "shipments");
  return <div className="p-5 md:p-8 mx-auto w-full max-w-5xl space-y-6"><PageHeader title="Tracking Lab" sub="Look up any tracking ID through the real tracking engine, or run every built-in test scenario at once." />
    <section className={`${panel} p-6 sm:p-8`}><Lab /><p className="mt-4 text-xs text-muted">Try VYT-INTRANSIT-1001, or pick a carrier to force it. Results also appear on the Shipments page.</p></section></div>; }
