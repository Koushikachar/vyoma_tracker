"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/Logo";
export default function Footer() {
  if (usePathname().startsWith("/control")) return null;
  return (
    <footer className="border-t border-line py-10 text-sm text-muted"><div className="mx-auto max-w-6xl px-6 flex flex-wrap justify-between gap-4">
        <div><Logo size={28} /><div className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand dark:text-muted">Smarter shipping. Seamless growth.</div></div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2"><Link href="/">Home</Link><Link href="/features">Features</Link><Link href="/pricing">Pricing</Link><Link href="/integrations">Integrations</Link><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookie Policy</Link></nav>
        <div suppressHydrationWarning>© {new Date().getFullYear()} Vyoma Route</div></div></footer>
  );
}
