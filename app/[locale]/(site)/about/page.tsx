import Image from "next/image";
import type { Metadata } from "next";
import { ArrowRight, Linkedin } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { PageHero } from "@/components/site/page-hero";
import { getSiteStats, getTeam, getTimeline } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import teamPhoto from "@/public/2025-team.webp";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return pageMetadata({ locale, path: "/about", title: t("meta.title"), description: t("meta.description") });
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const [timeline, team, stats] = await Promise.all([getTimeline(), getTeam(), getSiteStats()]);

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />

      {/* MISSÃO */}
      <section className="container-pst py-20 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal>
            <p className="eyebrow">{t("mission.eyebrow")}</p>
            <h2 className="text-balance mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">{t("mission.title")}</h2>
            <dl className="mt-10 grid max-w-sm grid-cols-3 gap-6 border-t pt-6">
              {[
                [String(stats.founded), t("stats.founded")],
                [`${stats.members}+`, t("stats.members")],
                [String(stats.projects), t("stats.projects")],
              ].map(([v, l]) => (
                <div key={l}>
                  <dd className="text-3xl font-semibold tracking-tight">{v}</dd>
                  <dt className="mt-1 text-xs text-muted-foreground">{l}</dt>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={0.08} className="space-y-5 text-lg text-muted-foreground">
            <p className="text-foreground">{t("mission.p1")}</p>
            <p>{t("mission.p2")}</p>
            <p>{t("mission.p3")}</p>
          </Reveal>
        </div>
      </section>

      {/* TIMELINE */}
      <section className="border-y bg-muted/40 py-20 sm:py-24">
        <div className="container-pst">
          <Reveal>
            <p className="eyebrow">{t("timeline.eyebrow")}</p>
            <h2 className="text-balance mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">{t("timeline.title")}</h2>
          </Reveal>

          {timeline.length === 0 ? (
            <p className="mt-10 text-muted-foreground">{t("timeline.empty")}</p>
          ) : (
            <ol className="relative mt-14 space-y-10 border-l pl-8 sm:pl-12">
              {timeline.map((item, i) => (
                <li key={item.id} className="relative">
                  <span className="absolute -left-[2.45rem] top-1.5 grid size-4 place-items-center rounded-full border bg-background sm:-left-[3.45rem]" aria-hidden>
                    <span className="size-1.5 rounded-full bg-primary" />
                  </span>
                  <Reveal delay={Math.min(i, 4) * 0.04}>
                    <p className="font-mono text-sm text-primary">{item.year}</p>
                    <h3 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{item.title[locale]}</h3>
                    <p className="mt-2 max-w-2xl text-muted-foreground">{item.subtitle[locale]}</p>
                    {item.images.length > 0 && (
                      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {item.images.slice(0, 3).map((src, n) => (
                          <div key={src} className="relative aspect-[4/3] overflow-hidden rounded-xl border bg-muted">
                            <Image src={src} alt={`${item.title[locale]} (${n + 1})`} fill sizes="(min-width:640px) 220px, 45vw" className="object-cover" />
                          </div>
                        ))}
                      </div>
                    )}
                  </Reveal>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* EQUIPA */}
      <section className="container-pst py-20 sm:py-24">
        <Reveal>
          <p className="eyebrow">{t("team.eyebrow")}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">{t("team.title")}</h2>
        </Reveal>
        <Reveal delay={0.05} className="mt-10">
          <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] border bg-muted">
            <Image src={teamPhoto} alt={t("team.photoAlt")} fill sizes="(min-width:1152px) 1088px, 94vw" className="object-cover" />
          </div>
        </Reveal>

        {team.length === 0 ? (
          <p className="mt-10 text-muted-foreground">{t("team.empty")}</p>
        ) : (
          <ul className="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {team.map((m, i) => (
              <li key={m.id}>
                <Reveal delay={Math.min(i, 7) * 0.03}>
                  <div className="surface h-full p-4">
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
                      {m.photoUrl ? (
                        <Image src={m.photoUrl} alt={t("team.memberPhotoAlt", { name: m.name })} fill sizes="(min-width:1024px) 240px, (min-width:640px) 30vw, 45vw" className="object-cover" />
                      ) : (
                        <span className="grid size-full place-items-center text-3xl font-semibold text-muted-foreground" aria-hidden>
                          {initials(m.name)}
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{m.name}</p>
                        <p className="text-sm text-muted-foreground">{m.role[locale]}</p>
                      </div>
                      {m.linkedin && (
                        <a
                          href={m.linkedin}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t("team.linkedin", { name: m.name })}
                          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          <Linkedin className="size-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* CTA */}
      <section className="container-pst pb-24">
        <Reveal>
          <div className="surface flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("cta.title")}</h2>
              <p className="mt-2 max-w-xl text-muted-foreground">{t("cta.body")}</p>
            </div>
            <Button asChild size="lg">
              <Link href="/apply">
                {t("cta.button")} <ArrowRight />
              </Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
