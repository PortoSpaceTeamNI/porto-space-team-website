import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { SponsorsGrid } from "@/components/site/sponsors-grid";
import { Reveal } from "@/components/shared/reveal";
import { Countdown } from "@/components/site/countdown";
import { groupDepartments } from "@/lib/department-groups";
import { cn } from "@/lib/utils";
import { getDepartments, getHomeSettings, getNextCompetition, getProjects, getSiteStats, getSponsors } from "@/lib/data";
import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import hero from "@/public/hero-team.png";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return { title: { absolute: t("meta.title") }, description: t("meta.description") };
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const [departments, projects, sponsorGroups, next, stats, home] = await Promise.all([
    getDepartments(),
    getProjects(),
    getSponsors(),
    getNextCompetition(),
    getSiteStats(),
    getHomeSettings(),
  ]);
  const allSponsors = sponsorGroups.flatMap((g) => g.sponsors);
  const flaggedSponsors = allSponsors.filter((s) => s.showOnHome);
  const topSponsors = flaggedSponsors.length > 0 ? flaggedSponsors : allSponsors;
  // Na home os patrocinadores aparecem por escalão (o maior, p.ex. Diamond, em destaque); escalões baixos limitados.
  const topIds = new Set(topSponsors.map((x) => x.id));
  const homeGroups = sponsorGroups
    .map((g) => ({ ...g, sponsors: g.sponsors.filter((x) => topIds.has(x.id)).slice(0, g.tier <= 1 ? 6 : 8) }))
    .filter((g) => g.sponsors.length > 0);
  const tSponsors = await getTranslations("sponsors");

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
        <div className="bg-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px]" />
        <div className="container-pst grid items-center gap-12 pb-16 pt-14 lg:grid-cols-[1.15fr_0.85fr] lg:pb-24 lg:pt-24">
          <div>
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3.5 py-1.5 text-xs font-medium backdrop-blur">
                <span className="size-1.5 rounded-full bg-primary" />
                {t("hero.eyebrow")}
              </span>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="text-balance mt-6 text-5xl font-semibold leading-[1.02] tracking-tighter sm:text-6xl lg:text-7xl">
                {t("hero.title")}
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground text-pretty">{t("hero.subtitle")}</p>
            </Reveal>
            <Reveal delay={0.15} className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/apply">
                  {t("hero.primary")} <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" className="group/cta relative overflow-hidden border-transparent bg-foreground text-background shadow-lg shadow-foreground/15 hover:-translate-y-0.5 hover:bg-foreground hover:shadow-xl active:translate-y-0 motion-reduce:hover:translate-y-0">
                <Link href="/projects">
                  <span aria-hidden className="pointer-events-none absolute -right-5 -top-7 size-24 rounded-full bg-primary/70 blur-2xl transition-all duration-500 group-hover/cta:-right-3 group-hover/cta:size-28 group-hover/cta:bg-primary/90 motion-reduce:transition-none" />
                  <span className="relative inline-flex items-center gap-2">{t("hero.secondary")} <ArrowRight className="transition-transform group-hover/cta:translate-x-0.5 motion-reduce:transition-none" /></span>
                </Link>
              </Button>
            </Reveal>

            <Reveal delay={0.2} className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t pt-6">
              {[
                [String(stats.founded), t("stats.founded")],
                [`${stats.members}+`, t("stats.members")],
                [String(stats.projects), t("stats.projects")],
              ].map(([v, l]) => (
                <div key={l}>
                  <div className="text-3xl font-semibold tracking-tight">{v}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{l}</div>
                </div>
              ))}
            </Reveal>
          </div>

          <Reveal delay={0.1} className="relative mx-auto w-full max-w-md">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border bg-muted shadow-2xl shadow-primary/10">
              <Image src={home.heroImage ?? hero} alt={t("hero.photoAlt")} fill priority sizes="(min-width:1024px) 420px, 90vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <span className="absolute bottom-4 left-4 rounded-full bg-background/90 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider backdrop-blur">
                {home.heroBadge?.[locale] || t("hero.badge")}
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* COUNTDOWN */}
      {next && (
        <section className="container-pst">
          <Reveal>
            <div className="surface flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div>
                <p className="eyebrow">{t("countdown.label")}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">{next.name}</p>
                {next.location && <p className="mt-1 text-sm text-muted-foreground">{next.location}</p>}
              </div>
              <Countdown target={next.countdownAt!.toISOString()} labels={{
                days: t("countdown.days"), hours: t("countdown.hours"), minutes: t("countdown.minutes"), seconds: t("countdown.seconds"), live: t("countdown.live"),
              }} />
            </div>
          </Reveal>
        </section>
      )}

      {/* ABOUT */}
      <section className="container-pst py-24">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
          <Reveal>
            <p className="eyebrow">{t("about.eyebrow")}</p>
            <h2 className="text-balance mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{t("about.title")}</h2>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="space-y-4 text-lg text-muted-foreground">
              {t("about.body")
                .split(/\n{2,}/)
                .map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
            </div>
            <Button asChild size="lg" className="mt-6 group/cta relative overflow-hidden border-transparent bg-foreground text-background shadow-lg shadow-foreground/15 hover:-translate-y-0.5 hover:bg-foreground hover:shadow-xl active:translate-y-0 motion-reduce:hover:translate-y-0">
              <Link href="/about">
                <span aria-hidden className="pointer-events-none absolute -right-5 -top-7 size-24 rounded-full bg-primary/70 blur-2xl transition-all duration-500 group-hover/cta:-right-3 group-hover/cta:size-28 group-hover/cta:bg-primary/90 motion-reduce:transition-none" />
                <span className="relative inline-flex items-center gap-2">{t("about.cta")} <ArrowUpRight className="transition-transform group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5 motion-reduce:transition-none" /></span>
              </Link>
            </Button>
          </Reveal>
        </div>
      </section>

      {/* DEPARTAMENTOS */}
      {departments.length > 0 && (
        <section className="border-y bg-muted/40 py-24">
          <div className="container-pst">
            <Reveal className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="eyebrow">{t("departments.eyebrow")}</p>
                <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{t("departments.title")}</h2>
                <p className="mt-3 max-w-xl text-muted-foreground">{t("departments.body")}</p>
              </div>
              <Button asChild>
                <Link href="/apply">{t("departments.cta")}</Link>
              </Button>
            </Reveal>
            <div className="mt-12 space-y-12">
              {groupDepartments(departments).map((g) => (
                <div key={g.key}>
                  <div className="flex items-end gap-5">
                    <div className="shrink-0">
                      <p className="eyebrow">{t(`departments.groupsSub.${g.key}`)}</p>
                      <h3 className="mt-2 text-5xl font-black uppercase leading-none tracking-[0.06em] text-primary sm:text-6xl">
                        {t(`departments.groups.${g.key}`)}
                      </h3>
                    </div>
                    <span aria-hidden className="mb-2 h-px flex-1 bg-gradient-to-r from-primary/60 via-primary/20 to-transparent" />
                    <span className="mb-1 shrink-0 font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      {t("departments.count", { n: g.items.length })}
                    </span>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {g.items.map((d, i) => (
                      <Reveal key={d.id} delay={Math.min(i, 5) * 0.04}>
                        <div className="surface h-full p-6 transition-colors hover:border-primary/40">
                          <span className="font-mono text-xs text-primary">{d.code}</span>
                          <h3 className="mt-3 text-xl font-semibold tracking-tight">{d.name[locale]}</h3>
                          <p className="mt-2 text-sm text-muted-foreground">{d.description[locale]}</p>
                        </div>
                      </Reveal>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PROJETOS */}
      {projects.length > 0 && (
        <section className="container-pst py-24">
          <Reveal>
            <p className="eyebrow">{t("projects.eyebrow")}</p>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{t("projects.title")}</h2>
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {projects.slice(0, 4).map((p, i) => (
              <Reveal key={p.id} delay={i * 0.05}>
                <Link href={`/projects/${p.slug}`} className="group surface block overflow-hidden">
                  <div className={cn("relative aspect-[16/10]", p.slug === "invictus" ? "bg-white" : "bg-muted")}>
                    {p.coverUrl && (
                      <Image src={p.coverUrl} alt="" fill sizes="(min-width:768px) 50vw, 100vw" className="object-contain p-6 transition-transform duration-500 group-hover:scale-[1.03] sm:p-8" />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 p-6">
                    <div>
                      <h3 className="text-xl font-semibold tracking-tight">{p.name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{p.tagline[locale]}</p>
                    </div>
                    <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* PATROCINADORES */}
      {topSponsors.length > 0 && (
        <section className="container-pst pb-24">
          <Reveal className="text-center">
            <p className="eyebrow">{t("sponsors.eyebrow")}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">{t("sponsors.title")}</h2>
          </Reveal>
          <Reveal className="mt-10">
            <SponsorsGrid groups={homeGroups} locale={locale} visitLabel={(name) => tSponsors("visit", { name })} className="space-y-12" />
          </Reveal>
          <p className="mt-6 text-center">
            <Link href="/sponsors" className="text-sm text-muted-foreground hover:text-foreground">
              {t("sponsors.cta")} →
            </Link>
          </p>
        </section>
      )}

      {/* CTA */}
      <section className="container-pst">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-foreground px-6 py-16 text-background sm:px-14 sm:py-20">
            <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary/50 blur-[110px]" />
            <h2 className="relative text-balance max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">{t("cta.title")}</h2>
            <p className="relative mt-4 max-w-xl text-background/70">{t("cta.body")}</p>
            <div className="relative mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/apply">{t("cta.primary")}</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="text-background hover:bg-background/10 hover:text-background">
                <Link href="/contact">{t("cta.secondary")}</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
