import { createHash } from "crypto";
import { getCred, loadCredentials } from "@/lib/carriers/credentials";
import { isLrn } from "@/lib/carriers/delhivery/b2b";
import { b2bLabels, bookDelhivery, bookDelhiveryB2b, bookEkart, bookXpressbees, cancelDelhivery, cancelDelhiveryB2b, cancelEkart, cancelXpressbees, checkB2bJob, delhiveryLabel, ekartLabel, reattemptDelhivery, registerB2bPickup, registerDelhiveryPickup, requestPickup, type Booked, type Parcel, type Pickup } from "@/lib/seller/booking";
import { bookShadowfax, cancelShadowfax, shadowfaxLabel, shadowfaxQuotes } from "@/lib/seller/shadowfax";
import { getCompany } from "@/lib/seller/invoice";
import { delhiveryB2bQuotes, delhiveryQuotes, delhiveryReturnQuote, ekartQuotes, xpressbeesQuotes, type LiveQuote, type LiveShip } from "@/lib/seller/live-rates";
import type { CourierCode } from "@/lib/seller/ship-rules";
import { getRules, sellPaise } from "@/lib/seller/wallet";
// One shipper per courier account of the platform. Every seller books on these and pays from the wallet; sellers never connect a courier themselves.
// To add a courier: write its shipper here, add its name to COURIERS in ship-rules.ts and its login to lib/carriers/credentials.ts. No other file knows couriers apart.
export type Label = { url?: string; pdf?: string; images?: string[] }; export type Quote = LiveQuote & { code: CourierCode };
export interface Shipper {
  id: string; name: string; code: CourierCode; parcels: boolean; cargo: boolean; // id = this account; code = the courier it belongs to (Delhivery has two accounts)
  quotes(s: LiveShip): Promise<LiveQuote[]>; book(p: Parcel, from: Pickup, service: string, sellerName: string): Promise<Booked>; cancel(awb: string): Promise<boolean>;
  label?(awb: string): Promise<Label | null>; // missing = the link comes only once, with the booking
  registerPickup?(from: Pickup): Promise<void>; requestPickup?(place: string, date: string, boxes: number): Promise<void>; // missing = the courier does this itself when booking
  checkJob?(job: string): Promise<string | null>; reattempt?(awb: string, address: string | null): Promise<string>;
  returnQuote?(from: string, to: string, grams: number): Promise<{ cost: number } | { reason: string }>; bookReturn?(p: Parcel, to: Pickup): Promise<Booked>; // reverse pickup from the customer back to the seller
}
const url = (u: string | null | undefined): Label | null => (u ? { url: u } : null); const TIME = "14:00";
const delhivery = (token: string): Shipper => ({ id: "delhivery", name: "Delhivery parcels", code: "delhivery", parcels: true, cargo: false, quotes: s => delhiveryQuotes(token, s), book: (p, from, service) => bookDelhivery(token, p, from, service), cancel: awb => cancelDelhivery(token, awb), label: async awb => url(await delhiveryLabel(token, awb)),
  registerPickup: from => registerDelhiveryPickup(token, from), requestPickup: (place, date, n) => requestPickup(false, token, place, date, TIME, n), reattempt: (awb, address) => reattemptDelhivery(token, awb, address),
  returnQuote: (from, to, grams) => delhiveryReturnQuote(token, from, to, grams), bookReturn: (p, to) => bookDelhivery(token, p, to, "R") });
const delhiveryB2b = (cred: string): Shipper => ({ id: "delhivery_b2b", name: "Delhivery B2B", code: "delhivery", parcels: false, cargo: true, quotes: s => delhiveryB2bQuotes(cred, s), book: (p, from) => bookDelhiveryB2b(cred, p, from), cancel: awb => cancelDelhiveryB2b(cred, awb), label: async awb => { const images = await b2bLabels(cred, awb); return images && { images }; },
  registerPickup: from => registerB2bPickup(cred, from), requestPickup: (place, date, n) => requestPickup(true, cred, place, date, TIME, n), checkJob: job => checkB2bJob(cred, job) });
const xpressbees = (email: string, password: string): Shipper => ({ id: "xpressbees", name: "Xpressbees", code: "xpressbees", parcels: true, cargo: false, quotes: s => xpressbeesQuotes(email, password, s), book: (p, from, service) => bookXpressbees(email, password, p, from, service), cancel: awb => cancelXpressbees(email, password, awb) });
const ekart = (login: string, gstin: string): Shipper => ({ id: "ekart", name: "Ekart", code: "ekart", parcels: true, cargo: true, quotes: s => ekartQuotes(login, s), book: (p, from, service, sellerName) => bookEkart(login, gstin, sellerName, { ...p, gst: p.gst! }, from, service), cancel: awb => cancelEkart(login, awb), label: async awb => { const pdf = await ekartLabel(login, awb); return pdf ? { pdf } : null; } });
const shadowfax = (token: string, cod: { min: number; percent: number } | null): Shipper => ({ id: "shadowfax", name: "Shadowfax", code: "shadowfax", parcels: true, cargo: false, quotes: s => shadowfaxQuotes(token, s, cod), book: (p, from) => bookShadowfax(token, p, from), cancel: awb => cancelShadowfax(token, awb), label: async awb => url(await shadowfaxLabel(token, awb)) }); // pickup comes with the booking
export const ACCOUNTS = [["delhivery", "Delhivery parcels"], ["delhivery_b2b", "Delhivery B2B"], ["xpressbees", "Xpressbees"], ["ekart", "Ekart"], ["shadowfax", "Shadowfax"]] as const; // for the admin's "is it set up" list
// The couriers that are set up. The same logins run tracking: .env first, then the keys saved in the admin panel. Ekart also needs our GST number on its
// shipping documents: EKART_GSTIN, or the company details saved by the admin.
export async function platformShippers(): Promise<Shipper[]> {
  await loadCredentials(); const dl = getCred("delhivery")?.token, b2b = getCred("delhivery_b2b")?.token, xb = getCred("xpressbees")?.token, ek = getCred("ekart")?.token, sf = getCred("shadowfax")?.token, i = xb?.indexOf(":") ?? -1;
  const gstin = ek && ek.split(":").length >= 3 ? process.env.EKART_GSTIN?.trim().toUpperCase() || (await getCompany())?.gstin : undefined;
  return [...(dl ? [delhivery(dl)] : []), ...(b2b ? [delhiveryB2b(b2b)] : []), ...(xb && i > 0 ? [xpressbees(xb.slice(0, i), xb.slice(i + 1))] : []), ...(ek && gstin ? [ekart(ek, gstin)] : []), ...(sf ? [shadowfax(sf, (await getRules()).shadowfaxCod)] : [])];
}
export const takes = (s: Shipper, cargo: boolean) => (cargo ? s.cargo : s.parcels);
export const shipperFor = (all: Shipper[], code: string, cargo: boolean) => all.find(s => s.code === code && takes(s, cargo));
// Which account holds a parcel that is already booked: a 9-digit Delhivery number is an LR number, so it is on the B2B account.
export const holderOf = (all: Shipper[], code: string, awb: string) => code === "delhivery" ? all.find(s => s.id === (isLrn(awb) ? "delhivery_b2b" : "delhivery")) : all.find(s => s.code === code);
// Our own cost. For the server only.
export const costQuotes = async (all: Shipper[], s: LiveShip): Promise<Quote[]> => (await Promise.all(all.filter(x => takes(x, !!s.boxes)).map(async x => (await x.quotes(s)).map(q => ({ ...q, code: x.code }))))).flat();
// What a seller sees: our price with the profit added. The platform's own cost never leaves the server.
export async function sellerQuotes(all: Shipper[], s: LiveShip): Promise<Quote[]> { const [quotes, rules] = await Promise.all([costQuotes(all, s), getRules()]); return quotes.map(q => ({ ...q, cost: q.eligible ? sellPaise(q.cost, q.code, rules) / 100 : 0 })); }
// Many sellers share these accounts, so pickup names and order numbers must be unique there. The pickup name follows the address: after an edit it is a
// new pickup for the courier, never the old address.
type Place = { id: string; addressLine: string; city: string; pincode: string; phone: string | null };
export const sharedPickup = <T extends Place>(p: T): T & { name: string } => ({ ...p, name: `VR ${createHash("sha256").update([p.id, p.addressLine, p.city, p.pincode, p.phone].join("|")).digest("hex").slice(0, 12)}` });
export const sharedOrderNo = (orderNo: string, orderId: string, attempt: number) => `${orderNo.slice(0, 22)}-${orderId.slice(-6)}${attempt > 1 ? `-${attempt}` : ""}`;

