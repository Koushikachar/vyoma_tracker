import { describe, it, expect } from "vitest";
import { assessRisk, bucket } from "@/lib/seller/risk";
import { readCsv, cell, num } from "@/lib/seller/csv";
import { activePlan, PLANS } from "@/lib/seller/plans";
import { chargeableWeight } from "@/lib/seller/weight";
describe("RTO risk", () => {
  it("rates a clean prepaid order Low", () => expect(assessRisk({ paymentType: "PREPAID", amount: 900, phone: "9876543210", pincode: "560001" }).level).toBe("LOW"));
  it("rates a high-value COD order Medium and explains why", () => { const r = assessRisk({ paymentType: "COD", amount: 5000, phone: "9876543210", pincode: "560001" }); expect(r.level).toBe("MEDIUM"); expect(r.reasons.join()).toMatch(/High COD value/); });
  it("rates COD with a bad pincode High", () => expect(assessRisk({ paymentType: "COD", amount: 500, phone: "9876543210", pincode: "12" }).level).toBe("HIGH"));
  it("flags an invalid phone", () => expect(assessRisk({ paymentType: "PREPAID", amount: 1, phone: "123", pincode: "560001" }).reasons).toContain("Phone number looks invalid"));
});
describe("status buckets", () => { it("maps carrier statuses", () => { expect(bucket("DELIVERED")).toBe("DELIVERED"); expect(bucket("RTO")).toBe("RTO"); expect(bucket("EXCEPTION")).toBe("NDR"); expect(bucket("IN_TRANSIT")).toBe("IN_TRANSIT"); }); });
describe("CSV", () => {
  it("reads quoted fields and normalises headers", () => { const r = readCsv('Order No,Customer Name\n"A-1","Rao, Asha"\n'); expect(r[0].orderno).toBe("A-1"); expect(r[0].customername).toBe("Rao, Asha"); });
  it("returns nothing for an empty file", () => expect(readCsv("")).toEqual([]));
  it("neutralises formula injection in exports", () => { expect(cell("=SUM(A1)")).toBe(`"'=SUM(A1)"`); expect(cell("@cmd")).toBe(`"'@cmd"`); expect(cell(-50)).toBe('"-50"'); expect(cell('a"b')).toBe('"a""b"'); });
  it("parses rupee amounts", () => { expect(num("₹1,499.50")).toBe(1499.5); expect(num("abc")).toBeNaN(); });
});
describe("plans", () => {
  const future = new Date(Date.now() + 864e5), past = new Date(Date.now() - 864e5);
  it("keeps an active paid plan", () => expect(activePlan({ plan: "GROWTH", planUntil: future })).toBe("GROWTH"));
  it("drops an expired plan to FREE", () => expect(activePlan({ plan: "SCALE", planUntil: past })).toBe("FREE"));
  it("treats unknown or missing plans as FREE", () => { expect(activePlan({ plan: "HACK", planUntil: future })).toBe("FREE"); expect(activePlan({ plan: "GROWTH", planUntil: null })).toBe("FREE"); });
  it("has increasing order limits", () => expect(PLANS.FREE.orders < PLANS.GROWTH.orders && PLANS.GROWTH.orders < PLANS.SCALE.orders).toBe(true));
});
describe("weight", () => {
  it("uses volumetric weight when higher, rounded up to the slab", () => { const r = chargeableWeight(30, 20, 15, 1, 5000, 0.5); expect(r.vol).toBeCloseTo(1.8); expect(r.charge).toBe(2); });
  it("uses actual weight when higher", () => expect(chargeableWeight(10, 10, 10, 2.2, 5000, 0.5).charge).toBe(2.5));
  it("does not over-round an exact slab multiple", () => expect(chargeableWeight(50, 40, 5, 0.5, 5000, 0.5).charge).toBe(2));
});

import { delhiveryQuotes, ekartQuotes, xpressbeesQuotes } from "@/lib/seller/live-rates"; import { ekartLogin } from "@/lib/carriers/ekart";
import { bookEkart, cancelEkart, ekartLabel, bookDelhivery, bookXpressbees, cancelDelhivery, delhiveryLabel, phone10 } from "@/lib/seller/booking";
describe("booking", () => {
  const J = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status }); const calls: { url: string; body: string }[] = [];
  const net = async (fake: (url: string) => Response | Promise<Response>, f: () => Promise<unknown>) => { const o = globalThis.fetch; calls.length = 0; globalThis.fetch = (async (u: string, i?: RequestInit) => { calls.push({ url: String(u), body: String(i?.body ?? "") }); return fake(String(u)); }) as typeof fetch; try { await f(); } finally { globalThis.fetch = o; } };
  const p = { orderNo: "#A&1", name: "Asha", phone: "9876543210", address: "12 MG Road; near park", city: "Pune", state: "Maharashtra", pincode: "411001", product: "Saree 50%", qty: 2, amount: 999, cod: true, weightKg: 0.5, l: 20, b: 15, h: 5 };
  const from = { name: "Main Warehouse", contactName: null, phone: "+91 98765 43210", addressLine: "1 Ring Road", city: "Surat", state: "Gujarat", pincode: "395003" };
  it("delhivery: sends clean fields, COD and grams, and returns the waybill", () => net(() => J({ success: true, packages: [{ status: "Success", waybill: "123" }] }), async () => {
    expect(await bookDelhivery("t", p, from, "E")).toEqual({ awb: "123", courier: "Delhivery", label: null }); const d = JSON.parse(new URLSearchParams(calls[0].body).get("data")!);
    expect(d.pickup_location).toEqual({ name: "Main Warehouse" }); expect(d.shipments[0]).toMatchObject({ order: "A 1", add: "12 MG Road near park", payment_mode: "COD", cod_amount: "999", weight: "500", shipping_mode: "Express" }); }));
  it("only a clear refusal is safe to retry; a timeout, crash or odd answer is not", async () => { const dl = () => bookDelhivery("t", p, from, "S"), xb = (mail: string) => bookXpressbees(mail, "p", p, from, "1");
    await net(() => J({ success: false, packages: [{ status: "Fail", remarks: ["Pincode not serviceable"] }] }), () => expect(dl()).rejects.toMatchObject({ sure: true, message: expect.stringContaining("Pincode not serviceable") }));
    await net(() => J({ success: false, rmk: "ClientWarehouse matching query does not exist." }), () => expect(dl()).rejects.toMatchObject({ sure: true, message: expect.stringContaining("Register pickup") }));
    await net(() => { throw new Error("timeout"); }, () => expect(dl()).rejects.toMatchObject({ sure: false })); await net(() => new Response("oops", { status: 502 }), () => expect(dl()).rejects.toMatchObject({ sure: false })); await net(() => J({}), () => expect(dl()).rejects.toMatchObject({ sure: false }));
    await net(u => u.endsWith("/users/login") ? J({ status: true, data: "T" }) : J({ status: false, message: "Low wallet balance" }), () => expect(xb("b1@b.in")).rejects.toMatchObject({ sure: true, message: expect.stringContaining("Low wallet") }));
    await net(u => { if (u.endsWith("/users/login")) return J({ status: true, data: "T" }); throw new Error("timeout"); }, () => expect(xb("b2@b.in")).rejects.toMatchObject({ sure: false })); await net(() => J({ status: false }, 401), () => expect(xb("b3@b.in")).rejects.toMatchObject({ sure: true })); });
  it("xpressbees: books the chosen courier and returns a safe label link", () => net(u => u.endsWith("/users/login") ? J({ status: true, data: "T" }) : J({ status: true, data: { awb_number: "777", label: "https://x.in/l.pdf" } }), async () => {
    expect(await bookXpressbees("b4@b.in", "p", p, from, "6")).toEqual({ awb: "777", courier: "Xpressbees", label: "https://x.in/l.pdf" }); expect(JSON.parse(calls[1].body)).toMatchObject({ courier_id: "6", collectable_amount: "999", package_weight: 500, pickup: { warehouse_name: "Main Warehouse", phone: "9876543210" }, consignee: { pincode: "411001" } }); }));
  const ek = (create: () => Response, saved: object[] = []) => (u: string) => u.includes("/auth/token/") ? J({ access_token: "T", expires_in: 86400 }) : u.endsWith("/addresses") ? J(saved) : u.endsWith("/api/v2/address") ? J({ status: true, alias: "Main Warehouse" }) : create(); const eb = () => bookEkart("C:u:p", "24ABCDE1234F1Z5", "Shop", { ...p, amount: 1050, gst: 5 }, { ...from, phone: "9123456780" }, "SURFACE");
  it("ekart: saves the pickup once, splits GST out of the price, and books", async () => { await net(ek(() => J({ status: true, tracking_id: "LUA1" })), async () => { expect(await eb()).toEqual({ awb: "LUA1", courier: "Ekart", label: null }); expect(calls.some(c => c.url.endsWith("/api/v2/address"))).toBe(true);
      expect(JSON.parse(calls.at(-1)!.body)).toMatchObject({ total_amount: 1050, tax_value: 50, taxable_amount: 1000, commodity_value: "1000", cod_amount: 1050, weight: 500, consignee_alternate_phone: "9123456780", pickup_location: { name: "Main Warehouse" }, drop_location: { phone: 9876543210, pin: 411001 } }); });
    await net(ek(() => J({ status: true, tracking_id: "LUA2" }), [{ alias: "main warehouse", pincode: 395003 }]), async () => { await eb(); expect(calls.some(c => c.url.endsWith("/api/v2/address"))).toBe(false); }); });
  it("ekart: only clear refusals are safe to retry, and a pickup name at another pincode is refused", async () => {
    await net(ek(() => J({ statusCode: 400, description: "Pincode not serviceable" }, 400)), () => expect(eb()).rejects.toMatchObject({ sure: true, message: expect.stringContaining("Pincode not serviceable") })); await net(ek(() => J({}, 502)), () => expect(eb()).rejects.toMatchObject({ sure: false })); await net(ek(() => { throw new Error("timeout"); }), () => expect(eb()).rejects.toMatchObject({ sure: false }));
    await net(ek(() => J({ status: true, tracking_id: "X" }), [{ alias: "Main Warehouse", pincode: 110001 }]), async () => { await expect(eb()).rejects.toMatchObject({ sure: true }); expect(calls.some(c => c.url.endsWith("/create"))).toBe(false); }); });
  it("ekart: a wrong password never reuses a good login, labels must be PDFs, cancel needs a yes", async () => { await net(ek(() => J({})), () => ekartLogin("C2:u:good")); await net(() => J({}, 401), () => expect(ekartLogin("C2:u:bad")).rejects.toBeTruthy());
    await net(ek(() => new Response("%PDF-1.4 x")), async () => expect(Buffer.from((await ekartLabel("C:u:p", "L1"))!, "base64").toString()).toBe("%PDF-1.4 x")); await net(ek(() => J({ error: 1 })), async () => expect(await ekartLabel("C:u:p", "L1")).toBeNull());
    await net(ek(() => J({ data: [{ status: false }] })), async () => expect(await cancelEkart("C:u:p", "L1")).toBe(false)); await net(ek(() => J({ data: [{ status: true }] })), async () => expect(await cancelEkart("C:u:p", "L1")).toBe(true)); });
  it("ekart: shows price with delivery days, but only where Ekart really delivers", async () => { const s = { origin: "395003", pincode: "110001", weightKg: 0.5, cod: true, amount: 999 }; const price = J.bind(null, [{ tat: { min: 5, max: 7 }, forwardDeliveredCharges: { totalForwardDeliveredEstimate: "100.30" } }]);
    const run = (drop: object) => { let q: Awaited<ReturnType<typeof ekartQuotes>> = []; return net(u => u.includes("/auth/token/") ? J({ access_token: "T" }) : u.includes("/api/v2/serviceability/395003") ? J({ status: true, details: { forward_pickup: true } }) : u.includes("/api/v2/serviceability/") ? J(drop) : price(), async () => { q = await ekartQuotes("C:u:p", s); }).then(() => q); };
    expect((await run({ status: true, details: { forward_drop: true, cod: true, max_cod_amount: 49999 } }))[0]).toMatchObject({ courier: "Ekart Surface", cost: 100.3, etaDays: 7, service: "SURFACE" });
    expect((await run({ status: false }))[0]).toMatchObject({ eligible: false, reasons: ["Does not deliver to this pincode"] }); expect((await run({ status: true, details: { forward_drop: true, cod: false } }))[0].reasons).toEqual(["No COD at this pincode"]); });
  it("delhivery and xpressbees: say clearly when the pickup pincode is the problem", async () => { const s = { origin: "576202", pincode: "110001", weightKg: 0.5, cod: false, amount: 1 }; const why = "Does not collect from your pickup pincode 576202";
    await net(u => J({ delivery_codes: u.includes("576202") ? [] : [{ postal_code: { pre_paid: "Y" } }] }), async () => expect((await delhiveryQuotes("t", s))[0].reasons).toEqual([why]));
    await net(u => u.endsWith("/users/login") ? J({ status: true, data: "T" }) : J({ status: false, data: "Origin Pincode Not Servicable." }), async () => expect((await xpressbeesQuotes("o1@b.in", "p", s))[0].reasons).toEqual([why])); });
  it("cancel needs a clear yes, labels must be https, phones must be Indian mobiles", async () => { await net(() => J({ status: false }), async () => expect(await cancelDelhivery("t", "1")).toBe(false)); await net(() => J({ status: true }), async () => expect(await cancelDelhivery("t", "1")).toBe(true));
    await net(() => J({ packages: [{ pdf_download_link: "javascript:alert(1)" }] }), async () => expect(await delhiveryLabel("t", "1")).toBeNull()); expect([phone10("+91 98765-43210"), phone10("12345")]).toEqual(["9876543210", null]); });
});
