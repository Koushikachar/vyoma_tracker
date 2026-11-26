import { pageGuard } from "@/lib/auth/guard"; import { prisma } from "@/lib/db/prisma"; import ApiKeys from "@/components/admin/ApiKeys";
import { PageHeader, panel } from "@/components/admin/ui";
export const dynamic = "force-dynamic";
export default async function P({ params }: { params: Promise<{ route: string }> }) { await pageGuard((await params).route, "apikeys");
  const k = await prisma.apiKey.findMany({ orderBy: { createdAt: "desc" } });
  return <div className="p-5 md:p-8 mx-auto w-full max-w-5xl space-y-6"><PageHeader title="API Keys" sub="Keys for the public tracking API (/api/v1). A new key is shown once, so copy it straight away." />
    <section className={`${panel} p-6 sm:p-8`}><ApiKeys keys={k.map(x => ({ id: x.id, name: x.name, prefix: x.prefix, lastUsedAt: x.lastUsedAt?.toLocaleString() ?? null, revoked: !!x.revokedAt }))} />
      {k.length === 0 && <p className="mt-4 text-sm text-muted">No keys yet. Name your first key (for example the app or partner using it) and press Create key.</p>}</section></div>; }
