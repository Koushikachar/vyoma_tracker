"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
const Analytics = dynamic(() => import("@/components/seller/Analytics"));
import Intelligence, { type View } from "@/components/seller/Intelligence";
const CodRecon = dynamic(() => import("@/components/seller/CodRecon"));
const WeightTool = dynamic(() => import("@/components/seller/WeightTool"));
import Shell, { TITLE } from "@/components/seller/Shell";
import Dashboard from "@/components/seller/Dashboard";
import type { WalletData } from "@/components/seller/WalletView";
const WalletView = dynamic(() => import("@/components/seller/WalletView"));
const Returns = dynamic(() => import("@/components/seller/Returns"));
const Support = dynamic(() => import("@/components/seller/Support"));
import type { Ticket } from "@/components/seller/Support";
import Pickups, { type PickupReq } from "@/components/seller/Pickups";
import Onboarding from "@/components/seller/Onboarding";
import DemoGuide from "@/components/seller/DemoGuide";
import Team from "@/components/seller/Team";
const Mfa = dynamic(() => import("@/components/seller/Mfa"));
const ApiKeys = dynamic(() => import("@/components/seller/ApiKeys"));
const Activity = dynamic(() => import("@/components/seller/Activity"));
const Ship = dynamic(() => import("@/components/seller/Ship"));
const BulkShip = dynamic(() => import("@/components/seller/BulkShip"));
const Kyc = dynamic(() => import("@/components/seller/Kyc"));
const Recommend = dynamic(() => import("@/components/seller/Recommend"));
const Notifications = dynamic(() => import("@/components/seller/Notifications"));
import { canDo } from "@/lib/seller/roles";
import type { Role } from "@/lib/seller/roles";
const Connections = dynamic(() => import("@/components/seller/Connections"));
const Plans = dynamic(() => import("@/components/seller/Plans"));
import Branding, { type Brand } from "@/components/seller/Branding";
import NdrInbox from "@/components/seller/NdrInbox";
import OrdersView from "@/components/seller/OrdersView";
import type { Case, Order } from "@/components/seller/ship-shared";
import { postJson } from "@/lib/post-json";
import { SUBSCRIPTIONS, type Plan } from "@/lib/seller/plans";
import type { KycInfo } from "@/components/seller/Kyc";
import type { CourierRule } from "@/lib/seller/courier-rules";
import WeightCharges, { type WeightChargeRow } from "@/components/seller/WeightCharges";
const CourierRules = dynamic(() => import("@/components/seller/CourierRules"));

export default function SellerApp({ name, orders, cases, brand, merchantId, plan, planUntil, logoVersion, justPaid, waEnabled, conn, codSaved, weightSaved, wset, role, userName, ownerEmail, members, invites, pickups, seats, plans, rates, notifs, mfaEnabled, userEmail, waUsage, apiKeys, activity, wallet, platform, kyc, courierRules, weightCharges, tickets, pickupDays, pickupRequests, profileDone, demoOn, startView }: { demoOn: boolean; profileDone: boolean; pickupDays: string[]; pickupRequests: PickupReq[]; tickets: Ticket[]; weightCharges: WeightChargeRow[]; courierRules: CourierRule[]; kyc: KycInfo; wallet: WalletData; platform: React.ComponentProps<typeof Ship>["platform"]; startView?: "wallet"; waUsage: React.ComponentProps<typeof Notifications>["usage"]; apiKeys: React.ComponentProps<typeof ApiKeys>["keys"]; activity: React.ComponentProps<typeof Activity>["items"]; plans: React.ComponentProps<typeof Plans>["plans"]; rates: React.ComponentProps<typeof Recommend>["rates"]; notifs: React.ComponentProps<typeof Notifications>["items"]; mfaEnabled: boolean; userEmail: string; role: Role; userName: string; ownerEmail: string; members: React.ComponentProps<typeof Team>["members"]; invites: React.ComponentProps<typeof Team>["invites"]; pickups: React.ComponentProps<typeof Team>["pickups"]; seats: number; codSaved: React.ComponentProps<typeof CodRecon>["saved"]; weightSaved: React.ComponentProps<typeof WeightTool>["saved"]; wset: { divisor: number; slab: number; tolerance: number }; waEnabled: boolean; conn: React.ComponentProps<typeof Connections>["conn"]; name: string; orders: Order[]; cases: Case[]; brand: Brand; merchantId: string; plan: Plan; planUntil: string | null; logoVersion: number | null; justPaid: boolean }) {
  const r = useRouter(), canWrite = canDo(role, "orders.write"), openCases = cases.filter(c => c.status !== "RESOLVED");
  const [filter, setFilter] = useState("ALL"), [view, setView] = useState<View>(startView ?? (justPaid && SUBSCRIPTIONS ? "plans" : "today")), [shipNo, setShipNo] = useState(""), [many, setMany] = useState(false);
  const rank = { FREE: 0, GROWTH: 1, SCALE: 2 }[plan]; const need: Record<string, number> = { today: 0, analytics: 1, cod: 2, weight: 2, ndr: 1, courier: 2 }; const locked = (v: string) => (need[v] ?? 0) > rank;
  const Gate = ({ v }: { v: string }) => <div className="rounded-2xl border border-dashed border-line p-10 text-center"><div className="text-lg font-semibold">Available on the {need[v] === 2 ? "Scale" : "Growth"} plan</div><p className="mt-1 text-sm text-muted">Upgrade to unlock this tab.</p><button onClick={() => setView("plans")} className="btn-primary mt-4 h-11 rounded-xl">See plans</button></div>;

  const signOut = async () => { await postJson("/api/seller/auth", { mode: "logout" }); window.location.assign("/seller/login"); };
  const show = (v: View, f?: string) => { setShipNo(""); if (f) setFilter(f); setView(v); history.replaceState(null, "", `#${v}`); };
  const ship = (no: string) => { show("ship"); setShipNo(no); setMany(false); };
  useEffect(() => { const h = location.hash.slice(1); if (!justPaid && h in TITLE) setView(h as View); }, [justPaid]); // a reload or shared link opens the same page
  return (<Shell view={view} go={show} locked={locked} badge={openCases.length} balance={wallet.balance} userName={userName} email={userEmail} signOut={signOut}>
    {role === "VIEWER" && <p role="status" className="rounded-xl border border-line px-4 py-2.5 text-sm text-muted">You have read-only access. Ask the workspace owner if you need to make changes.</p>}

    {view === "today" && <div className="mb-5"><Onboarding brandName={brand.brandName || name} profileDone={profileDone} pickups={pickups.length} kyc={kyc?.status ?? null} go={show} canEdit={role === "OWNER"} /><div className="mt-5">{demoOn && <DemoGuide orders={orders} go={show} />}</div></div>}
    {view === "today" && <Dashboard name={userName.split(" ")[0]} orders={orders} balance={wallet.balance} codDue={wallet.codDue.reduce((s, o) => s + o.amount, 0)} canShip={canWrite} go={show} ship={ship}
      steps={[{ label: "Add your pickup address", done: pickups.length > 0, view: "team" }, { label: "Send your business details for approval", done: !!kyc && kyc.status !== "REJECTED", view: "kyc" }, { label: "Add money to your wallet", done: wallet.txns.some(t => t.kind === "RECHARGE"), view: "wallet" }, { label: "Add or import your first orders", done: orders.length > 0, view: "orders" }, { label: "Put your brand on the tracking page", done: !!(brand.brandName || brand.supportContact), view: "orders" }]}>
      {plan === "SCALE" && <section aria-label="Today"><h2 className="mb-3 text-lg font-bold">What needs you today</h2><Intelligence orders={orders} cases={cases} go={show} /></section>}</Dashboard>}
    {view === "support" && <Support tickets={tickets} />}
    {view === "returns" && <Returns orders={orders} canEdit={canDo(role, "orders.write")} />}
    {view === "wallet" && <WalletView data={wallet} owner={role === "OWNER"} refresh={() => r.refresh()} />}
    {view === "analytics" && (locked("analytics") ? <Gate v="analytics" /> : <Analytics orders={orders} cases={cases} />)}
    {view === "cod" && (locked("cod") ? <Gate v="cod" /> : <CodRecon orders={orders} saved={codSaved} />)}
    {view === "weight" && (locked("weight") ? <Gate v="weight" /> : <div className="space-y-5"><WeightCharges rows={weightCharges} canEdit={canDo(role, "records.write")} /><WeightTool saved={weightSaved} settings={wset} /></div>)}
    {view === "team" && <div className="space-y-5"><Team role={role} ownerEmail={ownerEmail} members={members} invites={invites} pickups={pickups} seats={seats} /><Mfa enabled={mfaEnabled} />{canDo(role, "team.manage") && <Activity items={activity} />}</div>}
    {view === "ship" && (!canWrite ? <p className="text-sm text-muted">Your role cannot book shipments.</p> : <div className="space-y-5">{kyc?.status !== "APPROVED" && <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"><p><b>{kyc?.status === "PENDING" ? "We are checking your business details." : "Send your business details first."}</b> You can compare prices now. Booking opens after we approve you.</p>{kyc?.status !== "PENDING" && <button onClick={() => show("kyc")} className="btn-primary h-11 shrink-0 rounded-xl">Open business details</button>}</div>}<div className="flex gap-2" role="group" aria-label="How many parcels">{([[false, "One parcel"], [true, "Many orders"]] as const).map(([v, l]) => <button key={l} aria-pressed={many === v} onClick={() => setMany(v)} className={`h-11 rounded-xl border px-4 text-sm transition ${many === v ? "border-brand bg-brand/10 font-semibold" : "border-line text-muted hover:text-fg"}`}>{l}</button>)}</div>
      {many && pickups.length > 0 && platform.parcel ? <BulkShip rules={courierRules} orders={orders} pickups={pickups} wallet={wallet} go={show} edit={ship} /> : <Ship key={shipNo} rules={courierRules} orders={orders} pickups={pickups} platform={platform} wallet={wallet} startWith={shipNo} go={show} />}<Pickups places={pickups} days={pickupDays} requests={pickupRequests} canEdit={canDo(role, "orders.write")} /></div>)}
    {view === "courier" && (locked("courier") ? <Gate v="courier" /> : <div className="space-y-5"><CourierRules rules={courierRules} canEdit={canDo(role, "records.write")} /><Recommend rates={rates} orders={orders} canEdit={canDo(role, "records.write")} /></div>)}
    {view === "notifications" && <Notifications items={notifs} usage={waUsage} />}
    {view === "connections" && <div className="space-y-5"><Connections conn={conn} /><ApiKeys keys={apiKeys} canEdit={canDo(role, "connections.write")} allowed={plan !== "FREE"} /></div>}
    {view === "kyc" && <Kyc info={kyc} owner={role === "OWNER"} />}
    {view === "plans" && SUBSCRIPTIONS && <Plans plan={plan} until={planUntil} justPaid={justPaid} plans={plans} />}

    {view === "ndr" && locked("ndr") && <Gate v="ndr" />}

    {view === "ndr" && !locked("ndr") && <NdrInbox cases={cases} waEnabled={waEnabled} />}
    <div className={view === "orders" ? "space-y-6" : "hidden"}>{/* stays mounted, so a search or a half-filled form is still there when you come back */}
      <OrdersView demoOn={demoOn} orders={orders} canWrite={canWrite} waEnabled={waEnabled} filter={filter} setFilter={setFilter} ship={ship} shipMany={() => { show("ship"); setMany(true); }} />
      <Branding name={name} initial={brand} merchantId={merchantId} logoVersion={logoVersion} allowed={plan !== "FREE"} plans={() => show("plans")} /></div>
  </Shell>);
}
