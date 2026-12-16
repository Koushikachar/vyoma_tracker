"use client";
import { setTheme } from "@/lib/theme";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, LazyMotion, domAnimation, m as mo } from "framer-motion"; // LazyMotion: loads only the animation features this menu uses
import { ChevronDown, IndianRupee, Menu, Moon, PackageCheck, PhoneCall, Radar, Sun, X } from "lucide-react";
import Logo from "@/components/Logo";
const product = [{ href: "/features#ship", label: "Compare and book", d: "Parcels and B2B cargo", I: PackageCheck }, { href: "/features#track", label: "Track", d: "One timeline for every courier", I: Radar }, { href: "/features#rescue", label: "Failed deliveries", d: "Ask the customer, try again", I: PhoneCall }, { href: "/features#money", label: "COD and weight checks", d: "Find what you are still owed", I: IndianRupee }];
const links = [{ href: "/pricing", label: "Pricing" }, { href: "/integrations", label: "Integrations" }, { href: "/about", label: "About" }, { href: "/contact", label: "Contact" }];
const isActive = (path: string, href: string) => path === href || path.startsWith(href + "/");
export default function Navbar({ signedIn }: { signedIn: boolean }) {
  const path = usePathname(); const [scrolled, setScrolled] = useState(false); const [open, setOpen] = useState(false); const [menu, setMenu] = useState(false); const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); const on = () => setScrolled(scrollY > 12); on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on); }, []);
  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setMenu(false); } }; addEventListener("keydown", k); return () => { document.body.style.overflow = ""; removeEventListener("keydown", k); }; }, [open]);
  const toggle = () => { const d = !dark; setDark(d); setTheme(d); };
  const theme = <button onClick={toggle} aria-label={dark ? "Use light theme" : "Use dark theme"} className="grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-brand/10">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>;
  const cta = (c = "") => <Link href={signedIn ? "/seller" : "/seller/login?new=1"} onClick={() => setOpen(false)} className={`inline-flex h-11 items-center justify-center rounded-xl bg-flame px-5 text-sm font-semibold text-ink transition hover:brightness-110 ${c}`}>{signedIn ? "Open dashboard" : "Start free"}</Link>;
  const item = (on: boolean) => `inline-flex h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors hover:bg-brand/10 ${on ? "text-brand underline decoration-accent decoration-2 underline-offset-8" : ""}`;
  if (path.startsWith("/control") || path === "/seller") return null; // admin and the seller workspace have their own menu
  return (<>
    <header className="sticky top-0 z-50 px-2 pt-2 sm:px-4">
      <div className={`mx-auto flex h-16 max-w-[84rem] items-center justify-between gap-4 rounded-2xl px-3 transition-[background-color,box-shadow] duration-300 sm:px-5 ${scrolled || open || menu ? "bg-card shadow-[0_18px_40px_-26px_rgb(11_15_74/.6)]" : ""}`}>
        <Link href="/" aria-label="Vyoma Route home" className="shrink-0"><Logo size={34} /></Link>
        <nav aria-label="Main" className="hidden items-center whitespace-nowrap lg:flex">
          <div className="relative" onMouseLeave={() => setMenu(false)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false); }}>
            <button aria-expanded={menu} aria-controls="product-menu" onClick={() => setMenu(v => !v)} className={`${item(isActive(path, "/features"))} gap-1`}>Product<ChevronDown size={16} className={`transition-transform ${menu ? "rotate-180" : ""}`} /></button>
            <div id="product-menu" className={`absolute left-0 top-full w-[34rem] pt-3 transition-[opacity,transform,visibility] duration-200 ${menu ? "visible opacity-100" : "invisible -translate-y-1 opacity-0"}`}><ul className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-card p-2 shadow-[0_30px_60px_-30px_rgb(11_15_74/.6)]">{product.map(({ href, label, d, I }) => <li key={href}><Link href={href} onClick={() => setMenu(false)} className="flex gap-3 rounded-xl p-3 transition-colors hover:bg-brand/10"><I size={20} className="mt-0.5 shrink-0 text-brand" /><span><span className="block text-sm font-semibold">{label}</span><span className="block text-sm text-muted">{d}</span></span></Link></li>)}</ul></div></div>
          {links.map(l => <Link key={l.href} href={l.href} aria-current={isActive(path, l.href) ? "page" : undefined} className={item(isActive(path, l.href))}>{l.label}</Link>)}<Link href="/#track" className={item(false)}>Track a parcel</Link></nav>
        <div className="hidden items-center gap-1 lg:flex">{theme}{!signedIn && <Link href="/seller/login" className={item(isActive(path, "/seller"))}>Log in</Link>}{cta("ml-1")}</div>
        <div className="flex gap-1 lg:hidden">{theme}<button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(o => !o)} className="grid h-11 w-11 place-items-center rounded-xl border border-line">{open ? <X size={20} /> : <Menu size={20} />}</button></div>
      </div></header>
    <LazyMotion features={domAnimation} strict><AnimatePresence>{open && <mo.nav key="m" aria-label="Mobile" data-lenis-prevent className="fixed inset-0 z-40 overflow-y-auto bg-bg px-5 pb-8 pt-24 lg:hidden" initial={{ clipPath: "inset(0% 0% 100% 0%)" }} animate={{ clipPath: "inset(0% 0% 0% 0%)" }} exit={{ clipPath: "inset(0% 0% 100% 0%)" }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
      <ul className="divide-y divide-line border-y border-line">{[{ href: "/features", label: "Product" }, ...links, { href: "/#track", label: "Track a parcel" }, ...(signedIn ? [] : [{ href: "/seller/login", label: "Log in" }])].map(l => <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} aria-current={isActive(path, l.href) ? "page" : undefined} className={`block py-4 font-display text-2xl font-bold ${isActive(path, l.href) ? "text-brand" : ""}`}>{l.label}</Link></li>)}</ul>
      {cta("mt-6 h-14 w-full text-base")}</mo.nav>}</AnimatePresence></LazyMotion></>);
}
