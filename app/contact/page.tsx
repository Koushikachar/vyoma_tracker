"use client";
import { useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { Building2, CheckCircle2, LifeBuoy, PackageSearch } from "lucide-react";
import PageHeader from "@/components/PageHeader";
const WAYS = [
  [PackageSearch, "Where is my parcel?", "Track it instantly with your tracking ID. No sign-in needed.", "/#track", "Track a shipment"],
  [LifeBuoy, "Seller support", "Already a seller? Sign in to your workspace for orders, NDRs and billing.", "/seller/login", "Seller sign in"],
  [Building2, "Sales & partnerships", "Enterprise plans, custom limits or a carrier integration? Use the form.", "", ""],
] as const;
export default function Contact() {
  const [st, setSt] = useState<"idle" | "sending" | "ok" | "err">("idle"); const site = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setSt("sending"); const fd = new FormData(e.currentTarget);
    const body = { name: fd.get("name"), email: fd.get("email"), company: fd.get("company") || undefined, message: fd.get("message"), website: fd.get("website"), token: fd.get("cf-turnstile-response") ?? undefined };
    try { const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); setSt(r.ok ? "ok" : "err"); } catch { setSt("err"); } }
  const i = "w-full rounded-xl border border-line bg-card px-4 py-3 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  const lbl = "mb-1.5 block text-sm font-medium";
  return (<main className="pb-20">
    <PageHeader eyebrow="Contact" title={<>Let&apos;s <span className="grad">talk shipping</span></>} intro="Questions about plans, integrations or partnerships? Send us a message and the team will get back to you." />
    <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
      <ul data-stagger className="space-y-4">{WAYS.map(([I, t, d, href, cta]) => <li key={t} className="flex gap-4 rounded-2xl border border-line bg-card/80 p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><I size={20} /></span>
        <div><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p>{href && <Link href={href} className="mt-2 inline-block text-sm font-semibold text-accent hover:underline">{cta} →</Link>}</div></li>)}</ul>
      <section data-reveal className="rounded-3xl border border-line bg-card/90 p-6 shadow-[0_20px_60px_-30px_rgb(var(--brand)/.45)] sm:p-8">
        {site && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />}
        {st === "ok" ? <div role="status" className="flex flex-col items-center py-14 text-center"><CheckCircle2 size={48} className="text-emerald-500" /><h2 className="mt-4 text-2xl font-bold">Message sent</h2><p className="mt-2 text-muted">Thanks, we&apos;ll be in touch.</p></div>
        : <form onSubmit={submit} className="space-y-4"><h2 className="text-xl font-bold">Send a message</h2>
          <div className="grid gap-4 sm:grid-cols-2"><label><span className={lbl}>Name</span><input name="name" required minLength={2} autoComplete="name" className={i} /></label><label><span className={lbl}>Email</span><input name="email" type="email" required autoComplete="email" className={i} /></label></div>
          <label className="block"><span className={lbl}>Company <span className="font-normal text-muted">(optional)</span></span><input name="company" autoComplete="organization" className={i} /></label>
          <label className="block"><span className={lbl}>Message</span><textarea name="message" required minLength={10} rows={6} placeholder="How can we help?" className={i} /></label>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {site && <div className="cf-turnstile" data-sitekey={site} />}
          {st === "err" && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">Couldn&apos;t send. Please check the form and try again.</p>}
          <button disabled={st === "sending"} className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#FF7A00] px-6 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-60 sm:w-auto">{st === "sending" ? "Sending…" : "Send message"}</button></form>}
      </section>
    </div>
  </main>);
}
