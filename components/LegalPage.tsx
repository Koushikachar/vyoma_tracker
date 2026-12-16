import Link from "next/link";
import PageHeader from "@/components/PageHeader";
// Shared layout for Privacy / Terms / Cookies. `draft` shows the "needs legal review" banner until counsel signs off.
export default function LegalPage({ title, intro, draft, children }: { title: string; intro: string; draft?: boolean; children: React.ReactNode }) {
  return (<div className="pb-20">
    <PageHeader tone="ink" title={title} intro={intro} />
    <article className="mx-auto max-w-3xl px-5 sm:px-8"><div>
      {draft && <p className="mb-6 rounded-xl bg-[#FFC107]/15 px-4 py-3 text-sm font-medium text-[#8a5a00] dark:text-[#FFC107]">Draft: this policy is awaiting legal review.</p>}
      <div className="space-y-4 leading-relaxed text-muted">{children}</div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-muted">Questions about this policy? <Link href="/contact" className="font-semibold text-brand hover:underline">Contact us</Link>.</p></div></article>
  </div>);
}
