import { Reveal } from "@/components/shared/reveal";

/** Cabeçalho comum das páginas internas. */
export function PageHero({
  eyebrow,
  title,
  description,
  children,
  tight,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
  /** Menos espaço por baixo e sem linha de separação (para colar o conteúdo seguinte ao topo). */
  tight?: boolean;
}) {
  return (
    <section className={tight ? "relative overflow-hidden" : "relative overflow-hidden border-b"}>
      <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px]" />
      <div className={tight ? "container-pst pb-2 pt-16 sm:pb-4 sm:pt-24" : "container-pst pb-14 pt-16 sm:pb-20 sm:pt-24"}>
        <Reveal>
          <p className="eyebrow">{eyebrow}</p>
        </Reveal>
        <Reveal delay={0.05}>
          <h1 className="text-balance mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tighter sm:text-6xl">
            {title}
          </h1>
        </Reveal>
        {description && (
          <Reveal delay={0.1}>
            <p className="text-pretty mt-5 max-w-2xl text-lg text-muted-foreground">{description}</p>
          </Reveal>
        )}
        {children && (
          <Reveal delay={0.15} className="mt-8">
            {children}
          </Reveal>
        )}
      </div>
    </section>
  );
}

/** Bloco vazio (quando a tabela ainda não tem dados). */
export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="surface mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
      <span className="mb-5 grid size-12 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
          <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
        </svg>
      </span>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
