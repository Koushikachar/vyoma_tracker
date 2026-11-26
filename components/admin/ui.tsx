export const panel = "rounded-3xl border border-line bg-card/80 backdrop-blur";
// Admin page title (the orange marker comes from the `.admin [data-cascade] h1` rule in globals.css), actions on the right.
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold">{title}</h1>{sub && <p className="text-muted text-sm mt-1 pl-4 max-w-2xl">{sub}</p>}</div>{children}</div>;
}
// Friendly empty state inside a card, instead of a lone grey sentence on the page background.
export function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return <div className={`${panel} flex flex-col items-center px-6 py-14 text-center`}><span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand">{icon}</span><h2 className="mt-4 font-semibold">{title}</h2>{children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}</div>;
}
const T = { ok: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400", warn: "bg-[#FFC107]/20 text-[#8a5a00] dark:text-[#FFC107]", bad: "bg-red-500/12 text-red-600 dark:text-red-400", mute: "bg-line text-muted" } as const;
export function Badge({ tone = "mute", children }: { tone?: keyof typeof T; children: React.ReactNode }) { return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${T[tone]}`}>{children}</span>; }
