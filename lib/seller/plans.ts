// Plan limits and prices (₹ per 30 days). These mirror the blueprint's proposed tiers; change them here only.
export const PLANS = {
  FREE: { label: "Free", price: 0, orders: 100, seats: 1 },
  GROWTH: { label: "Growth", price: 999, orders: 2000, seats: 3 },
  SCALE: { label: "Scale", price: 2999, orders: 50000, seats: 10 },
} as const;
export type Plan = keyof typeof PLANS;
// Monthly plans are switched off: every seller gets everything and only pays per parcel. Set NEXT_PUBLIC_SUBSCRIPTIONS=true and rebuild to sell plans again;
// who had paid for which plan is still stored.
export const SUBSCRIPTIONS = process.env.NEXT_PUBLIC_SUBSCRIPTIONS === "true";
// Billing period. A year is charged as 10 months (2 months free) and lasts 365 days. Prices stored in the database are always per 30 days.
export type Interval = "MONTHLY" | "YEARLY";
export const YEARLY_MONTHS_CHARGED = 10;
export const periodDays = (i: Interval) => (i === "YEARLY" ? 365 : 30);
export const periodPrice = (monthly: number, i: Interval) => (i === "YEARLY" ? monthly * YEARLY_MONTHS_CHARGED : monthly);
export const periodLabel = (i: Interval) => (i === "YEARLY" ? "year" : "30 days");
// A paid plan only counts while it has not expired; afterwards the account falls back to Free (data is kept).
export const activePlan = (m: { plan: string; planUntil: Date | null }, on = SUBSCRIPTIONS): Plan =>
  (!on ? "SCALE" : m.plan in PLANS && m.plan !== "FREE" && m.planUntil && m.planUntil > new Date() ? m.plan : "FREE") as Plan;

const EXTRA: Record<Plan, string[]> = {
  FREE: ["Compare couriers and ship from your wallet", "Order dashboard and CSV import", "Live tracking and RTO risk labels"],
  GROWTH: ["Branded tracking page and logo", "NDR inbox with customer links", "Courier analytics", "Shipment status notifications"],
  SCALE: ["Daily action list", "COD reconciliation and weight checks", "Courier comparison with your own rate cards"],
};
export const planFeatures = (k: Plan, i: { orders: number; seats: number }) => [`Up to ${i.orders.toLocaleString("en-IN")} orders`, i.seats === 1 ? "Just you (1 seat)" : `${i.seats} team seats`, ...EXTRA[k]];
