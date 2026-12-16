"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Msg } from "@/components/ui";
import { postJson } from "@/lib/post-json";
// What the orders list, the failed-delivery inbox and the branding form all do: send one action about orders, show the answer, reload.
export function useOrders() {
  const r = useRouter(), [msg, setMsg] = useState<Msg>(null);
  const act = async (body: object, ok: string) => { const j = await postJson("/api/seller/orders", body); setMsg(j.success ? { ok: true, t: ok } : { ok: false, t: j.error!.message }); if (j.success) r.refresh(); };
  const copy = async (t: string, ok: string) => { try { await navigator.clipboard.writeText(t); setMsg({ ok: true, t: ok }); } catch { setMsg({ ok: false, t: `Copy this link: ${t}` }); } };
  return { r, msg, setMsg, act, copy };
}
