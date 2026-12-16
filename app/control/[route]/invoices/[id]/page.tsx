import { notFound } from "next/navigation";
import InvoiceDoc from "@/components/InvoiceDoc";
import { pageGuard } from "@/lib/auth/guard";
import { prisma } from "@/lib/db/prisma";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string; id: string }> }) { const { route, id } = await params; await pageGuard(route, "sellers"); const inv = await prisma.invoice.findUnique({ where: { id } }); if (!inv) notFound(); return <InvoiceDoc inv={inv} />; }
