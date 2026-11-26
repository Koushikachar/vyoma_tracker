import Link from "next/link";
import { FileText } from "lucide-react";
import PageHeader from "@/components/PageHeader";
// Shared layout for Privacy / Terms / Cookies. `draft` shows the "needs legal review" banner until counsel signs off.
export default function LegalPage({ title, intro, draft, children }: { title: string; intro: string; draft?: boolean; children: React.ReactNode }) {
  return (<main className="pb-20">
    <PageHeader eyebrow="Legal" title={title} intro={intro} />
    <article data-reveal className="mx-auto max-w-3xl px-4 sm:px-6"><div className="rounded-3xl border border-line bg-card/80 p-6 sm:p-10">
      {draft && <p className="mb-6 rounded-xl bg-[#FFC107]/15 px-4 py-3 text-sm font-medium text-[#8a5a00] dark:text-[#FFC107]">Draft: this policy is awaiting legal review.</p>}
      <div className="flex gap-4"><span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand sm:grid"><FileText size={20} /></span>
        <div className="space-y-4 leading-relaxed text-muted">{children}</div></div>
      <p className="mt-8 border-t border-line pt-6 text-sm text-muted">Questions about this policy? <Link href="/contact" className="font-semibold text-brand hover:underline">Contact us</Link>.</p></div></article>
  </main>);
}
