import { redirect } from "next/navigation";
import { KeyRound, LogOut, MonitorSmartphone, ShieldCheck } from "lucide-react";
import SecurityActions from "@/components/admin/SecurityActions";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { getSession } from "@/lib/auth/session"; import { prisma } from "@/lib/db/prisma";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) { const { route } = await params; const s = await getSession(); if (!s) redirect(`/control/${route}/login`);
  const [u, sessions, attempts] = await Promise.all([prisma.adminUser.findUnique({ where: { id: s.user.id } }),
    prisma.adminSession.findMany({ where: { userId: s.user.id, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
    prisma.auditLog.findMany({ where: { actor: { in: [s.user.email, s.user.id] }, action: { in: ["login.success", "login.failed", "2fa.failed"] } }, orderBy: { createdAt: "desc" }, take: 10 })]);
  const codes = u?.recoveryHashes.length ?? 0; const tile = `${panel} flex items-center gap-4 p-5`; const icon = "grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand";
  return (<div className="p-5 md:p-8 mx-auto w-full max-w-5xl space-y-6"><PageHeader title="Security" sub="Your sign-in protection, devices and recent activity." />
    <div className="grid gap-4 sm:grid-cols-3">
      <div className={tile}><span className={icon}><ShieldCheck size={20} /></span><div><div className="text-xs text-muted">Two-factor authentication</div><div className="mt-1"><Badge tone={u?.totpSecretEnc ? "ok" : "warn"}>{u?.totpSecretEnc ? "Enabled" : "Not set up"}</Badge></div></div></div>
      <div className={tile}><span className={icon}><KeyRound size={20} /></span><div><div className="text-xs text-muted">Recovery codes left</div><div className="font-display text-2xl font-bold">{codes}</div></div></div>
      <div className={tile}><span className={icon}><MonitorSmartphone size={20} /></span><div><div className="text-xs text-muted">Active sessions</div><div className="font-display text-2xl font-bold">{sessions.length}</div></div></div>
    </div>
    <section className={`${panel} p-6`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">Active sessions</h2>
        <form action="/api/control/logout-all" method="post"><button className="btn-outline h-10 rounded-xl px-4"><LogOut size={16} />Log out all devices</button></form></div>
      <ul className="mt-4 divide-y divide-line text-sm">{sessions.map(x => <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="min-w-0 truncate text-muted">{x.userAgent?.slice(0, 70) ?? "Unknown device"}</span>
        <span className="flex items-center gap-2 whitespace-nowrap">{x.id === s.sessionId && <Badge tone="ok">This device</Badge>}<span className="text-muted">{x.ip ?? "?"} · {x.createdAt.toLocaleString()}</span></span></li>)}</ul></section>
    <section className={`${panel} p-6`}><h2 className="font-semibold">Recent login attempts</h2>{attempts.length === 0 ? <p className="mt-3 text-sm text-muted">No attempts recorded yet.</p> :
      <ul className="mt-4 divide-y divide-line text-sm">{attempts.map(a => <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><Badge tone={a.action === "login.success" ? "ok" : "bad"}>{a.action}</Badge><span className="text-muted">{a.ip} · {a.createdAt.toLocaleString()}</span></li>)}</ul>}</section>
    <section className={`${panel} p-6`}><SecurityActions /></section></div>); }
