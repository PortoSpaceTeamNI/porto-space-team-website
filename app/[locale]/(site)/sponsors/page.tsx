import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { EmptyState, PageHero } from "@/components/site/page-hero";
import { SponsorLogo } from "@/components/site/sponsor-logo";
import { getSponsors } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sponsors" });
  return pageMetadata({ locale, path: "/sponsors", title: t("meta.title"), description: t("meta.description") });
}

export default async function SponsorsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, groups] = await Promise.all([getTranslations("sponsors"), getSponsors()]);

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <div className="container-pst space-y-14 py-16 sm:py-20">
        {groups.length === 0 ? (
          <EmptyState title={t("empty.title")} body={t("empty.body")} />
        ) : (
          groups.map((g) => {
            const top = g.tier <= 1;
            return (
              <section key={g.id} aria-labelledby={`cat-${g.id}`}>
                <Reveal>
                  <h2 id={`cat-${g.id}`} className="eyebrow">{g.name[locale]}</h2>
                </Reveal>
                <ul
                  className={cn(
                    "mt-5 grid gap-4",
                    top ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
                  )}
                >
                  {g.sponsors.map((s, i) => {
                    const logo = (
                      <div className={cn("surface flex flex-col items-center justify-center p-6 transition-colors", s.url && "hover:border-primary/40", top ? "h-40" : "h-28")}>
                        <div className={cn("w-full", top ? "h-20" : "h-14")}>
                          <SponsorLogo name={s.name} light={s.logoLight} dark={s.logoDark} />
                        </div>
                      </div>
                    );
                    return (
                      <li key={s.id}>
                        <Reveal delay={Math.min(i, 6) * 0.03}>
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={t("visit", { name: s.name })} className="group relative block focus-visible:outline-2 focus-visible:outline-primary">
                              {logo}
                              <ArrowUpRight className="absolute right-3 top-3 size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
                            </a>
                          ) : (
                            logo
                          )}
                          {top && s.description?.[locale] && (
                            <p className="mt-2 px-1 text-sm text-muted-foreground">{s.description[locale]}</p>
                          )}
                        </Reveal>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}

        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-foreground px-6 py-12 text-background sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-primary/50 blur-[100px]" />
            <h2 className="relative text-balance max-w-xl text-3xl font-semibold tracking-tight">{t("cta.title")}</h2>
            <p className="relative mt-3 max-w-lg text-background/70">{t("cta.body")}</p>
            <Button asChild size="lg" className="relative mt-6">
              <Link href="/contact">
                {t("cta.button")} <ArrowRight />
              </Link>
            </Button>
          </div>
        </Reveal>
      </div>
    </>
  );
}
