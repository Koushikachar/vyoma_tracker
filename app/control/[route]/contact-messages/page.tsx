import { Inbox } from "lucide-react";
import { pageGuard } from "@/lib/auth/guard"; import { prisma } from "@/lib/db/prisma";
import { Empty, PageHeader, panel } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) { await pageGuard((await params).route, "contact");
  const rows = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (<div className="p-5 md:p-8 mx-auto w-full max-w-5xl space-y-6"><PageHeader title="Contact Messages" sub="Messages sent from the public Contact page, newest first." />
    {rows.length === 0 ? <Empty icon={<Inbox size={26} />} title="No messages yet">When someone uses the Contact page, their message shows up here.</Empty> :
    <div className="space-y-4">{rows.map(m => <article key={m.id} className={`${panel} p-6`}><div className="flex flex-wrap justify-between gap-2 text-sm"><b>{m.name}{m.company ? ` · ${m.company}` : ""}</b><span className="text-muted">{m.createdAt.toLocaleString()}</span></div>
      <a href={`mailto:${m.email}`} className="text-sm font-medium text-brand hover:underline">{m.email}</a><p className="mt-3 text-sm whitespace-pre-wrap">{m.message}</p></article>)}</div>}</div>); }
