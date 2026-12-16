// The few class strings and the message box that the seller and admin screens repeat.
export const INPUT = "h-11 w-full min-w-0 rounded-xl border border-line bg-card px-3 text-sm text-fg outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30";
export const CARD = "rounded-2xl border border-line bg-card/70 p-4 backdrop-blur sm:p-5";
export type Msg = { ok: boolean; t: string } | null;
export function Notice({ msg }: { msg: Msg }) { return msg && <p role="status" className={`rounded-xl border px-4 py-2.5 text-sm ${msg.ok ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400" : "border-red-500/40 text-red-600 dark:text-red-400"}`}>{msg.t}</p>; }
