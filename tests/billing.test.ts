import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db/prisma", () => ({ prisma: {} })); // the signature check never touches the database
import { createHash } from "crypto";
import { periodDays, periodPrice, YEARLY_MONTHS_CHARGED } from "@/lib/seller/plans";
import { checkoutForm } from "@/lib/seller/payu";
import { DEMO, demoOrderRows } from "@/lib/seller/demo";
import { withRisk } from "@/lib/seller/intake";
describe("yearly billing", () => {
  it("charges 10 months for a year and lasts 365 days", () => { expect(periodPrice(999, "YEARLY")).toBe(999 * YEARLY_MONTHS_CHARGED); expect(periodPrice(999, "MONTHLY")).toBe(999); expect(periodDays("YEARLY")).toBe(365); expect(periodDays("MONTHLY")).toBe(30); });
});
describe("PayU payment form", () => {
  it("signs exactly the fields PayU checks, in PayU's order, and never sends the salt", () => { Object.assign(process.env, { PAYU_KEY: "K1", PAYU_SALT: "S1", PAYU_MODE: "" }); const f = checkoutForm({ txnid: "VRabc", amountPaise: 50000, productinfo: "Vyoma Route wallet", firstname: "Asha & Co.", email: "a@t.in", phone: "9876543210" }, "https://x.in/api/payu/return");
    expect(f.action).toBe("https://test.payu.in/_payment"); expect(f.fields).toMatchObject({ key: "K1", txnid: "VRabc", amount: "500.00", firstname: "Asha Co.", surl: "https://x.in/api/payu/return", furl: "https://x.in/api/payu/return" });
    expect(f.fields.hash).toBe(createHash("sha512").update("K1|VRabc|500.00|Vyoma Route wallet|Asha Co.|a@t.in|||||||||||S1").digest("hex")); expect(JSON.stringify(f)).not.toContain("S1");
    process.env.PAYU_MODE = "live"; expect(checkoutForm({ txnid: "VRabc", amountPaise: 1, productinfo: "x", firstname: "A", email: "a@t.in", phone: "1" }, "u").action).toBe("https://secure.payu.in/_payment"); });
});
describe("demo data", () => {
  it("builds 12 DEMO- orders with valid test-carrier tracking numbers and mixed statuses", () => {
    const rows = demoOrderRows("m1").map(withRisk); expect(rows).toHaveLength(DEMO.length); expect(rows.every(r => r.orderNo.startsWith("DEMO-"))).toBe(true);
    expect(rows.filter(r => r.awb).every(r => /^VYT-[A-Z]+-\d+$/.test(r.awb!))).toBe(true); expect(new Set(rows.map(r => r.status)).size).toBeGreaterThanOrEqual(4); expect(rows.some(r => r.riskLevel === "HIGH")).toBe(true);
  });
});
