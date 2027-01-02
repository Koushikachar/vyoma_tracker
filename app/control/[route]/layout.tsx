import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Sidebar from "@/components/admin/Sidebar";
import { getSession } from "@/lib/auth/session";
import { SUBSCRIPTIONS } from "@/lib/seller/plans";
import { can } from "@/lib/auth/rbac";
export const metadata = { robots: { index: false, follow: false } };
const NAV: [string, string, any, string][] = [["dashboard", "Dashboard", "dashboard", ""], ["shipments", "Shipments", "shipments.read", "Business"], ["sellers", "Sellers", "sellers", "Business"], ["kyc", "Seller checks", "sellers", "Business"], ["shipping", "Shipping & wallets", "sellers", "Business"], ["invoices", "GST invoices", "sellers", "Business"], ...(SUBSCRIPTIONS ? [["plans", "Plans", "sellers", "Business"] as [string, string, any, string]] : []),
  ["jobs", "Jobs", "sellers", "Operations"], ["tracking-lab", "Tracking Lab", "shipments", "Operations"], ["carrier-health", "Carrier Health", "carriers", "Operations"], ["support", "Support tickets", "sellers", "Operations"], ["contact-messages", "Contact Messages", "contact", "Operations"],
  ["integrations", "Courier accounts", "carriers", "Tech"], ["api-keys", "API Keys", "apikeys", "Tech"], ["webhooks", "Webhooks", "webhooks", "Tech"],
  ["users", "Admin users", "users", "Admin"], ["settings", "Settings", "settings", "Admin"], ["audit-logs", "Audit Logs", "logs", "Admin"], ["security", "Security", "", "Admin"]];
export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ route: string }> }) {
  const { route } = await params; const s = await getSession();
  if (!s) return <div className="admin min-h-screen bg-bg text-fg">{children}</div>;
  if ((await headers()).get("x-pathname")?.endsWith("/login")) redirect(`/control/${route}/dashboard`); // already signed in: no login form inside the sidebar shell
  return (<div className="admin min-h-screen bg-bg text-fg md:flex"><Sidebar route={route} email={s.user.email} role={s.user.role} items={NAV.filter(([, , p]) => !p || can(s.user.role, p)).map(([h, l, , g]) => [h, l, g])} />
    <div data-cascade className="flex-1 min-w-0 pb-28 md:pb-0">{children}</div></div>);
}
