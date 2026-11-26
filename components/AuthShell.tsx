import Logo from "@/components/Logo";
import Horizon from "@/components/Horizon";
// Split sign-in layout: indigo brand panel on desktop, just the form card on phones.
export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 sm:py-12 lg:min-h-[78vh] lg:grid-cols-2 lg:items-stretch">
      <section aria-hidden className="contours relative hidden overflow-hidden rounded-[2rem] bg-[#2A1B8D] p-10 text-white lg:flex lg:flex-col">
        <Logo size={38} reversed />
        <h2 className="mt-12 max-w-sm text-4xl font-bold leading-tight">Ship smarter.<br /><span className="text-[#FFC107]">Grow faster.</span></h2>
        <ul data-stagger className="mt-8 space-y-4 text-sm text-white/80">
          {["Every courier in one tracking timeline", "NDR, COD and weight checks in one place", "Branded tracking pages for your customers"].map(t =>
            <li key={t} className="flex items-center gap-3"><span className="h-6 w-1 rounded-full bg-[#FF7A00]" />{t}</li>)}
        </ul>
        <Horizon tone="dark" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 w-full" />
      </section>
      <section className="flex items-center justify-center">
        <div data-reveal className="w-full max-w-md space-y-5 rounded-3xl border border-line bg-card/90 p-6 shadow-[0_20px_60px_-30px_rgb(var(--brand)/.45)] backdrop-blur sm:p-8">
          <div><h1 className="text-2xl font-bold">{title}</h1><p className="mt-1 text-sm text-muted">{subtitle}</p></div>
          {children}
        </div>
      </section>
    </main>
  );
}
