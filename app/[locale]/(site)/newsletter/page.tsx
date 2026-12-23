import type { Metadata } from "next";
import { desc, isNotNull } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { db, schema } from "@/db";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { NewsletterCard } from "@/components/site/newsletter-card";
import { PageHero } from "@/components/site/page-hero";
import { pageMetadata } from "@/lib/seo";
import { SubscribeForm } from "./subscribe-form";

type Props = { params: Promise<{ locale: Locale }> };

export const revalidate = 600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "newsletter" });
  return pageMetadata({ locale, path: "/newsletter", title: t("meta.title"), description: t("meta.description") });
}

export default async function NewsletterPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format] = await Promise.all([getTranslations("newsletter"), getFormatter()]);

  const issues = await db
    .select()
    .from(schema.newsletter)
    .where(isNotNull(schema.newsletter.sentAt))
    .orderBy(desc(schema.newsletter.sentAt))
    .limit(8)
    .catch(() => []);
  const date = (d: Date | null) => (d ? format.dateTime(d, { day: "numeric", month: "long", year: "numeric" }) : "");

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      {issues.length > 0 && (
        <section className="container-pst pt-12 sm:pt-16" aria-label={t("latest.title")}>
          <Reveal>
            <p className="eyebrow">{t("latest.eyebrow")}</p>
          </Reveal>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {issues.map((n, i) => (
              <li key={n.id}>
                <Reveal delay={Math.min(i, 3) * 0.05} className="h-full">
                  <NewsletterCard
                    number={n.number}
                    featured={i === 0}
                    title={n.title[locale]}
                    date={t("published", { date: date(n.sentAt) })}
                    pdfUrl={n.pdfUrl}
                    previewUrl={n.previewUrl}
                    readLabel={t("latest.read")}
                  />
                </Reveal>
              </li>
            ))}
          </ul>
          <Link href="/newsletter/archive" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            {t("past.viewAll")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      )}

      <section className="container-pst py-16 sm:py-20">
        <div className="mx-auto max-w-2xl">
          <Reveal>
            <SubscribeForm />
          </Reveal>
        </div>
      </section>

      {issues.length === 0 && (
        <section className="container-pst pb-24">
          <p className="mx-auto max-w-2xl text-center text-muted-foreground">{t("empty")}</p>
        </section>
      )}
    </>
  );
}
