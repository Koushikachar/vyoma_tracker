"use client";
import { useState } from "react";
import Link from "next/link";
import HumanCheck, { HUMAN_CHECK } from "@/components/HumanCheck";
import { Building2, CheckCircle2, LifeBuoy, PackageSearch } from "lucide-react";
import PageHeader from "@/components/PageHeader";
const WAYS = [
  [PackageSearch, "Where is my parcel?", "Track it instantly with your tracking ID. No sign-in needed.", "/#track", "Track a shipment"],
  [LifeBuoy, "Seller support", "Already a seller? Sign in to your workspace for orders, NDRs and billing.", "/seller/login", "Seller sign in"],
  [Building2, "Sales & partnerships", "Large volumes, special prices or a carrier integration? Use the form.", "", ""],
] as const;
export default function Contact() {
  const [st, setSt] = useState<"idle" | "sending" | "ok" | "err">("idle"); const [check, setCheck] = useState(""), [round, setRound] = useState(0);
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setSt("sending"); const fd = new FormData(e.currentTarget);
    const body = { name: fd.get("name"), email: fd.get("email"), company: fd.get("company") || undefined, message: fd.get("message"), website: fd.get("website"), token: check || undefined };
    try { const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); setSt(r.ok ? "ok" : "err"); } catch { setSt("err"); } setRound(r => r + 1); }
  const i = "w-full rounded-xl border border-line bg-card px-4 py-3 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  const lbl = "mb-1.5 block text-sm font-medium";
  return (<div className="pb-20">
    <PageHeader tone="flame" title="Let’s talk shipping." intro="Questions about prices, integrations or partnerships? Send us a message and the team will get back to you." />
    <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
      <ul className="divide-y divide-line border-y border-line lg:self-start">{WAYS.map(([I, t, d, href, cta]) => <li key={t} className="flex gap-4 py-6">
        <I size={24} className="mt-0.5 shrink-0 text-brand" aria-hidden />
        <div><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p>{href && <Link href={href} className="mt-2 inline-block text-sm font-semibold text-brand underline decoration-accent decoration-2 underline-offset-4">{cta}</Link>}</div></li>)}</ul>
      <section className="rounded-3xl border border-line bg-card p-6 sm:p-8">
        {st === "ok" ? <div role="status" className="flex flex-col items-center py-14 text-center"><CheckCircle2 size={48} className="text-emerald-500" /><h2 className="mt-4 text-2xl font-bold">Message sent</h2><p className="mt-2 text-muted">Thanks, we&apos;ll be in touch.</p></div>
        : <form onSubmit={submit} className="space-y-4"><h2 className="text-xl font-bold">Send a message</h2>
          <div className="grid gap-4 sm:grid-cols-2"><label><span className={lbl}>Name</span><input name="name" required minLength={2} autoComplete="name" className={i} /></label><label><span className={lbl}>Email</span><input name="email" type="email" required autoComplete="email" className={i} /></label></div>
          <label className="block"><span className={lbl}>Company <span className="font-normal text-muted">(optional)</span></span><input name="company" autoComplete="organization" className={i} /></label>
          <label className="block"><span className={lbl}>Message</span><textarea name="message" required minLength={10} rows={6} placeholder="How can we help?" className={i} /></label>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <HumanCheck round={round} onToken={setCheck} />
          {st === "err" && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">Couldn&apos;t send. Please check the form and try again.</p>}
          <button disabled={st === "sending" || (HUMAN_CHECK && !check)} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-flame px-6 text-sm font-semibold text-ink transition hover:brightness-110 disabled:opacity-60 sm:w-auto">{st === "sending" ? "Sending…" : "Send message"}</button></form>}
      </section>
    </div>
  </div>);
}
