import { describe, expect, it } from "vitest";
import { parcelOf, wooOrder } from "@/lib/seller/parcel";
import { missing } from "@/lib/seller/ship-rules";
describe("saved parcel details", () => {
  it("reads a WooCommerce order from one address only, with the state's name", () => {
    const bill = { first_name: "Asha", last_name: "Rao", address_1: "1 Old Street", city: "Surat", state: "GJ", postcode: "395003", phone: "9876543210" };
    const o = wooOrder({ number: 7, billing: bill, shipping: { first_name: "Ravi", address_1: "12 MG Road", address_2: "Flat 4", city: "Pune", state: "MH", postcode: "411 001" }, payment_method: "cod", total: "999.00", line_items: [{ name: "Saree", quantity: 2 }, { name: "Scarf", quantity: 1 }] });
    expect(o).toEqual({ orderNo: "WC-7", customerName: "Ravi", phone: "9876543210", pincode: "411001", paymentType: "COD", amount: 999, parcel: { address: "12 MG Road, Flat 4", city: "Pune", state: "Maharashtra", product: "Saree, Scarf", qty: 3 } });
    expect(wooOrder({ id: 8, billing: bill, shipping: { address_1: "", postcode: "" } })).toMatchObject({ customerName: "Asha Rao", pincode: "395003", parcel: { city: "Surat", state: "Gujarat" } });
  });
  it("says exactly what an order still needs before it can be booked", () => {
    const o = { customerName: "Asha", phone: "+91 98765 43210", pincode: "411001", amount: 999 }, p = parcelOf({ address: "12 MG Road, Pune", city: "Pune", state: "Maharashtra", product: "Saree", weightKg: 0.5, l: 10, b: 10, h: 10 })!;
    expect(missing(o, p)).toEqual([]); expect(missing({ ...o, phone: "12345", amount: 60_000 }, { ...p, weightKg: 500, h: undefined })).toEqual(["phone", "weight up to 100 kg", "box size", "an e-way bill (book it as B2B)"]); expect(parcelOf({ address: "short" })).toBeUndefined();
  });
});
