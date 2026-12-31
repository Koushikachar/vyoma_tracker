import { prisma } from "@/lib/db/prisma";
import { audit } from "@/lib/seller/audit";
import { checkoutForm, newTxnid, payuReady, verifyTxn } from "@/lib/seller/payu";
import { PLANS, periodDays, periodPrice, type Interval, type Plan } from "@/lib/seller/plans";
import { getPlans } from "@/lib/seller/plans-db";
import { post, testMode } from "@/lib/seller/wallet";
// Payments with PayU: a wallet top-up or a plan. The return page, PayU's server notice and the "Paid, but not shown?" button all end in settle(),
// which asks PayU itself and credits each payment once, however many of them arrive.
export class PayError extends Error {}
type Payer = { id: string; name: string; email: string };
export async function startPayment(m: Payer, what: { kind: "WALLET"; paise: number } | { kind: "PLAN"; plan: Exclude<Plan, "FREE">; interval: Interval }, site: string) {
  if (!payuReady()) throw new PayError("Online payments are not set up yet. Please contact support.");
  const pick = await prisma.pickupLocation.findFirst({ where: { merchantId: m.id, phone: { not: null } }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select: { phone: true } }); // PayU needs a phone number, and sellers give one with their pickup address
  const phone = (pick?.phone ?? "").replace(/\D/g, "").slice(-10); if (phone.length !== 10) throw new PayError("Add a pickup address with a phone number first (Team and pickup).");
  const amountPaise = what.kind === "WALLET" ? what.paise : periodPrice((await getPlans())[what.plan].price, what.interval) * 100, txnid = newTxnid();
  await prisma.payuTxn.create({ data: { txnid, merchantId: m.id, kind: what.kind, plan: what.kind === "PLAN" ? what.plan : null, interval: what.kind === "PLAN" ? what.interval : null, amountPaise, test: testMode() } }); // the price is fixed here, before the seller pays
  return checkoutForm({ txnid, amountPaise, productinfo: what.kind === "WALLET" ? "Vyoma Route wallet" : `Vyoma Route ${PLANS[what.plan].label} plan`, firstname: m.name, email: m.email, phone }, `${site}/api/payu/return`);
}
export type Settled = "credited" | "already" | "unpaid" | "underpaid" | "unknown";
export async function settle(txnid: string): Promise<Settled> {
  const t = await prisma.payuTxn.findUnique({ where: { txnid } }); if (!t) return "unknown"; if (t.status === "PAID") return "already";
  if (t.test !== testMode()) { console.error("[billing] payment made in the other PayU mode", txnid); return "unknown"; } // test money never becomes real money, and the other way round
  const v = await verifyTxn(txnid); if (!v || v.status !== "success") { if (v?.status === "failure") await prisma.payuTxn.updateMany({ where: { txnid, status: "PENDING" }, data: { status: "FAILED" } }); return "unpaid"; }
  if (v.paise < t.amountPaise) { console.error("[billing] underpaid", txnid); return "underpaid"; }
  if (t.kind === "WALLET") { const r = await post(t.merchantId, "RECHARGE", t.amountPaise, `payu:${txnid}`, { note: "Added with PayU" }); if (r.ok) await audit(t.merchantId, "wallet.recharge", "payment", txnid, String(t.amountPaise / 100)); } // the ledger ref makes a second credit impossible
  else await grantPlan(t.merchantId, t.plan as Plan, t.interval === "YEARLY" ? "YEARLY" : "MONTHLY", t.amountPaise, txnid);
  await prisma.payuTxn.updateMany({ where: { txnid }, data: { status: "PAID", paidAt: new Date() } }); return "credited"; // marked last: if we stop halfway, the next check credits nothing twice and finishes the job
}
async function grantPlan(merchantId: string, plan: Plan, interval: Interval, paid: number, ref: string) {
  if (!(plan in PLANS) || plan === "FREE" || (await prisma.payment.findUnique({ where: { linkId: ref }, select: { id: true } }))) return; const m = await prisma.merchant.findUniqueOrThrow({ where: { id: merchantId } });
  const base = m.plan === plan && m.planUntil && m.planUntil > new Date() ? m.planUntil : new Date(); // renewing the same plan adds to the remaining time
  try { await prisma.$transaction([prisma.payment.create({ data: { merchantId, linkId: ref, plan, amountPaise: paid } }), prisma.merchant.update({ where: { id: merchantId }, data: { plan, planUntil: new Date(+base + periodDays(interval) * 864e5) } })]); } catch { return; } // a parallel check won
  await audit(merchantId, "plan.activated", "payment", ref, `${plan} ${interval.toLowerCase()}`);
}
// Payments this seller started in the last week that are still open. Fixes "I paid but it is not shown" when PayU's notice is late.
export async function syncPayments(merchantId: string): Promise<number> {
  const open = await prisma.payuTxn.findMany({ where: { merchantId, status: "PENDING", createdAt: { gt: new Date(Date.now() - 7 * 864e5) } }, orderBy: { createdAt: "desc" }, take: 10, select: { txnid: true } }); let n = 0;
  for (const { txnid } of open) if ((await settle(txnid).catch(e => { console.error("[billing] check", (e as Error).message); return "unknown"; })) === "credited") n++; return n;
}
