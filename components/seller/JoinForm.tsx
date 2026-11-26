"use client";
import { useState } from "react";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import AuthShell from "@/components/AuthShell";
export default function JoinForm({ token }: { token?: string }) {
  const [name, setName] = useState(""); const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr("");
    try { const r = await fetch("/api/seller/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "join", token, name, password: pw }) }); const j = await r.json(); if (j.success) window.location.assign("/seller"); else setErr(j.error?.message ?? "Something went wrong."); }
    catch { setErr("Network error. Please try again."); } finally { setBusy(false); } };
  const inp = "h-12 w-full rounded-xl border border-line bg-card px-4 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  return (<AuthShell title="Join the team" subtitle={token ? "Choose your name and a password (10+ characters) to join the workspace." : ""}><form onSubmit={submit} className="space-y-4">
    {!token ? <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">This link is incomplete. Please open it again from your email.</p> : <>
      <input className={inp} placeholder="Your name" aria-label="Your name" autoComplete="name" required minLength={2} value={name} onChange={e => setName(e.target.value)} />
      <PasswordInput className={inp} aria-label="Password" placeholder="Password (10+ characters)" autoComplete="new-password" required minLength={10} value={pw} onChange={e => setPw(e.target.value)} />
      {err && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{err}</p>}
      <button disabled={busy} className="btn-primary h-12 w-full rounded-xl">{busy ? "Please wait…" : "Join workspace"}</button></>}
    <p className="text-center text-sm"><Link href="/seller/login" className="font-semibold text-brand hover:underline">← Back to sign in</Link></p></form></AuthShell>);
}
