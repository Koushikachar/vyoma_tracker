import { wooOrder } from "@/lib/seller/parcel";
// WooCommerce orders, read-only. Redirects are refused so a store cannot bounce us to an internal address; callers pass an origin checked by publicHttpsOrigin.
export async function wooOrders(origin: string, key: string, secret: string, limit = 100) {
  const r = await fetch(`${origin}/wp-json/wc/v3/orders?per_page=${limit}&status=processing,on-hold&orderby=date&order=desc`, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`, accept: "application/json" } }).catch(() => null);
  if (!r) throw new Error("Could not reach the store."); if (r.status === 401 || r.status === 403) throw new Error("The store rejected the keys. Check they have Read access."); if (!r.ok) throw new Error(`The store answered with an error (${r.status}).`);
  const j = await r.json().catch(() => null); if (!Array.isArray(j)) throw new Error("That address did not return WooCommerce orders."); return { good: (j as Parameters<typeof wooOrder>[0][]).map(wooOrder), left: 0 };
}
