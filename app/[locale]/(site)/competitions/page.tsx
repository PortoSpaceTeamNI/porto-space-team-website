import Image from "next/image";
import type { Metadata } from "next";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { EmptyState, PageHero } from "@/components/site/page-hero";
import { getCompetitions } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { Countdown } from "@/components/site/countdown";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: Locale }> };
type Competition = Awaited<ReturnType<typeof getCompetitions>>[number];

/** Fora do componente: a página é renderizada no servidor e revalidada. */
const currentTime = () => Date.now();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "competitions" });
  return pageMetadata({ locale, path: "/competitions", title: t("meta.title"), description: t("meta.description") });
}

export default async function CompetitionsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format, all] = await Promise.all([getTranslations("competitions"), getFormatter(), getCompetitions()]);

  const now = currentTime();
  const isOver = (c: Competition) => (c.endsAt ?? c.startsAt).getTime() < now;
  const upcoming = all.filter((c) => !isOver(c)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = all.filter(isOver); // já vem por data descendente

  const dateLabel = (c: Competition) => {
    const opts = { day: "numeric", month: "long", year: "numeric" } as const;
    const start = format.dateTime(c.startsAt, opts);
    if (!c.endsAt || c.endsAt.toDateString() === c.startsAt.toDateString()) return start;
    return `${format.dateTime(c.startsAt, { day: "numeric", month: "short" })} – ${format.dateTime(c.endsAt, opts)}`;
  };

  const th = await getTranslations("home");
  const cdLabels = { days: th("countdown.days"), hours: th("countdown.hours"), minutes: th("countdown.minutes"), seconds: th("countdown.seconds"), live: th("countdown.live") };
  const renderCard = (c: Competition, muted?: boolean) => {
    const live = c.startsAt.getTime() <= now && !isOver(c);
    return (
      <article className={cn("surface grid overflow-hidden md:grid-cols-[0.8fr_1.2fr]", muted && "opacity-90")}>
        <div className="relative min-h-48 bg-muted">
          {c.coverUrl && <Image src={c.coverUrl} alt="" fill sizes="(min-width:768px) 400px, 94vw" className={cn("object-cover", muted && "grayscale-[40%]")} />}
        </div>
        <div className="flex flex-col p-6 sm:p-8">
          {!muted && (
            <span className={cn("mb-4 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium", live && "border-primary/40 text-primary")}>
              <span className={cn("size-1.5 rounded-full", live ? "animate-pulse bg-primary" : "bg-muted-foreground")} />
              {live ? t("badge.live") : t("badge.upcoming")}
            </span>
          )}
          {!muted && c.countdownAt && c.countdownAt.getTime() > now && (
            <div className="mb-4">
              <Countdown compact target={c.countdownAt.toISOString()} labels={cdLabels} />
            </div>
          )}
          <h3 className="text-2xl font-semibold tracking-tight">{c.name}</h3>
          <p className="mt-3 text-muted-foreground">{c.description[locale]}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden /> {dateLabel(c)}
            </span>
            {c.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden /> {c.location}
              </span>
            )}
          </div>
          {c.url && (
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
              {t("visit")} <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <div className="container-pst space-y-16 py-16 sm:py-20">
        {all.length === 0 ? (
          <>
            <EmptyState title={t("empty.title")} body={t("empty.body")} />
        <section aria-label={t("programs.euroc.eyebrow")} className="grid gap-5 md:grid-cols-2">
          {(["euroc", "cubesat"] as const).map((key, i) => (
            <Reveal key={key} delay={i * 0.05}>
              <article className="surface flex h-full flex-col p-6 sm:p-8">
                <p className="eyebrow">{t(`programs.${key}.eyebrow`)}</p>
                <p className="mt-4 text-foreground">{t(`programs.${key}.p1`)}</p>
                <p className="mt-3 text-muted-foreground">{t(`programs.${key}.p2`)}</p>
                <a href={t(`programs.${key}.url`)} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex w-fit items-center gap-1 pt-6 text-sm font-medium text-primary hover:underline">
                  {t(`programs.${key}.cta`)} <ArrowUpRight className="size-4" aria-hidden />
                </a>
              </article>
            </Reveal>
          ))}
        </section>
          </>
        ) : (
          <>
            <section aria-labelledby="upcoming">
              <h2 id="upcoming" className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("upcoming.title")}</h2>
              <div className="mt-6 space-y-5">
                {upcoming.length === 0 ? (
                  <p className="text-muted-foreground">{t("upcoming.empty")}</p>
                ) : (
                  upcoming.map((c, i) => (
                    <Reveal key={c.id} delay={Math.min(i, 3) * 0.05}>
                      {renderCard(c)}
                    </Reveal>
                  ))
                )}
              </div>
            </section>
          <section aria-label={t("programs.euroc.eyebrow")} className="grid gap-5 md:grid-cols-2">
            {(["euroc", "cubesat"] as const).map((key, i) => (
              <Reveal key={key} delay={i * 0.05}>
                <article className="surface flex h-full flex-col p-6 sm:p-8">
                  <p className="eyebrow">{t(`programs.${key}.eyebrow`)}</p>
                  <p className="mt-4 text-foreground">{t(`programs.${key}.p1`)}</p>
                  <p className="mt-3 text-muted-foreground">{t(`programs.${key}.p2`)}</p>
                  <a href={t(`programs.${key}.url`)} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex w-fit items-center gap-1 pt-6 text-sm font-medium text-primary hover:underline">
                    {t(`programs.${key}.cta`)} <ArrowUpRight className="size-4" aria-hidden />
                  </a>
                </article>
              </Reveal>
            ))}
          </section>
            {past.length > 0 && (
              <section aria-labelledby="past">
                <h2 id="past" className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("past.title")}</h2>
                <div className="mt-6 space-y-5">
                  {past.map((c, i) => (
                    <Reveal key={c.id} delay={Math.min(i, 3) * 0.05}>
                      {renderCard(c, true)}
                    </Reveal>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </>
  );
}
