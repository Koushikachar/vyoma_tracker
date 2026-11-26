"use client";
import { useState } from "react";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import AuthShell from "@/components/AuthShell";
type Mode = "verify" | "reset" | "forgot";
const COPY = { verify: ["Confirm your email", "Press the button to finish setting up your account.", "Confirm my email", "Your email is confirmed. You can sign in now."], reset: ["Choose a new password", "Use at least 10 characters.", "Save new password", "Your password was changed. Please sign in with the new one."], forgot: ["Forgot your password?", "Enter your account email and we will send you a reset link.", "Send reset link", "If that email has an account, a reset link is on its way. It expires in 1 hour."] } as const;
export default function TokenForm({ mode, token }: { mode: Mode; token?: string }) {
  const [v, setV] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [done, setDone] = useState(false); const [h, intro, btn, ok] = COPY[mode];
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr("");
    try { const body = mode === "forgot" ? { mode, email: v } : mode === "reset" ? { mode, token, password: v } : { mode, token }; const r = await fetch("/api/seller/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json(); if (j.success) setDone(true); else setErr(j.error?.message ?? "Something went wrong."); }
    catch { setErr("Network error. Please try again."); } finally { setBusy(false); } };
  const inp = "h-12 w-full rounded-xl border border-line bg-card px-4 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  const missing = mode !== "forgot" && !token;
  return (<AuthShell title={h} subtitle={done || missing ? "" : intro}><form onSubmit={submit} className="space-y-4">
    {done ? <p role="status" className="rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">{ok}</p> : missing ? <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">This link is incomplete. Please open it again from your email.</p> : <>
      {mode === "forgot" && <input className={inp} type="email" placeholder="Email" autoComplete="email" required value={v} onChange={e => setV(e.target.value)} />}
      {mode === "reset" && <PasswordInput className={inp} aria-label="New password" placeholder="New password (10+ characters)" autoComplete="new-password" minLength={10} required value={v} onChange={e => setV(e.target.value)} />}
      {err && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{err}</p>}
      <button disabled={busy} className="btn-primary h-12 w-full rounded-xl">{busy ? "Please wait…" : btn}</button></>}
    <p className="text-center text-sm"><Link href="/seller/login" className="font-semibold text-brand hover:underline">← Back to sign in</Link></p></form></AuthShell>);
}
