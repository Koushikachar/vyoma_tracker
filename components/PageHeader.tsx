// Opening of every public page: one brand-colour field with the headline at full size.
const TONE = { sun: "bg-sun text-ink", flame: "bg-flame text-ink", route: "bg-route text-white", ink: "bg-ink text-white" } as const;
export default function PageHeader({ tone = "sun", title, intro, children }: { tone?: keyof typeof TONE; title: React.ReactNode; intro: string; children?: React.ReactNode }) {
  return (
    <header className="mb-14 px-2 pt-2 sm:mb-20 sm:px-4"><div className={`rounded-[2rem] ${TONE[tone]}`}>
      <div className="hero-in mx-auto grid max-w-7xl items-end gap-6 px-5 pb-12 pt-16 sm:px-8 sm:pb-16 sm:pt-24 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <h1 className="text-balance text-4xl font-bold leading-[1.05] sm:text-6xl">{title}</h1>
        <div><p className="max-w-lg text-lg opacity-90">{intro}</p>{children}</div></div></div></header>
  );
}
