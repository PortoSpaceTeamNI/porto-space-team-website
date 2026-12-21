import Image from "next/image";
import rocket from "@/public/rocket-horizontal.png";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { PageHero } from "@/components/site/page-hero";
import { StoryTimeline } from "@/components/site/story-timeline";
import { isTimelineTag } from "@/lib/timeline-tags";
import { getBrand, getSiteStats, getTimeline } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "about" });
  return pageMetadata({ locale, path: "/about", title: t("meta.title"), description: t("meta.description") });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const [timeline, stats, brand] = await Promise.all([getTimeline(), getSiteStats(), getBrand()]);

  return (
    <>
      <PageHero tight eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />

      <section className="container-pst pt-4 sm:pt-6">
        <Reveal>
          {brand.aboutBanner ? (
            <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] border bg-muted shadow-2xl shadow-primary/10 sm:aspect-[21/9]">
              <Image src={brand.aboutBanner} alt={t("banner.alt")} fill priority sizes="(min-width:1152px) 1088px, 94vw" className="object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
            </div>
          ) : (
            <Image src={rocket} alt={t("banner.alt")} priority sizes="(min-width:1152px) 1000px, 90vw" className="mx-auto h-auto w-full max-w-5xl drop-shadow-[0_14px_24px_rgba(0,0,0,0.22)]" />
          )}
        </Reveal>
      </section>

      {/* MISSÃO */}
      <section className="container-pst pb-20 pt-8 sm:pb-24 sm:pt-10">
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
            <div className="surface mt-10 flex flex-col items-center gap-2 px-6 py-14 text-center">
              <span className="size-2 rounded-full bg-primary" aria-hidden />
              <p className="text-lg font-semibold tracking-tight">{t("timeline.emptyTitle")}</p>
              <p className="max-w-md text-muted-foreground">{t("timeline.empty")}</p>
            </div>
          ) : (
            <StoryTimeline
              labels={{
                open: t("timeline.gallery.open"),
                prev: t("timeline.gallery.prev"),
                next: t("timeline.gallery.next"),
                counter: t("timeline.gallery.counter"),
                more: t("timeline.gallery.more"),
                photos: t("timeline.gallery.photos"),
              }}
              items={timeline.map((item) => ({
                id: item.id,
                year: item.year,
                title: item.title[locale],
                subtitle: item.subtitle[locale],
                images: item.images,
                tagLabel: isTimelineTag(item.tag) ? t(`timeline.tags.${item.tag}`) : null,
              }))}
            />
          )}
        </div>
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
