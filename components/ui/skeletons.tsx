// Loading skeletons shown instantly (Next.js loading.tsx) while a page renders on the server.
// Pure server components, no JS: shapes mirror the real pages so the layout does not jump when content arrives.
export const Bar = ({ w = "w-full", h = "h-4", className = "" }: { w?: string; h?: string; className?: string }) => <div className={`sk ${h} ${w} rounded-lg ${className}`} />;
const Block = ({ className = "" }: { className?: string }) => <div className={`sk rounded-2xl ${className}`} />;
const Card = ({ className = "", children }: { className?: string; children?: React.ReactNode }) => <div className={`rounded-3xl border border-line bg-card/80 ${className}`}>{children}</div>;
const Shell = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <div role="status" aria-busy="true" aria-live="polite" className={className}><span className="sr-only">{label}</span>{children}</div>);
const n = (k: number) => Array.from({ length: k }, (_, i) => i);

export function HomePage() { return (<Shell label="Loading" className="mx-auto flex max-w-4xl flex-col items-center px-4 pt-20 pb-16 text-center sm:px-6 sm:pt-28">
  <Bar w="w-56" h="h-7" className="rounded-full" /><Bar w="w-11/12 sm:w-3/4" h="h-12 sm:h-16" className="mt-8" /><Bar w="w-3/4 sm:w-1/2" h="h-12 sm:h-16" className="mt-3" /><Bar w="w-2/3 sm:w-96" className="mt-6" />
  <Card className="mt-10 flex w-full max-w-3xl flex-col gap-3 rounded-2xl p-3 sm:flex-row"><Block className="h-12 rounded-xl sm:flex-1" /><Block className="h-12 rounded-xl sm:w-60" /><Block className="h-12 rounded-xl sm:w-44" /></Card>
  <Block className="mt-12 h-40 w-full rounded-[2rem] sm:h-56" /></Shell>); }
export function ArticlePage() { return (<Shell label="Loading page" className="mx-auto my-10 max-w-3xl px-4 sm:my-16"><Card className="space-y-4 px-6 py-10 sm:px-10"><Bar w="w-1/2" h="h-9" />
  {[100, 95, 90, 100, 70, 96, 85].map((w, i) => <div key={i} style={{ width: `${w}%` }} className={`sk h-4 rounded-lg ${i === 3 ? "mt-6" : ""}`} />)}<Bar w="w-1/3" h="h-6" className="mt-6" />{[92, 80, 60].map((w, i) => <div key={i} style={{ width: `${w}%` }} className="sk h-4 rounded-lg" />)}</Card></Shell>); }
export function CardsPage({ n: k = 3 }: { n?: number }) { return (<Shell label="Loading" className="mx-auto max-w-6xl space-y-8 px-4 py-16 sm:px-6"><div className="mx-auto flex max-w-xl flex-col items-center gap-3"><Bar h="h-10" /><Bar w="w-3/4" /></div>
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{n(k).map(i => <Card key={i} className="space-y-4 p-6"><Block className="h-10 w-10 rounded-xl" /><Bar w="w-2/3" h="h-6" /><Bar /><Bar w="w-5/6" /><Block className="mt-4 h-11 rounded-xl" /></Card>)}</div></Shell>); }
export const PricingPage = () => <CardsPage n={3} />;
export const FeaturesPage = () => <CardsPage n={6} />;
export function FormPage({ fields = 3 }: { fields?: number }) { return (<Shell label="Loading form" className="mx-auto my-10 w-full max-w-md px-4 sm:my-16"><Card className="space-y-5 p-6 sm:p-8"><Bar w="w-36" h="h-9" /><Bar w="w-1/2" h="h-8" /><Bar w="w-3/4" />
  {n(fields).map(i => <Block key={i} className="h-12 rounded-xl" />)}<Block className="h-12 rounded-xl" /></Card></Shell>); }
// Matches AuthShell: brand panel on desktop, form card everywhere.
export function AuthPage() { return (<Shell label="Loading sign in" className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 sm:py-12 lg:min-h-[78vh] lg:grid-cols-2">
  <div className="hidden rounded-[2rem] bg-[#2A1B8D]/90 lg:block" /><div className="flex items-center justify-center"><Card className="w-full max-w-md space-y-5 p-6 sm:p-8"><Bar w="w-36" h="h-9" /><Bar w="w-1/2" h="h-8" /><Bar w="w-3/4" />
  <Block className="h-12 rounded-xl" /><Block className="h-12 rounded-xl" /><Block className="h-12 rounded-xl" /><Block className="h-12 rounded-xl" /></Card></div></Shell>); }
export function ContactPage() { return (<Shell label="Loading contact" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6"><div className="mx-auto flex max-w-2xl flex-col items-center gap-3 pt-14 pb-10 sm:pt-20"><Bar w="w-20" h="h-3" /><Bar w="w-3/4" h="h-12" /><Bar w="w-2/3" /></div>
  <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]"><div className="space-y-4">{n(3).map(i => <Card key={i} className="flex gap-4 rounded-2xl p-5"><Block className="h-11 w-11 shrink-0 rounded-xl" /><div className="flex-1 space-y-2"><Bar w="w-1/2" /><Bar w="w-5/6" h="h-3" /></div></Card>)}</div>
  <Card className="space-y-4 p-6 sm:p-8"><Bar w="w-40" h="h-6" /><div className="grid gap-4 sm:grid-cols-2"><Block className="h-12 rounded-xl" /><Block className="h-12 rounded-xl" /></div><Block className="h-12 rounded-xl" /><Block className="h-36 rounded-xl" /><Block className="h-12 w-40 rounded-xl" /></Card></div></Shell>); }
// Matches the "Route Ribbon" result: one big card with status, route curve and five milestones, then the event list.
export function TrackPage() { return (<Shell label="Loading tracking details" className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
  <Card className="space-y-6 p-6 sm:p-9"><div className="flex items-start justify-between gap-4"><div className="space-y-2"><Bar w="w-36" h="h-3" /><Bar w="w-48" h="h-5" /></div><Bar w="w-40" h="h-7" className="hidden rounded-full sm:block" /></div>
    <Bar w="w-2/3 sm:w-1/2" h="h-14" /><Bar w="w-48" /><Block className="h-40 sm:h-56" />
    <div className="flex justify-between">{n(5).map(i => <div key={i} className="flex flex-col items-center gap-2"><div className="sk h-8 w-8 rounded-full" /><Bar w="w-12 sm:w-16" h="h-3" /></div>)}</div></Card>
  <Card className="space-y-5 p-6">{n(4).map(i => <div key={i} className="flex gap-4"><div className="sk h-5 w-5 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Bar w="w-1/2" /><Bar w="w-1/3" h="h-3" /></div></div>)}</Card></Shell>); }
export function SellerWorkspace() { return (<Shell label="Loading your workspace" className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-6">
  <div className="flex items-center justify-between gap-4"><div className="space-y-2"><Bar w="w-48 sm:w-64" h="h-9" /><Bar w="w-56 sm:w-80" /></div><Block className="h-10 w-28 rounded-xl" /></div>
  <Card className="space-y-3 rounded-2xl p-5"><Bar w="w-48" h="h-5" />{n(4).map(i => <div key={i} className="flex items-center gap-3"><div className="sk h-5 w-5 rounded-full" /><Bar w="w-1/2 sm:w-1/3" /></div>)}</Card>
  <div className="flex gap-2 overflow-hidden border-b border-line pb-2">{n(8).map(i => <Block key={i} className="h-9 w-24 shrink-0 rounded-xl" />)}</div>
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{n(4).map(i => <Card key={i} className="space-y-3 rounded-2xl p-5"><Bar w="w-1/2" h="h-3" /><Bar w="w-2/3" h="h-8" /></Card>)}</div><Block className="h-64" /></Shell>); }
export function AdminTable({ rows = 8 }: { rows?: number }) { return (<Shell label="Loading" className="space-y-5 p-4 md:p-8"><Bar w="w-48" h="h-8" /><div className="flex flex-wrap gap-3"><Block className="h-10 w-full rounded-xl sm:w-56" /><Block className="h-10 w-28 rounded-xl" /></div>
  <Card className="space-y-2 rounded-2xl p-3">{n(rows).map(i => <Block key={i} className="h-12 rounded-xl" />)}</Card></Shell>); }
export function AdminDashboard() { return (<Shell label="Loading dashboard" className="space-y-6 p-4 md:p-8"><Bar w="w-56" h="h-8" /><Bar w="w-80 max-w-full" /><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{n(4).map(i => <Card key={i} className="space-y-3 rounded-2xl p-5"><Bar w="w-1/2" h="h-3" /><Bar w="w-2/3" h="h-8" /></Card>)}</div>
  <div className="grid gap-4 lg:grid-cols-2"><Block className="h-64" /><Block className="h-64" /></div></Shell>); }
export function AdminDetail() { return (<Shell label="Loading details" className="space-y-5 p-4 md:p-8"><Bar w="w-1/3" h="h-8" /><div className="grid gap-4 md:grid-cols-3"><Block className="h-40 md:col-span-2" /><Block className="h-40" /></div><Block className="h-64" /></Shell>); }
