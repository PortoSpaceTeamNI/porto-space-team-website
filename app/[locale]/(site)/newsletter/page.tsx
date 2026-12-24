import type { Metadata } from "next";
import { and, desc, isNotNull, isNull } from "drizzle-orm";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { db, schema } from "@/db";
import type { Locale } from "@/i18n/routing";
import { Reveal } from "@/components/shared/reveal";
import { NewsletterBrowser } from "@/components/site/newsletter-browser";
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
    .where(and(isNotNull(schema.newsletter.sentAt), isNull(schema.newsletter.archivedAt)))
    .orderBy(desc(schema.newsletter.sentAt))
    .catch(() => []);
  // por ano letivo (começa em setembro), do mais recente para o mais antigo
  const years: [string, (typeof issues)[number][]][] = [];
  for (const n of issues) {
    const d = n.sentAt!;
    const start = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
    const key = `${start}/${String(start + 1).slice(2)}`;
    const g = years.find(([k]) => k === key);
    if (g) g[1].push(n);
    else years.push([key, [n]]);
  }
  const monthLabels = (ms: number[]) =>
    [...ms]
      .sort((a, b) => ((a + 3) % 12) - ((b + 3) % 12))
      .map((m) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 15))).replace(".", ""));
  // abre no ano letivo atual; se não tiver edições, no mais recente que tenha
  const nowD = new Date();
  const curStart = nowD.getMonth() >= 8 ? nowD.getFullYear() : nowD.getFullYear() - 1;
  const curKey = `${curStart}/${String(curStart + 1).slice(2)}`;
  const initialYear = years.some(([k]) => k === curKey) ? curKey : (years[0]?.[0] ?? curKey);
  const date = (d: Date | null) => (d ? format.dateTime(d, { day: "numeric", month: "long", year: "numeric" }) : "");

  return (
    <>
      <PageHero eyebrow={t("hero.eyebrow")} title={t("hero.title")} description={t("hero.description")} />
      <section className="container-pst py-12 sm:py-16">
        {issues.length > 0 ? (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
            <div aria-label={t("latest.title")}>
              <Reveal>
                <NewsletterBrowser
                  initial={initialYear}
                  ariaLabel={t("yearsLabel")}
                  readLabel={t("latest.read")}
                  years={years.map(([key, list]) => ({
                    key,
                    label: t("year", { year: key }),
                    issues: list.map((n) => ({
                      id: n.id,
                      title: n.title[locale],
                      date: t("published", { date: date(n.sentAt) }),
                      pdfUrl: n.pdfUrl,
                      previewUrl: n.previewUrl,
                      months: monthLabels(n.months),
                    })),
                  }))}
                />
              </Reveal>
            </div>
            <aside className="lg:sticky lg:top-24">
              <Reveal delay={0.05}>
                <SubscribeForm />
              </Reveal>
            </aside>
          </div>
        ) : (
          <div className="mx-auto max-w-xl space-y-8">
            <p className="text-center text-muted-foreground">{t("empty")}</p>
            <Reveal>
              <SubscribeForm />
            </Reveal>
          </div>
        )}
      </section>
    </>
  );
}
