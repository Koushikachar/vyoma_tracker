import { pageGuard } from "@/lib/auth/guard"; import { prisma } from "@/lib/db/prisma";
import { PageHeader } from "@/components/admin/ui";
import SupportAdmin from "@/components/admin/SupportAdmin";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) { await pageGuard((await params).route, "sellers");
  const rows = await prisma.supportTicket.findMany({ orderBy: { updatedAt: "desc" }, take: 300, include: { merchant: { select: { email: true } }, messages: { orderBy: { createdAt: "asc" } } } }); // shortcut: newest 300 only, add paging when there are more
  const tickets = rows.map(t => ({ id: t.id, subject: t.subject, category: t.category, orderRef: t.orderRef, status: t.status, updatedAt: t.updatedAt.toISOString(), seller: t.merchant.email, messages: t.messages.map(m => ({ id: m.id, fromTeam: m.fromTeam, author: m.author, body: m.body, createdAt: m.createdAt.toISOString() })) }));
  return (<div className="p-5 md:p-8 mx-auto w-full max-w-5xl space-y-6"><PageHeader title="Support tickets" sub="Questions and problems from sellers. Answer here; the seller also gets an email." /><SupportAdmin tickets={tickets} /></div>); }
