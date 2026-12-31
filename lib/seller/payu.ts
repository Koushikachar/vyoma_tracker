import { createHash, randomBytes } from "crypto";
// PayU India, hosted checkout. The seller pays on PayU's own page; afterwards we ask PayU's verify service what really happened.
// Settings: PAYU_KEY and PAYU_SALT from the PayU dashboard, and PAYU_MODE=live for real money (anything else uses PayU's test system).
export const payuLive = () => process.env.PAYU_MODE === "live";
export const payuReady = () => !!(process.env.PAYU_KEY && process.env.PAYU_SALT);
const sha512 = (s: string) => createHash("sha512").update(s).digest("hex");
export const newTxnid = () => `VR${randomBytes(10).toString("hex")}`; // PayU allows up to 25 characters
// The form the browser posts to PayU. The hash proves the amount came from us; the salt never leaves the server.
export function checkoutForm(t: { txnid: string; amountPaise: number; productinfo: string; firstname: string; email: string; phone: string }, back: string) {
  const key = process.env.PAYU_KEY!, amount = (t.amountPaise / 100).toFixed(2), firstname = t.firstname.replace(/[^A-Za-z0-9 .]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Seller"; // odd characters break PayU's hash check
  const hash = sha512([key, t.txnid, amount, t.productinfo, firstname, t.email, "", "", "", "", "", "", "", "", "", "", process.env.PAYU_SALT].join("|")); // key|txnid|amount|productinfo|firstname|email|udf1..udf5||||||SALT
  return { action: `${payuLive() ? "https://secure.payu.in" : "https://test.payu.in"}/_payment`, fields: { key, txnid: t.txnid, amount, productinfo: t.productinfo, firstname, email: t.email, phone: t.phone, surl: back, furl: back, hash } };
}
// What PayU itself says about a payment. null = PayU does not know it; a failure to ask throws, so "no answer" is never read as "not paid".
export async function verifyTxn(txnid: string): Promise<{ status: string; paise: number } | null> {
  const key = process.env.PAYU_KEY!, command = "verify_payment", hash = sha512([key, command, txnid, process.env.PAYU_SALT].join("|"));
  const r = await fetch(`${payuLive() ? "https://info.payu.in" : "https://test.payu.in"}/merchant/postservice.php?form=2`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ key, command, var1: txnid, hash }) });
  if (!r.ok) throw new Error(`PayU HTTP ${r.status}`); const j = await r.json(), t = j?.transaction_details?.[txnid]; if (Number(j?.status) !== 1 && !t) throw new Error(`PayU: ${String(j?.msg ?? "no answer").slice(0, 100)}`);
  if (!t || /not found/i.test(String(t.status))) return null; return { status: String(t.status).toLowerCase(), paise: Math.round(Number(t.amt ?? t.transaction_amount) * 100) || 0 };
}
