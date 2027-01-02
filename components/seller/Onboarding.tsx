"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { CARD, INPUT, Notice, type Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
// First steps for a new seller: profile, pickup address, business check. Shown on the dashboard until all three are done.
const MONTHLY = ["Just starting", "1-100", "101-500", "501-1000", "1001-3000", "More than 3000"], WEIGHTS = ["Under 0.5 kg", "0.5-1 kg", "1-2 kg", "2-10 kg", "Over 10 kg"];
const CATEGORIES = ["Fashion and clothing", "Beauty and personal care", "Electronics", "Home and kitchen", "Books and stationery", "Food and groceries", "Health", "Jewellery", "Toys and baby", "Sports", "Auto parts", "Other"];
const CHANNELS = ["Own website", "Social media", "Marketplaces", "Shop or retail"];
export default function Onboarding({ brandName, profileDone, pickups, kyc, go, canEdit }: { brandName: string; profileDone: boolean; pickups: number; kyc: string | null; go: (v: "team" | "kyc") => void; canEdit: boolean }) {
  const r = useRouter(), [f, setF] = useState({ brandName, website: "", monthly: "", weights: [] as string[], category: "", channels: [] as string[] }), [busy, setBusy] = useState(false), [msg, setMsg] = useState<Msg>(null);
  const steps = [["Set up profile", profileDone], ["Pickup address", pickups > 0], ["Business check", kyc === "APPROVED"], ["Ready to ship", profileDone && pickups > 0 && kyc === "APPROVED"]] as const;
  const at = steps.findIndex(([, done]) => !done);
  const pick = (k: "weights" | "channels", v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v] });
  const chip = (on: boolean) => `h-10 rounded-full border px-4 text-sm transition ${on ? "border-brand bg-brand/10 font-medium text-brand" : "border-line text-muted hover:border-brand"}`;
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!f.monthly || !f.category) { setMsg({ ok: false, t: "Choose how many orders you ship and your product category." }); return; } setBusy(true); setMsg(null);
    const j = await postJson("/api/seller/orders", { action: "profile", ...f }); setBusy(false); if (j.success) r.refresh(); else setMsg({ ok: false, t: j.error!.message }); };
  if (at < 0) return null;
  return (<section className={CARD} aria-label="Get started">
    <ol className="flex items-start">{steps.map(([l, done], i) => <li key={l} className="relative flex flex-1 flex-col items-center text-center">
      {i > 0 && <span aria-hidden className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${i <= at ? "bg-emerald-500" : "bg-line"}`} />}
      <span className={`relative grid h-8 w-8 place-items-center rounded-full border-2 ${done ? "border-emerald-500 bg-emerald-500 text-white" : i === at ? "border-emerald-500 bg-card" : "border-line bg-card"}`}>{done ? <Check size={16} aria-hidden /> : <span className={`h-3 w-3 rounded-full ${i === at ? "bg-emerald-500" : "bg-line"}`} />}</span>
      <span className={`mt-2 text-xs font-medium ${i === at ? "text-emerald-600 dark:text-emerald-400" : done ? "" : "text-muted"}`}>{l}<span className="sr-only">{done ? " (done)" : i === at ? " (current step)" : ""}</span></span></li>)}</ol>
    <div className="mt-6">
      {at === 0 && (canEdit ? <form onSubmit={save} className="space-y-5"><div><h2 className="text-xl font-semibold">Set up your profile</h2><p className="text-sm text-muted">Help us tailor shipping to your business.</p></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Brand name<input className={`${INPUT} mt-1`} required maxLength={60} placeholder="Your brand or shop name" value={f.brandName} onChange={e => setF({ ...f, brandName: e.target.value })} /></label>
          <label className="text-sm">Website (optional)<input className={`${INPUT} mt-1`} type="url" maxLength={200} placeholder="https://" value={f.website} onChange={e => setF({ ...f, website: e.target.value })} /></label></div>
        <fieldset><legend className="text-sm">How many orders do you ship in a month?</legend><div className="mt-2 flex flex-wrap gap-2">{MONTHLY.map(x => <button key={x} type="button" aria-pressed={f.monthly === x} onClick={() => setF({ ...f, monthly: x })} className={chip(f.monthly === x)}>{x}</button>)}</div></fieldset>
        <fieldset><legend className="text-sm">Usual parcel weight (choose any)</legend><div className="mt-2 flex flex-wrap gap-2">{WEIGHTS.map(x => <button key={x} type="button" aria-pressed={f.weights.includes(x)} onClick={() => pick("weights", x)} className={chip(f.weights.includes(x))}>{x}</button>)}</div></fieldset>
        <label className="block max-w-md text-sm">Product category<select className={`field ${INPUT} mt-1`} value={f.category} onChange={e => setF({ ...f, category: e.target.value })}><option value="">Choose a category</option>{CATEGORIES.map(x => <option key={x}>{x}</option>)}</select></label>
        <fieldset><legend className="text-sm">Where do you sell? (optional)</legend><div className="mt-2 flex flex-wrap gap-2">{CHANNELS.map(x => <button key={x} type="button" aria-pressed={f.channels.includes(x)} onClick={() => pick("channels", x)} className={chip(f.channels.includes(x))}>{x}</button>)}</div></fieldset>
        <Notice msg={msg} /><button disabled={busy} className="btn-primary h-11 rounded-xl px-6">{busy ? "Saving…" : "Save and continue"}</button></form>
        : <p className="text-sm text-muted">Your workspace owner still needs to set up the profile.</p>)}
      {at === 1 && <div><h2 className="text-xl font-semibold">Add your pickup address</h2><p className="mt-1 text-sm text-muted">Where couriers collect your parcels. Returns also come back here.</p><button onClick={() => go("team")} className="btn-primary mt-4 h-11 rounded-xl px-6">Add pickup address</button></div>}
      {at === 2 && <div><h2 className="text-xl font-semibold">{kyc === "PENDING" ? "We are checking your business details" : "Verify your business"}</h2>
        <p className="mt-1 text-sm text-muted">{kyc === "PENDING" ? "This usually takes one working day. You can add money to your wallet meanwhile." : kyc === "REJECTED" ? "We could not approve your details. Please open Business details to see why and send them again." : "We check every seller once before the first booking: PAN and a GST certificate or address proof."}</p>
        {kyc !== "PENDING" && <button onClick={() => go("kyc")} className="btn-primary mt-4 h-11 rounded-xl px-6">Open business details</button>}</div>}
    </div></section>);
}
