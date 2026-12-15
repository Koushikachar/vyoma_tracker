import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
const db = vi.hoisted(() => ({ orders: [] as any[], conns: [] as any[] }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { order: { findMany: async ({ where }: any) => db.orders.filter(o => o.awb === where.awb && (typeof where.carrierCode === "string" ? o.carrierCode === where.carrierCode : where.carrierCode.in.includes(o.carrierCode))) }, connection: { findMany: async ({ where }: any) => db.conns.filter(c => where.merchantId.in.includes(c.merchantId)) }, shipment: { findUnique: async () => null } } }));
vi.mock("@/lib/settings", () => ({ getSettings: async () => ({ maintenanceMode: false, cacheSeconds: 0 }) }));
import { encrypt } from "@/lib/encryption/aes"; import { track } from "@/lib/tracking/service"; import { getCred, withCred } from "@/lib/carriers/credentials";
const J = (x: unknown) => new Response(JSON.stringify(x)); const env = { ...process.env }, realFetch = globalThis.fetch; let used: string[] = [];
const owner: Record<string, string> = { "111111111111": "tokA", "222222222222": "tokB", "333333333333": "platform" }; // which Delhivery account booked which parcel
beforeEach(() => { used = []; for (const k of ["SHIP24_API_KEY", "DELHIVERY_B2B_USERNAME", "DELHIVERY_B2B_PASSWORD"]) delete process.env[k];
  Object.assign(process.env, { DATABASE_URL: "test", DELHIVERY_API_KEY: "platform", CARRIER_CREDENTIAL_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64") });
  db.conns = [{ merchantId: "A", kind: "DELHIVERY", encKey: encrypt("tokA"), encSecret: null }, { merchantId: "B", kind: "DELHIVERY", encKey: encrypt("tokB"), encSecret: null }];
  db.orders = [{ merchantId: "A", awb: "111111111111", carrierCode: "delhivery" }, { merchantId: "B", awb: "222222222222", carrierCode: "delhivery" }];
  globalThis.fetch = (async (u: string, i: RequestInit) => { const key = String((i.headers as any).Authorization).replace("Token ", ""); used.push(key); await new Promise(r => setTimeout(r, 5)); const id = new URL(u).searchParams.get("waybill")!;
    return J(owner[id] === key ? { ShipmentData: [{ Shipment: { Status: { Status: "In Transit", Instructions: key, StatusDateTime: "2026-12-01T10:00:00" }, Scans: [] } }] } : { Success: false }); }) as typeof fetch; });
afterEach(() => { process.env = { ...env }; globalThis.fetch = realFetch; });
describe("tracking with the seller's own courier login", () => {
  it("uses the seller's login for their order, and falls back to ours", async () => { expect((await track("111111111111", "delhivery", { merchantId: "A" })).shipment.currentStatus).toBe("IN_TRANSIT"); expect(used).toEqual(["tokA"]);
    used = []; await track("333333333333", "delhivery", { merchantId: "A" }); expect(used).toEqual(["tokA", "platform"]); });
  it("public page: finds the seller who shipped the parcel, also when we have no account with that courier", async () => { await track("222222222222"); expect(used).toEqual(["platform", "tokB"]); delete process.env.DELHIVERY_API_KEY; used = []; await track("222222222222", "delhivery"); expect(used).toEqual(["tokB"]); });
  it("never uses another seller's login for a seller's order", async () => { await expect(track("222222222222", "delhivery", { merchantId: "A" })).rejects.toMatchObject({ code: "SHIPMENT_NOT_FOUND" }); expect(used).not.toContain("tokB"); });
  it("keeps parallel lookups apart, and the login does not leak out", async () => { await Promise.all([track("111111111111", "delhivery", { merchantId: "A" }), track("222222222222", "delhivery", { merchantId: "B" })]); expect([...used].sort()).toEqual(["tokA", "tokB"]); withCred({ code: "delhivery", token: "x" }, () => expect(getCred("delhivery")?.token).toBe("x")); expect(getCred("delhivery")?.token).toBe("platform"); });
  it("9-digit LR numbers use the seller's B2B login", async () => { db.conns.push({ merchantId: "A", kind: "DELHIVERY_B2B", encKey: encrypt("U:p"), encSecret: null }); const urls: string[] = []; globalThis.fetch = (async (u: string) => { urls.push(u); return J(u.endsWith("/ums/login") ? { data: { jwt: "T" } } : { data: { lrnum: "324000001", status: "RETURN_DELIVERED", wbns: [] } }); }) as typeof fetch;
    expect((await track("324000001", "delhivery", { merchantId: "A" })).shipment.currentStatus).toBe("RETURNED"); expect(urls.every(u => u.startsWith("https://ltl-clients-api.delhivery.com/"))).toBe(true); });
  it("unknown parcels still give a clear answer", async () => { delete process.env.DELHIVERY_API_KEY; await expect(track("999999999999", "delhivery")).rejects.toMatchObject({ code: "UNSUPPORTED_CARRIER" }); });
});
