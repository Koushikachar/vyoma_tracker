import { pageGuard } from "@/lib/auth/guard"; import { getSettings } from "@/lib/settings"; import SettingsForm from "@/components/admin/SettingsForm";
import { PageHeader, panel } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) { await pageGuard((await params).route, "settings");
  return <div className="p-5 md:p-8 mx-auto w-full max-w-4xl space-y-6"><PageHeader title="Settings" sub="Caching, limits, retention and alerts for the whole platform." /><section className={`${panel} p-6 sm:p-8`}><SettingsForm initial={await getSettings()} /></section></div>; }
