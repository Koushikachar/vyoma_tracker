import { z } from "zod";
// Who the seller is: shared by the form, the server and the GST invoice. The two digits are the GST state code, also the start of every GSTIN.
export const STATES: [string, string][] = [["35", "Andaman and Nicobar Islands"], ["37", "Andhra Pradesh"], ["12", "Arunachal Pradesh"], ["18", "Assam"], ["10", "Bihar"], ["04", "Chandigarh"], ["22", "Chhattisgarh"], ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["07", "Delhi"], ["30", "Goa"], ["24", "Gujarat"], ["06", "Haryana"], ["02", "Himachal Pradesh"], ["01", "Jammu and Kashmir"], ["20", "Jharkhand"], ["29", "Karnataka"], ["32", "Kerala"], ["38", "Ladakh"], ["31", "Lakshadweep"], ["23", "Madhya Pradesh"], ["27", "Maharashtra"], ["14", "Manipur"], ["17", "Meghalaya"], ["15", "Mizoram"], ["13", "Nagaland"], ["21", "Odisha"], ["34", "Puducherry"], ["03", "Punjab"], ["08", "Rajasthan"], ["11", "Sikkim"], ["33", "Tamil Nadu"], ["36", "Telangana"], ["16", "Tripura"], ["09", "Uttar Pradesh"], ["05", "Uttarakhand"], ["19", "West Bengal"]];
export const stateName = (code: string) => STATES.find(([c]) => c === code)?.[1] ?? "";
export const KINDS = { INDIVIDUAL: "Individual", PROPRIETOR: "Sole proprietor", PARTNERSHIP: "Partnership or LLP", COMPANY: "Company", OTHER: "Trust, society or other" } as const;
// The last character of a GSTIN is a check digit, so a typing mistake is caught here. It does not prove the number is registered.
export function validGstin(g: string) {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g) || !stateName(g.slice(0, 2))) return false; const C = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const sum = [...g.slice(0, 14)].reduce((s, c, i) => { const p = C.indexOf(c) * (i % 2 ? 2 : 1); return s + Math.floor(p / 36) + (p % 36); }, 0); return C[(36 - (sum % 36)) % 36] === g[14];
}
const up = (s: string) => s.toUpperCase().replace(/\s/g, ""); const t = (min: number, max: number) => z.string().trim().min(min).max(max);
export const gstinField = z.string().transform(up).refine(validGstin, "Please check the GST number. It has 15 characters.");
const state = z.string().refine(s => !!stateName(s), "Choose your state."); const pincode = z.string().regex(/^[1-9]\d{5}$/, "Please check the pincode.");
export const kycSchema = z.object({ kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]), legalName: t(3, 100), pan: z.string().transform(up).refine(p => /^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/.test(p), "Please check the PAN. It has 10 characters."),
  gstin: z.union([z.literal("").transform(() => undefined), gstinField]).optional(), address: t(10, 200), city: t(2, 60), state, pincode })
  .refine(k => !k.gstin || k.gstin.slice(2, 12) === k.pan, "The GST number belongs to a different PAN.").refine(k => !k.gstin || k.gstin.slice(0, 2) === k.state, "The GST number is from a different state.").refine(k => k.pan[3] === "P" || (k.kind !== "INDIVIDUAL" && k.kind !== "PROPRIETOR"), "This PAN is not a person's PAN. Choose your business type.");
export type Kyc = z.infer<typeof kycSchema>;
