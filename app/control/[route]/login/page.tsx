"use client";
import { postJson } from "@/lib/post-json";
import { useState } from "react";
import { useParams } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import HumanCheck, { HUMAN_CHECK } from "@/components/HumanCheck";
import PasswordInput from "@/components/PasswordInput";
export default function AdminLogin() {
  const { route } = useParams<{ route: string }>();
  const [step, setStep] = useState<"password" | "totp">("password");
  const [f, setF] = useState({ email: "", password: "", code: "" }); const [pending, setPending] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [check, setCheck] = useState(""), [round, setRound] = useState(0);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const body = step === "password" ? { step, email: f.email, password: f.password, check } : { step, pending, code: f.code };
    const j = await postJson("/api/control/login", body); setBusy(false); setRound(r => r + 1);
    if (!j.success) return setErr(j.error?.message ?? "Login failed.");
    if (j.mfa) { setPending(j.pending); setStep("totp"); } else window.location.assign(`/control/${route}/dashboard`); // full load: layout re-reads the session, so the sidebar shows at once
  }
  const inp = "h-12 w-full rounded-xl border border-line bg-card px-4 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
  return (<AuthShell title="Operations sign in" subtitle={step === "password" ? "Use your admin email and password." : "Enter the code from your authenticator app."}>
    <form onSubmit={submit} className="space-y-4">
      {step === "password" ? (<><input className={inp} type="email" autoComplete="username" placeholder="Email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <PasswordInput className={inp} aria-label="Password" autoComplete="current-password" placeholder="Password" required value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></>)
        : <input className={inp} inputMode="numeric" autoComplete="one-time-code" maxLength={16} placeholder="6-digit code or recovery code" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} />}
      {err && <p role="alert" className="text-sm text-red-500">{err}</p>}
      {step === "password" && <HumanCheck round={round} onToken={setCheck} />}
      <button disabled={busy || (HUMAN_CHECK && step === "password" && !check)} className="btn-primary h-12 w-full rounded-xl">{busy ? "Checking…" : step === "password" ? "Continue" : "Verify"}</button></form></AuthShell>);
}
