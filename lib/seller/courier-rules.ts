import { z } from "zod";
import { COURIER_CODES, type CourierCode } from "@/lib/seller/ship-rules";
// The seller's own courier rules, like "COD over ₹2,000: Delhivery first" or "never Xpressbees to 79xxxx". The first rule that fits a parcel decides.
// They only reorder or hide the couriers we offer; prices and limits still come from the couriers.
const code = z.enum(COURIER_CODES), money = z.number().min(0).max(10_000_000).nullable();
export const ruleSchema = z.object({ name: z.string().trim().max(40).default(""), pay: z.enum(["any", "cod", "prepaid"]).default("any"), minValue: money.default(null), maxValue: money.default(null),
  pincodes: z.array(z.string().regex(/^\d{1,6}$/)).max(50).default([]), maxKg: z.number().min(0).max(10_000).nullable().default(null), prefer: z.array(code).max(5).default([]), block: z.array(code).max(5).default([]) });
export const rulesListSchema = z.array(ruleSchema).max(20);
export type CourierRule = z.infer<typeof ruleSchema>; export type Parcel = { cod: boolean; amount: number; pincode: string; weightKg: number };
export const readRules = (raw: unknown): CourierRule[] => { const r = rulesListSchema.safeParse(raw ?? []); return r.success ? r.data : []; };
export const fits = (r: CourierRule, p: Parcel) => (r.pay === "any" || (r.pay === "cod") === p.cod) && (r.minValue == null || p.amount >= r.minValue) && (r.maxValue == null || p.amount <= r.maxValue)
  && (!r.pincodes.length || r.pincodes.some(x => p.pincode.startsWith(x))) && (r.maxKg == null || p.weightKg <= r.maxKg);
// Takes the ranked list (best first) and returns it in the order the seller's rule wants; hidden couriers move to "rejected" with the reason.
export function applyRules<Q extends { code: string; eligible: boolean; reasons: string[] }>(list: { ranked: Q[]; rejected: Q[] }, rules: CourierRule[], p: Parcel) {
  const r = rules.find(x => fits(x, p)); if (!r) return { ...list, rule: null as string | null };
  const blocked = (q: Q) => r.block.includes(q.code as CourierCode), pos = (q: Q) => { const i = r.prefer.indexOf(q.code as CourierCode); return i < 0 ? r.prefer.length : i; };
  const ranked = list.ranked.filter(q => !blocked(q)).map((q, i) => ({ q, i })).sort((a, b) => pos(a.q) - pos(b.q) || a.i - b.i).map(x => x.q); // stable: same rank order inside each courier
  return { ranked, rejected: [...list.rejected, ...list.ranked.filter(blocked).map(q => ({ ...q, eligible: false, reasons: [`Hidden by your rule${r.name ? ` "${r.name}"` : ""}`] }))], rule: r.name || "your courier rule" };
}
