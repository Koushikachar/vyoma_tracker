"use client";
import { useEffect, useRef, useState } from "react";
const KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim(), SITE = /^[0-3]x[A-Za-z0-9_-]{10,}$/.test(KEY ?? "") ? KEY : undefined; export const HUMAN_CHECK = !!SITE; // the same rule as lib/http/human.ts: example text is not a key
type Turnstile = { render: (el: HTMLElement, o: object) => string; reset: (id: string) => void; remove: (id: string) => void }; const api = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
let loading: Promise<void> | null = null;
const load = () => loading ??= new Promise<void>((ok, no) => { if (api()) return ok(); const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.onload = () => ok(); s.onerror = () => { loading = null; no(); }; document.head.append(s); });
// Cloudflare's "are you human" box. A token works once: raise `round` after every submit to get a new one.
export default function HumanCheck({ round, onToken }: { round: number; onToken: (t: string) => void }) {
  const box = useRef<HTMLDivElement>(null), id = useRef<string | null>(null), cb = useRef(onToken), first = useRef(round); const [bad, setBad] = useState(false); cb.current = onToken;
  useEffect(() => { if (!SITE) return; let gone = false; load().then(() => { if (gone || !box.current) return; id.current = api()!.render(box.current, { sitekey: SITE, size: "flexible", theme: document.documentElement.classList.contains("dark") ? "dark" : "light", callback: (t: string) => { setBad(false); cb.current(t); }, "expired-callback": () => cb.current(""), "error-callback": () => { cb.current(""); setBad(true); } }); }, () => setBad(true)); return () => { gone = true; if (id.current) api()?.remove(id.current); id.current = null; }; }, []);
  useEffect(() => { if (round === first.current) return; cb.current(""); if (id.current) api()?.reset(id.current); }, [round]);
  return SITE ? <div><div ref={box} className="min-h-[65px]" />{bad && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">The security check could not load. Turn off your ad blocker for this site, then reload the page.</p>}</div> : null;
}
