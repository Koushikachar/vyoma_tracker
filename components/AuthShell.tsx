import CompareDemo from "@/components/marketing/CompareDemo";
// Split sign-in layout: yellow brand field with the working price demo on desktop, just the form on phones.
export default function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid w-full gap-4 px-2 py-2 sm:px-4 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[1.1fr_1fr]">
      <section aria-label="What you get" className="relative hidden overflow-hidden rounded-[2rem] bg-sun px-10 py-12 text-ink lg:flex lg:flex-col lg:justify-center xl:px-16">
        <p className="max-w-lg font-display text-4xl font-bold leading-[1.08] tracking-tight xl:text-5xl">Compare your couriers before you ship.</p>
        <div className="mt-10 max-w-xl"><CompareDemo /></div>
      </section>
      <section className="flex items-center justify-center px-3 py-10 sm:px-6"><div className="hero-in w-full max-w-md space-y-5">
        <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1><p className="mt-2 text-muted">{subtitle}</p></div>
        {children}</div></section>
    </div>
  );
}
