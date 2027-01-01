import type { Parcel } from "@/lib/seller/parcel";
// Every limit on a booking, once. The server enforces these; the screens read the same ones, so a seller hears "no" before pressing Book.
export const COURIERS = { delhivery: "Delhivery", xpressbees: "Xpressbees", ekart: "Ekart", shadowfax: "Shadowfax" } as const; // the couriers we book with; a new one also needs a shipper in lib/seller/couriers.ts
export type CourierCode = keyof typeof COURIERS; export const COURIER_CODES = Object.keys(COURIERS) as [CourierCode, ...CourierCode[]];
export const BOOKING = "booking"; // carrierCode while a booking is running or unconfirmed: it blocks a second, paid booking of the same order
export const DEMO_PREFIX = "DEMO-";
// Our own tracking number: VR + 10 characters without I, L, O or U, so it is easy to read out on the phone. About 50 bits: it cannot be guessed.
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; export const TRACK_ID = /^VR[0-9A-HJKMNP-TV-Z]{10}$/;
export const newTrackId = () => "VR" + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => ABC[b & 31]).join("");
export const EWAY_ABOVE = 50_000, PARCEL_MAX_KG = 100, BOXES_MAX = 999, EKART_COD_MAX = 49_999, TOPUP_MIN = 500, TOPUP_MAX = 50_000, BULK_MAX = 50;
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export const phone10 = (p?: string | null) => { const d = (p ?? "").replace(/\D/g, "").slice(-10); return /^[6-9]\d{9}$/.test(d) ? d : null; };
type Load = { amount: number; weightKg: number; cod: boolean; gst?: number; boxes?: { n: number }[]; eway?: string };
// Why this parcel cannot be priced or booked at all, or null.
export const sizeProblem = (p: Pick<Load, "weightKg" | "boxes">) => !p.boxes && p.weightKg > PARCEL_MAX_KG ? `B2C parcels can be up to ${PARCEL_MAX_KG} kg. Switch to B2B for heavier shipments.` : p.boxes && p.boxes.reduce((s, b) => s + b.n, 0) > BOXES_MAX ? `One shipment can have up to ${BOXES_MAX} boxes.` : null;
export const needsEway = (amount: number) => amount > EWAY_ABOVE;
export const ewayProblem = (p: Load) => !needsEway(p.amount) || (p.boxes && p.eway) ? null : p.boxes ? `Goods above ${rs(EWAY_ABOVE)} need an e-way bill. Enter its 12-digit number.` : `Orders above ${rs(EWAY_ABOVE)} need an e-way bill. Book them as B2B.`;
// Why this one courier refuses it, or null.
export function courierProblem(code: string, p: Load) {
  if ((code === "xpressbees" || code === "shadowfax") && p.boxes) return `${COURIERS[code]} is for B2C parcels only.`;
  if (code === "ekart" && p.gst === undefined) return "Enter the GST % of this product. Ekart needs it."; if (code === "ekart" && p.cod && p.amount > EKART_COD_MAX) return `Ekart takes COD up to ${rs(EKART_COD_MAX)}.`; return null;
}
// Waiting to be shipped: new, not booked or being booked, not a sample, and not cancelled by the customer on WhatsApp.
export const readyToShip = (o: { status: string; awb: string | null; carrierCode: string | null; codStatus: string; orderNo: string }) => o.status === "NEW" && !o.awb && o.carrierCode !== BOOKING && o.codStatus !== "CANCELLED" && !o.orderNo.startsWith(DEMO_PREFIX);
// What a saved order still lacks before it can go out as a B2C parcel.
export function missing(o: { customerName: string | null; phone: string | null; pincode: string | null; amount: number }, p: Parcel): string[] {
  const size = (v?: number) => v !== undefined && v >= 1 && v <= 300, name = o.customerName?.trim().length ?? 0;
  return [[name >= 2 && name <= 60, "customer name"], [!!phone10(o.phone), "phone"], [(p.address?.length ?? 0) >= 10, "address"], [/^[1-9]\d{5}$/.test(o.pincode ?? ""), "pincode"], [!!p.city, "city"], [!!p.state, "state"], [(p.product?.length ?? 0) >= 2, "product"],
    [!!p.weightKg && p.weightKg >= 0.01 && p.weightKg <= PARCEL_MAX_KG, `weight up to ${PARCEL_MAX_KG} kg`], [size(p.l) && size(p.b) && size(p.h), "box size"], [o.amount >= 1, "order value"], [!needsEway(o.amount), "an e-way bill (book it as B2B)"], [p.gst === undefined || (p.gst >= 0 && p.gst <= 40), "a GST % up to 40"]].filter(([ok]) => !ok).map(([, t]) => t as string);
}
