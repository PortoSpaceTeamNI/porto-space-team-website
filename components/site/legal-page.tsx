import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/page-hero";

type Section = {
  title: string;
  paragraphs?: string[];
  intro?: string;
  items?: string[];
  after?: string;
  subs?: { title: string; paragraphs: string[] }[];
};

/** Página legal (privacidade/termos) a partir de `messages/<locale>/legal.json`. */
export async function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const sections = t.raw(`${doc}.sections`) as Section[];

  return (
    <>
      <PageHero eyebrow={t(`${doc}.eyebrow`)} title={t(`${doc}.title`)} description={t(`${doc}.description`)}>
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{t(`${doc}.updated`)}</p>
      </PageHero>

      <div className="container-pst grid gap-12 py-16 sm:py-20 lg:grid-cols-[220px_1fr] lg:gap-16">
        <nav aria-label={t("common.onThisPage")} className="hidden lg:block">
          <div className="sticky top-24">
            <p className="eyebrow">{t("common.onThisPage")}</p>
            <ol className="mt-4 space-y-2 border-l text-sm">
              {sections.map((s, i) => (
                <li key={i}>
                  <a href={`#s${i + 1}`} className="-ml-px block border-l border-transparent pl-4 text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <article className="max-w-3xl space-y-12">
          {sections.map((s, i) => (
            <section key={i} id={`s${i + 1}`} className="scroll-mt-24">
              <h2 className="text-2xl font-semibold tracking-tight">
                <span className="mr-3 font-mono text-sm text-primary">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed text-muted-foreground">
                {s.intro && <p>{s.intro}</p>}
                {s.paragraphs?.map((p, n) => <p key={n}>{p}</p>)}
                {s.subs?.map((sub, n) => (
                  <div key={n} className="rounded-2xl border bg-card/60 p-5">
                    <h3 className="font-medium text-foreground">{sub.title}</h3>
                    {sub.paragraphs.map((p, k) => (
                      <p key={k} className="mt-2">{p}</p>
                    ))}
                  </div>
                ))}
                {s.items && (
                  <ul className="space-y-2">
                    {s.items.map((it, n) => (
                      <li key={n} className="flex gap-3">
                        <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {s.after && <p>{s.after}</p>}
              </div>
            </section>
          ))}
          <Button asChild variant="outline">
            <Link href="/contact">{t("common.contactCta")}</Link>
          </Button>
        </article>
      </div>
    </>
  );
}
