import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/shared/reveal";
import { EmptyState, PageHero } from "@/components/site/page-hero";
import { SponsorsGrid } from "@/components/site/sponsors-grid";
import { getSponsors } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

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
      <div className="container-pst space-y-16 py-16 sm:py-20">
        {groups.length === 0 ? (
          <EmptyState title={t("empty.title")} body={t("empty.body")} />
        ) : (
          <Reveal>
            <SponsorsGrid groups={groups} locale={locale} visitLabel={(name) => t("visit", { name })} />
          </Reveal>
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
