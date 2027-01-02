"use client";
import { postJson } from "@/lib/post-json";
import { useEffect, useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import HumanCheck, { HUMAN_CHECK } from "@/components/HumanCheck";
import PasswordInput from "@/components/PasswordInput";
const GOOGLE = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY); // Google sign-in runs through Supabase Auth
const GOOGLE_ERRORS: Record<string, string> = {
  google_failed: "Google sign-in did not complete. Please try again.", google_cancelled: "Google sign-in was cancelled.", google_off: "Google sign-in is not set up yet.",
  mfa: "This account uses two-step sign-in. Please sign in with your password and code.", suspended: "This account is suspended or disabled. Please contact support.", rate: "Too many attempts. Please wait a few minutes.",
};
const GoogleIcon = () => <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>;
export default function SellerLogin() {
  const [reg, setReg] = useState(false); const [need, setNeed] = useState(false); const [code, setCode] = useState(""); const [f, setF] = useState({ name: "", email: "", password: "" }); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [check, setCheck] = useState(""), [round, setRound] = useState(0);
  useEffect(() => { const q = new URLSearchParams(location.search); if (q.has("new")) setReg(true); const e = q.get("error"); if (e) setErr(GOOGLE_ERRORS[e] ?? GOOGLE_ERRORS.google_failed); }, []);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr("");
    try { const j = await postJson("/api/seller/auth", { mode: reg ? "register" : "login", ...f, check, ...(need ? { code } : {}) });
      if (!j.success) { if (j.mfaRequired && !need) { setNeed(true); setErr(""); return; } return setErr(j.error?.message ?? "Something went wrong."); } window.location.assign("/seller"); }
    finally { setBusy(false); setRound(r => r + 1); } };
  const inp = "h-12 w-full rounded-xl border border-line bg-card px-4 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  return (<AuthShell title={reg ? "Create your seller account" : "Welcome back"} subtitle={reg ? "Free to open. Compare prices and book your first parcel in minutes." : "Sign in to book, track and manage your parcels."}>
    {GOOGLE && <><a href="/api/seller/google" className="btn-outline h-12 w-full rounded-xl"><GoogleIcon />{reg ? "Sign up with Google" : "Continue with Google"}</a>
      <div className="flex items-center gap-3 text-xs uppercase tracking-widest text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div></>}
    <form onSubmit={submit} className="space-y-4">
      {reg && <input className={inp} placeholder="Business name" aria-label="Business name" autoComplete="organization" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required />}
      <input className={inp} type="email" placeholder="Email" aria-label="Email" autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required />
      <PasswordInput className={inp} placeholder={reg ? "Password (10+ characters)" : "Password"} aria-label="Password" autoComplete={reg ? "new-password" : "current-password"} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} required minLength={reg ? 10 : 1} />
      {need && !reg && <input className={inp} inputMode="text" autoComplete="one-time-code" placeholder="6-digit code or recovery code" aria-label="Authentication code" autoFocus value={code} onChange={e => setCode(e.target.value)} required />}
      {!reg && <div className="text-right text-sm"><Link href="/seller/forgot" className="font-medium text-brand hover:underline">Forgot your password?</Link></div>}
      {err && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{err}</p>}
      <HumanCheck round={round} onToken={setCheck} />
      <button disabled={busy || (HUMAN_CHECK && !check)} className="btn-primary h-12 w-full rounded-xl">{busy ? "Please wait…" : reg ? "Create account" : "Sign in"}</button>
    </form>
    <p className="text-center text-sm text-muted">{reg ? "Already have an account?" : "New seller?"} <button type="button" onClick={() => { setReg(!reg); setErr(""); }} className="font-semibold text-brand hover:underline">{reg ? "Sign in" : "Create an account"}</button></p>
    <p className="text-center text-xs text-muted"><Link href="/" className="hover:text-fg">← Back to home</Link></p>
  </AuthShell>);
}
