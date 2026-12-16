import { notFound, redirect } from "next/navigation";
import InvoiceDoc from "@/components/InvoiceDoc";
import { prisma } from "@/lib/db/prisma";
import { getMerchant } from "@/lib/seller/auth";
export const dynamic = "force-dynamic"; export const metadata = { title: "Invoice", robots: { index: false } };
export default async function P({ params }: { params: Promise<{ id: string }> }) { const m = await getMerchant(); if (!m?.verified) redirect("/seller/login"); const inv = await prisma.invoice.findFirst({ where: { id: (await params).id, merchantId: m.id } }); if (!inv) notFound(); return <InvoiceDoc inv={inv} />; }
