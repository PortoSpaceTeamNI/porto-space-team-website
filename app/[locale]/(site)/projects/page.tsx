import Image from "next/image";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { EmptyState, PageHero } from "@/components/site/page-hero";
import { getProjects } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "projects" });
  return pageMetadata({ locale, path: "/projects", title: t("meta.title"), description: t("meta.description") });
}

export default async function ProjectsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("projects");
  const projects = await getProjects();

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <section className="container-pst py-16 sm:py-20">
        {projects.length === 0 ? (
          <EmptyState title={t("empty.title")} body={t("empty.body")} />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {projects.map((p, i) => (
              <Reveal key={p.id} delay={Math.min(i, 3) * 0.05}>
                <Link href={`/projects/${p.slug}`} className="group surface block overflow-hidden focus-visible:outline-2 focus-visible:outline-primary">
                  <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-muted to-background">
                    <div className="pointer-events-none absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-[90px]" />
                    {p.coverUrl && (
                      <Image src={p.coverUrl} alt={p.name} fill sizes="(min-width:1152px) 540px, (min-width:768px) 48vw, 94vw" className="object-contain p-8 drop-shadow-[0_10px_24px_rgba(0,0,0,0.25)] transition-transform duration-500 group-hover:scale-[1.04] sm:p-10" />
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-4 p-6">
                    <div className="min-w-0">
                      <h2 className="text-xl font-semibold tracking-tight">{p.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{p.tagline[locale]}</p>
                    </div>
                    <ArrowUpRight className="mt-1 size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                    <span className="sr-only">{t("card.open")}</span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
