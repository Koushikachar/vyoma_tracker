import { describe, it, expect, beforeAll } from "vitest";
import { encrypt, decrypt } from "@/lib/encryption/aes";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { newSecret, totp, verifyTotp } from "@/lib/auth/totp";
import { can } from "@/lib/auth/rbac";
import { track } from "@/lib/tracking/service";
import { rateLimit } from "@/lib/tracking/rate-limit";
beforeAll(() => { process.env.CARRIER_CREDENTIAL_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64"); });
describe("crypto", () => {
  it("AES round trips and rejects tampering", () => { const c = encrypt("secret"); expect(decrypt(c)).toBe("secret");
    expect(() => decrypt(c.slice(0, -2) + "AA")).toThrow(); });
  it("password hashing", () => { const h = hashPassword("pw"); expect(verifyPassword("pw", h)).toBe(true); expect(verifyPassword("x", h)).toBe(false); });
  it("TOTP validates current code, rejects stale", () => { const s = newSecret(); expect(verifyTotp(s, totp(s))).toBe(true);
    expect(verifyTotp(s, totp(s, Date.now() - 300_000))).toBe(false); });
});
describe("rbac", () => { it("enforces roles", () => { expect(can("SUPPORT", "apikeys")).toBe(false); expect(can("SUPER_ADMIN", "users")).toBe(true); expect(can("ANALYST", "analytics")).toBe(true); }); });
const cases: [string, string][] = [["ORDER","ORDER_CREATED"],["PICKED","PICKED_UP"],["INTRANSIT","IN_TRANSIT"],["DESTINATION","AT_DESTINATION_HUB"],
  ["OUTFORDELIVERY","OUT_FOR_DELIVERY"],["DELIVERED","DELIVERED"],["ATTEMPTED","DELIVERY_ATTEMPTED"],["EXCEPTION","EXCEPTION"],["RTO","RTO"],["RETURNED","RETURNED"],["UNKNOWN","UNKNOWN"]];
describe("tracking", () => {
  for (const [s, st] of cases) it(`normalizes ${s}`, async () => expect((await track(`VYT-${s}-1001`)).shipment.currentStatus).toBe(st));
  it("not found", async () => await expect(track("VYT-NOTFOUND-1001")).rejects.toMatchObject({ code: "SHIPMENT_NOT_FOUND" }));
  it("outage", async () => await expect(track("VYT-OUTAGE-1001")).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" }));
  it("carrier rate limit", async () => await expect(track("VYT-RATE-LIMIT-1001")).rejects.toMatchObject({ code: "RATE_LIMITED" }));
  it("invalid id", async () => await expect(track("!!")).rejects.toMatchObject({ code: "INVALID_TRACKING_ID" }));
  it("low confidence asks for carrier", async () => await expect(track("ABCDEF123456")).rejects.toMatchObject({ code: "CARRIER_REQUIRED" }));
  it("limiter blocks (memory fallback)", async () => { delete process.env.DATABASE_URL; let ok = true; for (let i = 0; i < 5; i++) ok = await rateLimit("t", 3); expect(ok).toBe(false); });
});
import { delhivery } from "@/lib/carriers/delhivery";
describe("delhivery", () => {
  it("is not live without a key", () => { delete process.env.DELHIVERY_API_KEY; delete process.env.DELHIVERY_B2B_PASSWORD; expect(delhivery.isConfigured()).toBe(false); });
  it("normalizes a sample payload", () => {
    const payload = { ShipmentData: [{ Shipment: { Status: { Status: "Delivered", StatusDateTime: "2026-10-04T10:00:00" }, Origin: "Hyderabad", Destination: "Bengaluru",
      Scans: [{ ScanDetail: { Scan: "Manifested", ScanDateTime: "2026-10-01T09:00:00", ScannedLocation: "HYD" } }, { ScanDetail: { Scan: "Delivered", ScanDateTime: "2026-10-04T10:00:00", ScannedLocation: "BLR" } }] } }] };
    const n = delhivery.normalize({ carrier: "delhivery", payload, latencyMs: 1 }, "123456789012");
    expect(n.currentStatus).toBe("DELIVERED"); expect(n.events.map(e => e.status)).toEqual(["ORDER_CREATED", "DELIVERED"]); });
});
import { safeBaseUrl } from "@/lib/carriers/credentials";
describe("credentials", () => { it("restricts base URLs (SSRF guard)", () => {
  expect(safeBaseUrl("https://track.delhivery.com", "delhivery.com")).toBe("https://track.delhivery.com");
  expect(safeBaseUrl("https://evil.com", "delhivery.com")).toBeUndefined(); expect(safeBaseUrl("http://track.delhivery.com", "delhivery.com")).toBeUndefined();
  expect(safeBaseUrl("https://delhivery.com.evil.com", "delhivery.com")).toBeUndefined(); }); });
import { generateCodes, hashCode } from "@/lib/auth/recovery";
describe("recovery codes", () => { it("are unique, well formed, and hash case/dash-insensitively", () => {
  const c = generateCodes(); expect(new Set(c).size).toBe(10); expect(c.every(x => /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(x))).toBe(true);
  expect(hashCode(c[0])).toBe(hashCode(c[0].toLowerCase().replace("-", " "))); }); });
import { settingsSchema } from "@/lib/settings";
describe("settings", () => { it("applies defaults and rejects out-of-range values", () => {
  expect(settingsSchema.parse({})).toMatchObject({ cacheSeconds: 300, maintenanceMode: false, publicRatePerMinute: 20 });
  expect(settingsSchema.safeParse({ publicRatePerMinute: 0 }).success).toBe(false); }); });
describe("rbac users", () => { it("only SUPER_ADMIN manages users", () => { expect(can("ADMIN", "users")).toBe(false); expect(can("SUPER_ADMIN", "users")).toBe(true); expect(can("SUPPORT", "contact")).toBe(true); expect(can("ANALYST", "contact")).toBe(false); }); });
import { dhl } from "@/lib/carriers/dhl"; import { ups } from "@/lib/carriers/ups";
describe("dhl/ups", () => {
  it("dhl normalizes", () => { const n = dhl.normalize({ carrier: "dhl", latencyMs: 1, payload: { status: { statusCode: "delivered", timestamp: "2026-10-03T10:00:00Z" }, origin: { address: { addressLocality: "Delhi" } }, destination: { address: { addressLocality: "Berlin" } },
    events: [{ timestamp: "2026-10-01T08:00:00Z", statusCode: "transit", description: "Departed facility" }, { timestamp: "2026-10-03T10:00:00Z", statusCode: "delivered", description: "Delivered" }] } }, "1234567890");
    expect(n.currentStatus).toBe("DELIVERED"); expect(n.events[0].status).toBe("IN_TRANSIT"); });
  it("ups detects 1Z and normalizes", async () => { expect((await ups.detect("1Z999AA10123456784")).confidence).toBeGreaterThan(0.9);
    const n = ups.normalize({ carrier: "ups", latencyMs: 1, payload: { activity: [{ date: "20261001", time: "090000", status: { type: "M", description: "Order Processed" } }, { date: "20261003", time: "141500", status: { type: "D", description: "Delivered" } }] } }, "1Z999AA10123456784");
    expect(n.currentStatus).toBe("DELIVERED"); expect(n.events[0].status).toBe("ORDER_CREATED"); });
});
import { buildWhere } from "@/lib/shipments-filter"; import { dayKey, weekdayLetter } from "@/lib/tz";
describe("filters and tz", () => {
  it("ignores bad status, handles mode", () => { expect(buildWhere({ status: "HACK" }).currentStatus).toBeUndefined(); expect(buildWhere({ status: "DELIVERED" }).currentStatus).toBe("DELIVERED"); expect(buildWhere({ mode: "test" }).carrierCode).toBe("vyoma_test"); });
  it("groups days in Indian time, not UTC", () => { const d = new Date("2026-10-05T20:00:00Z"); expect(dayKey(d, "Asia/Kolkata")).toBe("2026-10-06"); expect(dayKey(d, "UTC")).toBe("2026-10-05"); expect(weekdayLetter(d, "Asia/Kolkata")).toBe("T"); });
});
import { ship24 } from "@/lib/carriers/ship24";
describe("ship24", () => {
  it("maps milestones and keeps finer states", () => {
    const n = ship24.normalize({ carrier: "ship24", latencyMs: 1, payload: { shipment: { statusMilestone: "delivered", originCountryCode: "IN", recipient: { city: "Bengaluru" }, destinationCountryCode: "IN" },
      events: [{ occurrenceDatetime: "2026-10-01T08:00:00Z", status: "Picked up by courier", statusMilestone: "in_transit", courierCode: "delhivery" }, { occurrenceDatetime: "2026-10-03T08:00:00Z", status: "Delivered", statusMilestone: "delivered" }] } }, "123456789012");
    expect(n.currentStatus).toBe("DELIVERED"); expect(n.events[0].status).toBe("PICKED_UP"); expect(n.carrier.name).toContain("delhivery"); });
  it("is a fallback, never a sure detection", async () => { expect((await ship24.detect("X")).confidence).toBeLessThan(0.6); });
});
import { ekart, parseEkartCred } from "@/lib/carriers/ekart";
describe("ekart", () => {
  it("detects Ekart prefixes only", async () => { expect((await ekart.detect("FMPP1234567890")).confidence).toBeGreaterThanOrEqual(0.6); expect((await ekart.detect("LUAP0001234567")).confidence).toBeGreaterThanOrEqual(0.6); expect((await ekart.detect("123456789012")).confidence).toBe(0); });
  it("normalizes ms timestamps, events and EDD", () => {
    const n = ekart.normalize({ carrier: "ekart", latencyMs: 1, payload: { _id: "FMPP1", edd: Date.UTC(2026, 10, 30), track: { status: "Out For Delivery", ctime: Date.UTC(2026, 10, 28), desc: "Out for delivery",
      details: [{ status: "In Transit", ctime: Date.UTC(2026, 10, 27), desc: "Shipment dispatched", location: "Mumbai" }, { status: "Picked Up", ctime: Date.UTC(2026, 10, 26), desc: "Picked up", location: "Pune" }] } } }, "FMPP1");
    expect(n.currentStatus).toBe("OUT_FOR_DELIVERY"); expect(n.events.map(e => e.status)).toEqual(["PICKED_UP", "IN_TRANSIT"]); expect(n.origin).toBe("Pune"); expect(n.estimatedDeliveryAt).toBe("2026-11-30T00:00:00.000Z"); });
  it("parses account credentials (password may contain ':') and legacy tokens", () => {
    expect(parseEkartCred("CID:user@x.in:pa:ss")).toEqual({ clientId: "CID", username: "user@x.in", password: "pa:ss" }); expect(parseEkartCred("tok123")).toEqual({ token: "tok123" }); });
  it("normalizes the account (elite) response, IST dates and delivered flag", () => {
    const n = ekart.normalize({ carrier: "ekart", latencyMs: 1, payload: { kind: "elite", entry: { delivered: true, expected_delivery_date: "2026-11-30 23:59:59",
      history: [{ status: "Delivered", event_date: "2026-11-29 18:00:00", public_description: "Delivered to customer", city: "Bengaluru" }, { status: "Shipment picked up", event_date_iso8601: "2026-11-26T10:00:00+05:30", city: "Pune" }] } } }, "WB1");
    expect(n.currentStatus).toBe("DELIVERED"); expect(n.events.map(e => e.status)).toEqual(["PICKED_UP", "DELIVERED"]); expect(n.events[1].eventTime).toBe("2026-11-29T12:30:00.000Z"); expect(n.origin).toBe("Pune"); expect(n.estimatedDeliveryAt).toBe("2026-11-30T18:29:59.000Z"); });
  it("signs in once with the client ID, reuses the token, and tracks via the account endpoint", async () => {
    const env = { ...process.env }; Object.assign(process.env, { EKART_CLIENT_ID: "CID", EKART_USERNAME: "u", EKART_PASSWORD: "p" });
    const calls: string[] = []; const orig = globalThis.fetch;
    globalThis.fetch = (async (url: string, init?: RequestInit) => { calls.push(`${init?.method ?? "GET"} ${new URL(url).pathname}`);
      if (url.includes("/auth/token/CID")) return new Response(JSON.stringify({ access_token: "T1", expires_in: 86400 }));
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer T1");
      return new Response(JSON.stringify({ WB9: { history: [{ status: "In Transit", event_date: "2026-11-27 09:00:00", city: "Nagpur" }] } })); }) as typeof fetch;
    try { const a = await ekart.fetchTracking("WB9"); await ekart.fetchTracking("WB9");
      expect((a.payload as any).kind).toBe("elite"); expect(calls.filter(c => c.includes("/auth/token/")).length).toBe(1); expect(calls).toContain("GET /data/v1/elite/track/WB9"); }
    finally { globalThis.fetch = orig; process.env = env; } });
});
describe("via ship24", () => { it("routes carriers without adapters to Ship24, which is not configured here", async () => {
  delete process.env.SHIP24_API_KEY; for (const c of ["bluedart", "shadowfax", "dtdc"]) await expect(track("123456789012", c)).rejects.toMatchObject({ code: "UNSUPPORTED_CARRIER" }); }); });
import { getCred } from "@/lib/carriers/credentials"; import { istDate } from "@/lib/carriers/http"; import { xpressbees, splitCred, xbLogin } from "@/lib/carriers/xpressbees"; import { delhiveryQuotes, xpressbeesQuotes } from "@/lib/seller/live-rates"; import { rankQuotes } from "@/lib/seller/recommend";
const withEnv = async (v: Record<string, string>, f: () => unknown) => { const old = { ...process.env }; Object.assign(process.env, v); try { await f(); } finally { process.env = old; } };
const withFetch = async (fake: (url: string, init?: RequestInit) => Response, f: () => unknown) => { const o = globalThis.fetch; globalThis.fetch = (async (u: string, i?: RequestInit) => fake(String(u), i)) as typeof fetch; try { await f(); } finally { globalThis.fetch = o; } };
const J = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
describe("carrier keys from env", () => { it("reads every carrier's key", () => withEnv({ EKART_CLIENT_ID: "c", EKART_USERNAME: "u", EKART_PASSWORD: "p", DELHIVERY_API_KEY: "d1", XPRESSBEES_EMAIL: "a@b.in", XPRESSBEES_PASSWORD: "x:y", SHIP24_API_KEY: "s1", DHL_API_KEY: "h1", FEDEX_API_KEY: "f", FEDEX_API_SECRET: "g", UPS_CLIENT_ID: "i", UPS_CLIENT_SECRET: "j" }, () =>
  expect(["ekart", "delhivery", "xpressbees", "ship24", "dhl", "fedex", "ups"].map(c => getCred(c)?.token)).toEqual(["c:u:p", "d1", "a@b.in:x:y", "s1", "h1", "f:g", "i:j"]))); });
describe("delhivery status words", () => { const st = (Status: string, Instructions = "") => delhivery.normalize({ carrier: "delhivery", latencyMs: 1, payload: { ShipmentData: [{ Shipment: { Status: { Status, Instructions, StatusDateTime: "2026-12-01T10:00:00.001" }, Scans: [] } }] } }, "1");
  it("never shows a failed or returned parcel as delivered", () => { expect(st("Undelivered").currentStatus).toBe("DELIVERY_ATTEMPTED"); expect(st("Pending", "Not delivered, customer absent").currentStatus).toBe("DELIVERY_ATTEMPTED"); expect(st("RTO", "Delivered to seller").currentStatus).toBe("RETURNED"); expect(st("Delivered").currentStatus).toBe("DELIVERED"); expect(st("Dispatched").currentStatus).toBe("OUT_FOR_DELIVERY"); });
  it("reads times without a timezone as Indian time", () => { expect(st("Delivered").lastUpdatedAt).toBe("2026-12-01T04:30:00.001Z"); expect(istDate("2026-12-03")).toBe("2026-12-02T18:30:00.000Z"); expect(istDate("2026-12-03T04:30:00+0530")).toBe("2026-12-02T23:00:00.000Z"); expect(istDate("junk")).toBeUndefined(); }); });
describe("delhivery b2b", () => { const box = (o = {}) => ({ status: "PICKED_UP", location: "Surat", wbn: "1", estimated_date: "2026-12-05T23:59:59", pickup_date: "2026-12-01T13:51:53", manifested_date: "2026-11-30T16:52:15", scan_remark: "Vehicle departed", scan_timestamp: "2026-12-01T14:30:12", ...o });
  const env = { DELHIVERY_API_KEY: "b2c", DELHIVERY_B2B_USERNAME: "U", DELHIVERY_B2B_PASSWORD: "p:1" };
  it("tracks an LR number, signs in once and again when the token is refused", () => withEnv(env, () => { let logins = 0, refuse = false; return withFetch((u, i) => { if (u.endsWith("/ums/login")) { logins++; expect(JSON.parse(String(i?.body))).toEqual({ username: "U", password: "p:1" }); return J({ success: true, data: { jwt: "T" + logins } }); }
    if (refuse) { refuse = false; return J({}, 400); } return J({ success: true, data: { lrnum: "123456789", status: "PICKED_UP", wbns: [box(), box({ wbn: "2" })] } }); }, async () => {
    const n = delhivery.normalize(await delhivery.fetchTracking("123456789"), "123456789"); expect(n.currentStatus).toBe("PICKED_UP"); expect(n.events.map(e => e.description)).toEqual(["Shipment booked (2 boxes)", "Picked up", "Vehicle departed"]); expect(n.estimatedDeliveryAt).toBe("2026-12-05T18:29:59.000Z");
    await delhivery.fetchTracking("123456789"); expect(logins).toBe(1); refuse = true; await delhivery.fetchTracking("123456789"); expect(logins).toBe(2); }); }));
  it("an unknown login is not reported as an unknown shipment", () => withEnv({ ...env, DELHIVERY_B2B_USERNAME: "other" }, () => withFetch(() => J({}, 404), () => expect(delhivery.fetchTracking("123456789")).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" }))));
  it("part delivery and unknown words are never shown as delivered", () => { const st = (status: string) => delhivery.normalize({ carrier: "delhivery", latencyMs: 1, payload: { lrnum: "1", status, wbns: [] } }, "1").currentStatus; expect([st("PART_DEL"), st("SOMETHING_NEW"), st("DELIVERED")]).toEqual(["EXCEPTION", "UNKNOWN", "DELIVERED"]); });
});
describe("xpressbees", () => {
  it("splits email and password once", () => expect(splitCred("a@b.in:p:w")).toEqual({ email: "a@b.in", password: "p:w" }));
  it("signs in once, tracks, and normalizes", () => withEnv({ XPRESSBEES_EMAIL: "t1@b.in", XPRESSBEES_PASSWORD: "p" }, () => { let logins = 0; return withFetch(u => u.endsWith("/users/login") ? (logins++, J({ status: true, data: "T" })) : J({ status: true, data: { status: "out for delivery", history: [{ status_code: "OFD", location: "Pune", event_time: "2026-12-02 09:00", message: "Out for delivery" }, { status_code: "IT", location: "Surat", event_time: "2026-12-01 09:00", message: "In transit" }] } }), async () => {
    const n = xpressbees.normalize(await xpressbees.fetchTracking("1"), "1"); await xpressbees.fetchTracking("1"); expect(logins).toBe(1); expect(n.currentStatus).toBe("OUT_FOR_DELIVERY"); expect(n.events.map(e => e.status)).toEqual(["IN_TRANSIT", "OUT_FOR_DELIVERY"]); expect(n.origin).toBe("Surat"); }); }));
  it("treats a validation-style 404 as not found, and a wrong password never reuses a token", () => withFetch((u, i) => u.endsWith("/users/login") ? (String(i?.body).includes("good") ? J({ status: true, data: "T" }) : J({ status: false, message: "Invalid" }, 404)) : J({ status: false, message: "AWB not found" }, 404), async () => {
    await withEnv({ XPRESSBEES_EMAIL: "t2@b.in", XPRESSBEES_PASSWORD: "good" }, () => expect(xpressbees.fetchTracking("9")).rejects.toMatchObject({ code: "SHIPMENT_NOT_FOUND" })); await expect(xbLogin("t2@b.in", "bad")).rejects.toMatchObject({ code: "PROVIDER_UNAVAILABLE" }); })); });
describe("live prices", () => { const s = { origin: "395003", pincode: "560001", weightKg: 0.5, cod: false, amount: 500 };
  it("delhivery: prices surface and express, reports unserviceable pincodes, never invents a price", async () => {
    await withFetch(u => u.includes("pin-codes") ? J({ delivery_codes: [{ postal_code: { pre_paid: "Y", cod: "Y" } }] }) : J([{ total_amount: u.includes("md=S") ? 60 : 95.5 }]), async () => expect((await delhiveryQuotes("t", s)).map(q => [q.courier, q.cost, q.eligible])).toEqual([["Delhivery Surface", 60, true], ["Delhivery Express", 95.5, true]]));
    await withFetch(u => u.includes("pin-codes") ? J({ delivery_codes: [] }) : J([{ total_amount: 60 }]), async () => expect((await delhiveryQuotes("t", s)).some(q => q.eligible)).toBe(false));
    await withFetch(u => u.includes("pin-codes") ? J({}) : new Response("<xml/>"), async () => expect((await delhiveryQuotes("t", s)).every(q => !q.eligible && q.reasons.length === 1)).toBe(true)); });
  it("xpressbees: lists services and surfaces a rejected login", async () => {
    await withFetch(u => u.endsWith("/users/login") ? J({ status: true, data: "T" }) : J({ status: true, data: [{ name: "Surface 0.5 KG", total_charges: "55.2", chargeable_weight: 500 }, { name: "Air", total_charges: null }] }), async () => expect((await xpressbeesQuotes("q1@b.in", "p", s)).map(q => [q.courier, q.cost])).toEqual([["Xpressbees Surface 0.5 KG", 55.2]]));
    await withFetch(u => u.endsWith("/users/login") ? J({ status: true, data: "T" }) : J({ status: false, data: "Destination Pincode Not Servicable." }), async () => expect((await xpressbeesQuotes("q3@b.in", "p", s))[0]).toMatchObject({ eligible: false, reasons: ["Destination Pincode Not Servicable."] }));
    await withFetch(() => J({ status: false }, 401), async () => expect((await xpressbeesQuotes("q2@b.in", "p", s))[0].reasons[0]).toContain("not available right now")); });
  it("ranks prices without a delivery time: cheapest by price, last for fastest", () => { const q = (courier: string, cost: number, etaDays: number | null) => ({ courier, cost, etaDays, eligible: true, reasons: [], parts: "", perf: null }); const l = [q("Live", 50, null), q("Card", 70, 3)];
    expect(rankQuotes([...l], "cheapest").ranked[0].courier).toBe("Live"); expect(rankQuotes([...l], "fastest").ranked[0].courier).toBe("Card"); expect(rankQuotes([q("A", 50, null), q("B", 70, null)], "best").ranked[0].courier).toBe("A"); }); });
