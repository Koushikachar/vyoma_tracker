"use client";
import { useState } from "react";
import { CARD, INPUT as inp, Notice } from "@/components/ui";
import LogoUpload from "@/components/seller/LogoUpload";
import { useOrders } from "@/components/seller/use-orders";
export type Brand = { brandName: string; brandColor: string; supportContact: string; bannerText: string; bannerUrl: string };
// How the customer's tracking page looks.
export default function Branding({ name, initial, merchantId, logoVersion, allowed, plans }: { name: string; initial: Brand; merchantId: string; logoVersion: number | null; allowed: boolean; plans: () => void }) {
  const { msg, act } = useOrders(), [brand, setBrand] = useState(initial);
  return (<details className={CARD}><summary className="cursor-pointer font-semibold">Branded tracking page</summary>
      <p className="mt-2 text-sm text-muted">Customers see this name, colour, logo, support contact and banner on the link you send them (use &quot;Copy link&quot; on any order).</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto]">
        <input className={inp} placeholder={`Brand name (default: ${name})`} maxLength={60} value={brand.brandName} onChange={e => setBrand({ ...brand, brandName: e.target.value })} aria-label="Brand name" />
        <label className="flex h-11 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm text-muted">Colour<input type="color" value={brand.brandColor} onChange={e => setBrand({ ...brand, brandColor: e.target.value })} aria-label="Brand colour" className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
        <input className={inp} placeholder="Support email, phone or link" maxLength={120} value={brand.supportContact} onChange={e => setBrand({ ...brand, supportContact: e.target.value })} aria-label="Support contact" />
        <input className={`${inp} sm:col-span-2`} placeholder="Banner message (optional), e.g. 10% off your next order: code THANKS10" maxLength={120} value={brand.bannerText} onChange={e => setBrand({ ...brand, bannerText: e.target.value })} aria-label="Banner message" />
        <input className={inp} type="url" placeholder="Banner link (https://…)" maxLength={300} value={brand.bannerUrl} onChange={e => setBrand({ ...brand, bannerUrl: e.target.value })} aria-label="Banner link" />
        <button disabled={!allowed} onClick={() => act({ action: "brand", ...brand }, "Brand settings saved.")} className="btn-primary h-11 rounded-xl">Save</button></div>
      {!allowed && <p className="mt-2 text-xs text-muted">Branded tracking is part of the Growth plan. <button onClick={plans} className="font-medium text-brand underline">See plans</button></p>}
      <LogoUpload merchantId={merchantId} version={logoVersion} allowed={allowed} /><div className="mt-3"><Notice msg={msg} /></div></details>);
}
