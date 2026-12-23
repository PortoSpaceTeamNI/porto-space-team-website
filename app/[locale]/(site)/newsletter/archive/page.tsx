import type { Metadata } from "next";
import { desc, isNotNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { db, schema } from "@/db";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { NewsletterCard } from "@/components/site/newsletter-card";
import { PageHero } from "@/components/site/page-hero";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale }> };

export const revalidate = 600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "newsletter" });
  return pageMetadata({ locale, path: "/newsletter/archive", title: t("meta.archiveTitle"), description: t("meta.archiveDescription") });
}

export default async function NewsletterArchivePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format] = await Promise.all([getTranslations("newsletter"), getFormatter()]);
  const issues = await db
    .select()
    .from(schema.newsletter)
    .where(isNotNull(schema.newsletter.sentAt))
    .orderBy(desc(schema.newsletter.sentAt))
    .catch(() => []);

  return (
    <>
      <PageHero eyebrow={t("archive.eyebrow")} title={t("archive.title")} description={t("archive.description")} />
      <section className="container-pst py-16 sm:py-20">
        <Link href="/newsletter" className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {t("archive.back")}
        </Link>
        {issues.length === 0 ? (
          <p className="text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {issues.map((n, i) => (
              <li key={n.id}>
                <Reveal delay={Math.min(i, 5) * 0.04} className="h-full">
                  <NewsletterCard
                    number={n.number}
                    title={n.title[locale]}
                    date={t("published", { date: n.sentAt ? format.dateTime(n.sentAt, { day: "numeric", month: "long", year: "numeric" }) : "" })}
                    pdfUrl={n.pdfUrl}
                    previewUrl={n.previewUrl}
                    readLabel={t("latest.read")}
                  />
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
