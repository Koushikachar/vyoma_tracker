import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { applyRules, fits, readRules } from "@/lib/seller/courier-rules";
import { mergeLabels } from "@/lib/seller/labels";
// Seller courier rules reorder and hide couriers; the label merge makes one PDF from any mix of courier labels.
const q = (code: string) => ({ code, eligible: true, reasons: [] as string[] });
const list = () => ({ ranked: [q("xpressbees"), q("ekart"), q("delhivery")], rejected: [] as ReturnType<typeof q>[] });
const parcel = { cod: true, amount: 2500, pincode: "790001", weightKg: 1 };
describe("courier rules", () => {
  it("first fitting rule puts preferred couriers first and hides blocked ones", () => {
    const rules = readRules([{ name: "Small", maxKg: 0.5, prefer: ["ekart"] }, { name: "Big COD", pay: "cod", minValue: 2000, pincodes: ["79"], prefer: ["delhivery"], block: ["xpressbees"] }]);
    const r = applyRules(list(), rules, parcel);
    expect(r.rule).toBe("Big COD"); expect(r.ranked.map(x => x.code)).toEqual(["delhivery", "ekart"]);
    expect(r.rejected).toEqual([{ code: "xpressbees", eligible: false, reasons: ['Hidden by your rule "Big COD"'] }]);
  });
  it("no rule fits: order unchanged", () => {
    const r = applyRules(list(), readRules([{ pay: "prepaid", prefer: ["delhivery"] }]), parcel);
    expect(r.rule).toBeNull(); expect(r.ranked.map(x => x.code)).toEqual(["xpressbees", "ekart", "delhivery"]);
  });
  it("checks each condition", () => {
    const [r] = readRules([{ pay: "cod", minValue: 100, maxValue: 3000, pincodes: ["11", "79"], maxKg: 2 }]);
    expect(fits(r, parcel)).toBe(true);
    for (const p of [{ cod: false }, { amount: 50 }, { amount: 5000 }, { pincode: "400001" }, { weightKg: 3 }]) expect(fits(r, { ...parcel, ...p })).toBe(false);
  });
  it("bad saved data reads as no rules", () => { expect(readRules({ x: 1 })).toEqual([]); expect(readRules([{ prefer: ["dhl"] }])).toEqual([]); expect(readRules(null)).toEqual([]); });
});
describe("label merge", () => {
  it("joins PDFs and pictures, skips broken ones", async () => {
    const one = await PDFDocument.create(); one.addPage([288, 432]); one.addPage([288, 432]);
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const out = await mergeLabels([{ pdf: Buffer.from(await one.save()).toString("base64") }, { images: [png, "bad"] }, { pdf: Buffer.from("nope").toString("base64") }, { url: "http://insecure.example/x.pdf" }]);
    expect((await PDFDocument.load(out!)).getPageCount()).toBe(3);
    expect(await mergeLabels([{ url: "http://x/y.pdf" }])).toBeNull();
  });
});
