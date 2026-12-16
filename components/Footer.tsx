"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/Logo";
const COLS: [string, [string, string][]][] = [["Product", [["Features", "/features"], ["Pricing", "/pricing"], ["Integrations", "/integrations"], ["Track a parcel", "/#track"]]], ["Company", [["About", "/about"], ["Contact", "/contact"], ["Seller login", "/seller/login"]]], ["Legal", [["Privacy policy", "/privacy"], ["Terms", "/terms"], ["Cookie policy", "/cookies"]]]];
export default function Footer() {
  const path = usePathname(); if (path.startsWith("/control") || path === "/seller") return null;
  return (
    <footer className="mt-4 px-2 pb-2 text-white sm:px-4 sm:pb-4"><div className="rounded-[2rem] bg-ink"><div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_2fr]">
      <div><Logo size={40} reversed /><p className="mt-4 max-w-xs text-white/80">Smarter shipping. Seamless growth.</p><p className="mt-8 text-sm text-white/70" suppressHydrationWarning>© {new Date().getFullYear()} Vyoma Route</p></div>
      <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">{COLS.map(([h, l]) => <div key={h}><h2 className="text-sm font-semibold">{h}</h2><ul className="mt-3">{l.map(([t, href]) => <li key={t}><Link href={href} className="inline-block py-1.5 text-white/80 underline-offset-4 hover:text-sun hover:underline">{t}</Link></li>)}</ul></div>)}</nav></div></div></footer>
  );
}
