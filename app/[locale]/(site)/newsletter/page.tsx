import type { Metadata } from "next";
import { desc, isNotNull } from "drizzle-orm";
import { ArrowRight, FileText } from "lucide-react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { db, schema } from "@/db";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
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
    .limit(4)
    .catch(() => []);
  const [latest, ...past] = issues;
  const date = (d: Date | null) => (d ? format.dateTime(d, { day: "numeric", month: "long", year: "numeric" }) : "");

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <section className="container-pst py-16 sm:py-20">
        <div className="mx-auto max-w-2xl">
          <Reveal>
            <SubscribeForm />
          </Reveal>
        </div>
      </section>

      <section className="container-pst pb-24">
        {!latest ? (
          <p className="mx-auto max-w-2xl text-center text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="space-y-10">
            <Reveal>
              <p className="eyebrow">{t("latest.eyebrow")}</p>
              <div className="surface mt-4 flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="size-6" aria-hidden />
                  </span>
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight">{latest.title[locale]}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{t("published", { date: date(latest.sentAt) })}</p>
                  </div>
                </div>
                <Button asChild>
                  <a href={latest.pdfUrl} target="_blank" rel="noopener noreferrer">
                    {t("latest.read")} <ArrowRight />
                  </a>
                </Button>
              </div>
            </Reveal>

            {past.length > 0 && (
              <Reveal>
                <h2 className="text-xl font-semibold tracking-tight">{t("past.title")}</h2>
                <ul className="mt-4 divide-y rounded-2xl border bg-card/70">
                  {past.map((n) => (
                    <li key={n.id}>
                      <a href={n.pdfUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/50">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{n.title[locale]}</span>
                          <span className="text-sm text-muted-foreground">{t("published", { date: date(n.sentAt) })}</span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              </Reveal>
            )}
            <Link href="/newsletter/archive" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              {t("past.viewAll")} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
